<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanySapClient;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SapDocument;
use App\Intercompany\SolicitudConfig;
use App\Intercompany\Solicitudes;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;
use DateTimeImmutable;
use DateTimeZone;

/**
 * Paso 2 SAP: pedido de compra (PurchaseOrders).
 *
 * Fuera del par 3100000–3000000 el pedido usa la moneda de la solicitud (`price`).
 * En ese par: HNL solo si la solicitud es HNL; USD + solicitud USD usa `priceUsd`;
 * USD + solicitud HNL convierte price / exchangeRate. En USD el flete lo indica
 * el usuario ya convertido (freightUsd). Con flete: listUnitPriceAmount = total
 * de línea y baseQuantity = cantidad.
 */
final class CreatePedidoCompraAction
{
    private const EMPLOYEE_RESPONSIBLE = '1236';

    private const PRODUCT_RECIPIENT = '125';

    public function __construct(
        private readonly IntercompanySapClient $sap,
        private readonly Solicitudes $solicitudes,
        private readonly SolicitudConfig $config,
    ) {}

    /**
     * @return array{header: array<string, mixed>, message: string}
     */
    public function execute(IntercompanySession $session, int $id, string $currency, ?float $freightUsd): array
    {
        $header = $this->solicitudes->confirmedHeader($id, $session);
        self::assertCanCreate($header);

        $requestCurrency = SapDocument::currency($header)
            ?: throw new SolicitudException('La solicitud no tiene moneda (currency) configurada');
        $currency = SolicitudMapper::currency($currency);
        $cross = $this->config->isCrossCompanyPoPair(
            SolicitudMapper::text($header['customerCompanyId'] ?? ''),
            SolicitudMapper::text($header['supplierCompanyId'] ?? ''),
        );
        [$orderCurrency, $freight, $pricing] = $this->pricing($header, $currency, $freightUsd, $requestCurrency, $cross);

        $payload = $this->payload($header, $this->solicitudes->details($id), $id, $orderCurrency, $freight, $pricing, $session->userName);
        $response = $this->sap->purchaseOrder($payload);
        if (! $response->ok()) {
            throw SolicitudException::upstream('Error en SAP (PurchaseOrders): '.$response->message());
        }

        $ocId = SapDocument::documentId($response, ['purchaseOrderId', 'ocId'])
            ?? throw SolicitudException::upstream('SAP no devolvió purchaseOrderId para registrar el ocId');
        $update = ['hasOc' => true, 'ocId' => $ocId];
        if ($currency === 'USD') {
            $update['freightUsd'] = $freight;
        }

        return [
            'header' => $this->solicitudes->updateAfterSap($id, $update, $session),
            'message' => $response->message('Pedido de compra creado correctamente en SAP'),
        ];
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private static function assertCanCreate(array $header): void
    {
        if (SapDocument::isInconsistent($header)) {
            $ovId = SolicitudMapper::text($header['ovId'] ?? '');
            throw new SolicitudException($ovId !== ''
                ? "La solicitud tiene venta directa (ovId {$ovId}) pero está marcada como inconsistente. No se puede crear el pedido de compra; revise en SAP o con soporte."
                : 'La solicitud está marcada como inconsistente. No se puede crear el pedido de compra; revise en SAP o con soporte.');
        }
        if (! SapDocument::allowsPurchaseOrder($header)) {
            throw new SolicitudException('Esta solicitud no admite pedido de compra (purchaseOrderPossible = false)');
        }
        if (! SapDocument::hasInvoice($header)) {
            throw new SolicitudException('Debe crear la factura antes del pedido de compra');
        }
        if (SapDocument::hasPurchaseOrder($header)) {
            throw new SolicitudException('El pedido de compra ya fue creado para esta solicitud');
        }
    }

    /**
     * @param  array<string, mixed>  $header
     * @return array{0: string, 1: float, 2: array{mode: 'price'|'priceUsd'|'convert', rate: float}}
     */
    private function pricing(array $header, string $currency, ?float $freightUsd, string $requestCurrency, bool $cross): array
    {
        $freight = SolicitudMapper::number($header['freight'] ?? 0);
        if (! $cross) {
            if ($currency !== $requestCurrency) {
                throw new SolicitudException("El pedido de compra debe crearse en la moneda de la solicitud ({$requestCurrency}).");
            }
            if ($currency === 'USD') {
                $freight = $this->freightUsd($freightUsd);
            }

            return [$requestCurrency, $freight, ['mode' => 'price', 'rate' => 0.0]];
        }
        if (! in_array($currency, ['HNL', 'USD'], true)) {
            throw new SolicitudException(
                'Entre las compañías '.implode(' y ', $this->config->crossCompanyPoIds()).' el pedido de compra solo admite HNL o USD.'
            );
        }
        if ($requestCurrency === 'USD' && $currency === 'HNL') {
            throw new SolicitudException('No es posible crear el pedido de compra en lempiras (HNL): esta solicitud se registró en dólares (USD). Cree el pedido en USD.');
        }
        if ($currency !== 'USD') {
            return [$requestCurrency, $freight, ['mode' => 'price', 'rate' => 0.0]];
        }
        $freight = $this->freightUsd($freightUsd);
        if ($requestCurrency === 'USD') {
            return ['USD', $freight, ['mode' => 'priceUsd', 'rate' => 0.0]];
        }
        $rate = SolicitudMapper::number($header['exchangeRate'] ?? 0);
        if ($rate <= 0) {
            throw new SolicitudException('No se puede crear el pedido en USD: el tipo de cambio (exchangeRate) de la solicitud es 0 o no está disponible. Espere a que la entrega saliente se libere o verifique la factura.');
        }

        return ['USD', $freight, ['mode' => 'convert', 'rate' => $rate]];
    }

    private function freightUsd(?float $freightUsd): float
    {
        if ($freightUsd === null) {
            throw new SolicitudException('Debe indicar el flete en USD para crear el pedido en dólares');
        }

        return round($freightUsd, 2);
    }

    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $details
     * @param  array{mode: 'price'|'priceUsd'|'convert', rate: float}  $pricing
     * @return array<string, mixed>
     */
    private function payload(array $header, array $details, int $id, string $currency, float $freight, array $pricing, string $userName): array
    {
        $buyer = SapDocument::buyerPartyId($header) ?: throw new SolicitudException('La solicitud no tiene cliente (customerCompanyId / customerId) configurado');
        $seller = SapDocument::sellerPartyId($header) ?: throw new SolicitudException('La solicitud no tiene proveedor (supplierCompanyId / supplierId) configurado');
        $unitBuy = SolicitudMapper::scalar($header['unitBuy'] ?? null)
            ?? throw new SolicitudException('La solicitud no tiene unitBuy (unidad de compra) configurado');
        $headSapcode = SolicitudMapper::scalar($header['headSapcode'] ?? null)
            ?? throw new SolicitudException('La solicitud no tiene headSapcode (sede destino) configurado');
        $country = strtoupper(SolicitudMapper::scalar($header['customerCountryCode'] ?? null) ?? '');
        $taxCode = $this->config->purchaseOrderTaxCode(
            SolicitudMapper::text($header['customerCompanyId'] ?? ''),
            SolicitudMapper::text($header['supplierCompanyId'] ?? ''),
        );
        $delivery = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s').'.0000000Z';

        $items = [];
        foreach ($details as $line) {
            $quantity = SolicitudMapper::number($line['quantityConfirmed'] ?? 0);
            $product = SapDocument::buyerProduct($line);
            if ($quantity <= 0 || $product['productId'] === '') {
                continue;
            }
            $price = self::unitPrice($line, $pricing);
            if ($pricing['mode'] !== 'price' && $price <= 0) {
                throw new SolicitudException("La línea {$product['productId']} no tiene un precio USD válido para el pedido de compra");
            }
            $lineNumber = (int) ($line['lineNumberSap'] ?? 0);
            if ($lineNumber <= 0) {
                throw new SolicitudException("La línea {$product['productId']} no tiene lineNumberSap; no se puede armar el pedido de compra");
            }

            $items[] = [
                'itemId' => (string) $lineNumber,
                'quantity' => $quantity,
                'quantityUnitCode' => 'EA',
                'description' => $product['description'],
                'descriptionLanguageCode' => 'EN',
                'netAmount' => $price,
                'grossAmount' => $price,
                'amountCurrencyCode' => $currency,
                'listUnitPriceAmount' => $freight > 0 ? self::lineTotal($line, $quantity, $pricing) : $price,
                'baseQuantity' => $freight > 0 ? $quantity : 1,
                'baseQuantityUnitCode' => 'EA',
                'deliveryStartDateTime' => $delivery,
                'deliveryEndDateTime' => $delivery,
                'deliveryTimeZoneCode' => 'CST',
                'directMaterialIndicator' => true,
                'businessTransactionDocumentSettlementRelevanceIndicator' => false,
                'requirementCode' => '01',
                'deliveryBasedInvoiceVerificationIndicator' => false,
                'cashDiscountDeductibleIndicator' => true,
                'productTypeCode' => '1',
                'productIdentifierTypeCode' => '1',
                'productId' => $product['productId'],
                'shipToLocationId' => $headSapcode,
                'shipToAddress' => [
                    'correspondenceLanguageCode' => 'EN',
                    'displayName' => 'DISPLAYNAME',
                    'displayNameLanguageCode' => 'EN',
                    'countryCode' => $country,
                    'regionCode' => 'SP',
                    'countyName' => 'Honduras',
                    'cityName' => 'Honduras',
                    'additionalCityName' => 'Honduras',
                    'districtName' => 'Honduras',
                ],
                'productRecipientPartyId' => self::PRODUCT_RECIPIENT,
                'requestorPartyId' => self::EMPLOYEE_RESPONSIBLE,
                'taxationCharacteristicsCode' => $taxCode,
                'taxCountryCode' => $country,
            ];
        }
        if ($items === []) {
            throw new SolicitudException('No hay líneas confirmadas con cantidad para enviar a SAP');
        }

        $payload = [
            'businessTransactionDocumentTypeCode' => '001',
            'date' => (new DateTimeImmutable('now', $this->config->timezone()))->format('Y-m-d'),
            'orderPurchaseOrderActionIndicator' => true,
            'currencyCode' => $currency,
            'requisitionId' => (string) $id,
            'comentarioRequisa' => 'Pedido de compra desde Solicitud Intercompany por '.$userName,
            'buyerPartyId' => $buyer,
            'sellerPartyId' => $seller,
            'employeeResponsiblePartyId' => self::EMPLOYEE_RESPONSIBLE,
            'billToPartyId' => $buyer,
            'responsiblePurchasingUnitPartyId' => $unitBuy,
            'items' => $items,
        ];
        if ($freight > 0) {
            $payload['headerPriceCalculation'] = [
                'typeCode' => '02SV',
                'description' => 'Flete',
                'descriptionLanguageCode' => 'EN',
                'decimalValue' => $freight,
                'currencyCode' => $currency,
            ];
        }

        return $payload;
    }

    /**
     * @param  array<string, mixed>  $line
     * @param  array{mode: string, rate: float}  $pricing
     */
    private static function unitPrice(array $line, array $pricing): float
    {
        return match ($pricing['mode']) {
            'convert' => round(SolicitudMapper::number($line['price'] ?? 0) / $pricing['rate'], 2),
            'priceUsd' => round(SolicitudMapper::number($line['priceUsd'] ?? 0), 2),
            default => round(SolicitudMapper::number($line['price'] ?? 0), 2),
        };
    }

    /**
     * @param  array<string, mixed>  $line
     * @param  array{mode: string, rate: float}  $pricing
     */
    private static function lineTotal(array $line, float $quantity, array $pricing): float
    {
        return match ($pricing['mode']) {
            'convert' => round(SolicitudMapper::number($line['price'] ?? 0) * $quantity / $pricing['rate'], 2),
            'priceUsd' => round(SolicitudMapper::number($line['priceUsd'] ?? 0) * $quantity, 2),
            default => round(SolicitudMapper::number($line['price'] ?? 0) * $quantity, 2),
        };
    }
}
