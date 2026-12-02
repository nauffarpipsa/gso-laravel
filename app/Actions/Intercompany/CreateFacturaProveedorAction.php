<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanyResponse;
use App\Http\Integrations\IntercompanySapClient;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SapDocument;
use App\Intercompany\SolicitudConfig;
use App\Intercompany\Solicitudes;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;

/**
 * Paso 4 SAP: factura de proveedor (Invoice/CreateSupplierInvoice).
 * Líneas e importes salen del pedido de compra en SAP (flete ya prorrateado);
 * grossAmount = totalInvoce de la entrega saliente (misma moneda; en el par
 * 3100000–3000000, factura USD sobre solicitud HNL se divide por exchangeRate).
 * Sin moneda explícita se usa la del pedido de compra.
 */
final class CreateFacturaProveedorAction
{
    public function __construct(
        private readonly IntercompanySapClient $sap,
        private readonly Solicitudes $solicitudes,
        private readonly SolicitudConfig $config,
    ) {}

    /**
     * @return array{header: array<string, mixed>, message: string}
     */
    public function execute(IntercompanySession $session, int $id, string $date, ?string $currency): array
    {
        $header = $this->solicitudes->confirmedHeader($id, $session);
        self::assertCanCreate($header);
        $ocId = SolicitudMapper::text($header['ocId'] ?? '')
            ?: throw new SolicitudException('La solicitud no tiene ocId (pedido de compra) para la factura de proveedor');

        $order = $this->purchaseOrder($ocId);
        $orderCurrency = self::orderCurrency($order);
        $currency = $currency === null ? null : SolicitudMapper::currency($currency);
        if ($currency !== null && $orderCurrency !== '' && $currency !== $orderCurrency) {
            throw new SolicitudException("La moneda de la factura de proveedor ({$currency}) no coincide con la del pedido de compra ({$orderCurrency}). Use la misma moneda del pedido.");
        }
        $invoiceCurrency = $orderCurrency ?: ($currency ?? SapDocument::currency($header));

        $response = $this->sap->supplierInvoice($this->payload($header, $order, $ocId, $date.'T00:00:00', $invoiceCurrency, $session->userName));
        if (! $response->ok()) {
            throw SolicitudException::upstream('Error en SAP (Invoice/CreateSupplierInvoice): '.$response->message());
        }
        $invoiceId = SapDocument::documentId($response, ['businessTransactionDocumentID', 'supplierInvoceId', 'documentId'])
            ?? throw SolicitudException::upstream('SAP no devolvió businessTransactionDocumentID para registrar supplierInvoceId');

        return [
            'header' => $this->solicitudes->updateAfterSap($id, ['supplierInvoceId' => $invoiceId], $session),
            'message' => $response->message('Factura de proveedor creada correctamente en SAP'),
        ];
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private static function assertCanCreate(array $header): void
    {
        if (SapDocument::isInconsistent($header)) {
            throw new SolicitudException('La solicitud está marcada como inconsistente. No se puede crear la factura de proveedor; revise en SAP o con soporte.');
        }
        if (! SapDocument::allowsPurchaseOrder($header)) {
            throw new SolicitudException('Esta solicitud no admite factura de proveedor (purchaseOrderPossible = false)');
        }
        if (! SapDocument::hasInboundDelivery($header)) {
            throw new SolicitudException('Debe completar la entrega entrante antes de la factura de proveedor');
        }
        if (SapDocument::hasSupplierInvoice($header)) {
            throw new SolicitudException('La factura de proveedor ya fue creada para esta solicitud');
        }
    }

    /**
     * GET PurchaseOrders/{ocId}: cabecera con items, o lista plana de líneas.
     *
     * @return array<string, mixed>
     */
    private function purchaseOrder(string $ocId): array
    {
        $response = $this->sap->purchaseOrderById($ocId);
        if (! $response->ok()) {
            throw SolicitudException::upstream('Error en SAP (PurchaseOrders/'.$ocId.'): '.$response->message());
        }

        return self::orderFrom($response)
            ?? throw SolicitudException::upstream("SAP no devolvió el pedido de compra {$ocId}. No se puede armar la factura de proveedor.");
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function orderFrom(IntercompanyResponse $response): ?array
    {
        $data = $response->data();
        if (! is_array($data) || $data === []) {
            return null;
        }
        if (! array_is_list($data)) {
            return $data;
        }
        $first = is_array($data[0]) ? $data[0] : [];
        $looksLikeLine = self::hasAny($first, ['itemId', 'ItemId', 'productId', 'ProductId']);
        $looksLikeHeader = self::hasAny($first, ['items', 'Items', 'currencyCode', 'CurrencyCode']);

        return $looksLikeLine && ! $looksLikeHeader ? ['items' => $data] : ($first ?: null);
    }

    /**
     * @param  array<string, mixed>  $order
     * @return list<array<string, mixed>>
     */
    private static function orderItems(array $order): array
    {
        foreach (['items', 'Items', 'item', 'Item'] as $key) {
            $raw = $order[$key] ?? null;
            if (! is_array($raw) || $raw === []) {
                continue;
            }
            if (self::hasAny($raw, ['itemId', 'ItemId', 'productId', 'quantity', 'Quantity'])) {
                return [$raw];
            }
            if (array_is_list($raw)) {
                return array_values(array_filter($raw, 'is_array'));
            }
        }
        foreach (['purchaseOrder', 'PurchaseOrder'] as $wrap) {
            if (is_array($order[$wrap] ?? null) && ($nested = self::orderItems($order[$wrap])) !== []) {
                return $nested;
            }
        }

        return [];
    }

    /**
     * @param  array<string, mixed>  $order
     */
    private static function orderCurrency(array $order): string
    {
        $code = SolicitudMapper::currency($order['currencyCode'] ?? $order['CurrencyCode'] ?? '');
        if ($code !== '') {
            return $code;
        }
        foreach (self::orderItems($order) as $row) {
            foreach (['netAmount', 'NetAmount', 'netUnitPrice', 'NetUnitPrice'] as $key) {
                if (is_array($row[$key] ?? null)) {
                    $code = SolicitudMapper::currency($row[$key]['currencyCode'] ?? $row[$key]['CurrencyCode'] ?? '');
                    if ($code !== '') {
                        return $code;
                    }
                }
            }
        }

        return '';
    }

    /**
     * @param  array<string, mixed>  $header
     * @param  array<string, mixed>  $order
     * @return array<string, mixed>
     */
    private function payload(array $header, array $order, string $ocId, string $date, string $currency, string $userName): array
    {
        $fiscal = [];
        foreach (['invoiceFiscalId', 'invoiceId', 'cai'] as $key) {
            $fiscal[$key] = SolicitudMapper::text($header[$key] ?? '')
                ?: throw new SolicitudException("La solicitud no tiene {$key}; complete la entrega saliente de la factura de venta");
        }
        $buyer = SapDocument::buyerPartyId($header) ?: throw new SolicitudException('La solicitud no tiene cliente (customerCompanyId / customerId) configurado');
        $seller = SapDocument::sellerPartyId($header) ?: throw new SolicitudException('La solicitud no tiene proveedor (supplierCompanyId / supplierId) configurado');

        $hasFreight = SolicitudMapper::number($currency === 'USD' ? ($header['freightUsd'] ?? 0) : ($header['freight'] ?? 0)) > 0;
        $items = self::items($order, $ocId, $hasFreight);
        if ($items === []) {
            throw new SolicitudException("El pedido de compra {$ocId} no tiene líneas con cantidad/importe para la factura de proveedor");
        }

        return [
            'mediumName' => 'Factura de Proveedor GSO por '.$userName,
            'date' => $date,
            'receiptDate' => $date,
            'transactionDate' => $date,
            'grossAmount' => $this->grossAmount($header, $currency),
            'currencyCode' => $currency,
            'customerInvoiceId' => $fiscal['invoiceFiscalId'],
            'buyerPartyId' => $buyer,
            'sellerPartyId' => $seller,
            'categorizacion' => '',
            'cai' => $fiscal['cai'],
            'referencia' => $fiscal['invoiceId'],
            'items' => $items,
        ];
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private function grossAmount(array $header, string $currency): float
    {
        $gross = round(SolicitudMapper::number($header['totalInvoce'] ?? 0), 2);
        if ($gross <= 0) {
            throw new SolicitudException('La solicitud no tiene totalInvoce válido; complete la entrega saliente de la factura de venta');
        }
        $cross = $this->config->isCrossCompanyPoPair(
            SolicitudMapper::text($header['customerCompanyId'] ?? ''),
            SolicitudMapper::text($header['supplierCompanyId'] ?? ''),
        );
        if (! $cross || $currency !== 'USD' || SapDocument::currency($header) === 'USD') {
            return $gross;
        }
        $rate = SolicitudMapper::number($header['exchangeRate'] ?? 0);
        if ($rate <= 0) {
            throw new SolicitudException('No se puede crear la factura de proveedor en USD: el tipo de cambio (exchangeRate) es 0 o no está disponible. Verifique que la entrega saliente se haya liberado.');
        }

        return round($gross / $rate, 2);
    }

    /**
     * Con flete: netAmount es el total de línea y el unitario se deriva; sin flete: netUnitPrice del pedido.
     *
     * @param  array<string, mixed>  $order
     * @return list<array<string, mixed>>
     */
    private static function items(array $order, string $ocId, bool $hasFreight): array
    {
        $items = [];
        foreach (self::orderItems($order) as $row) {
            $quantity = self::amount($row['quantity'] ?? $row['Quantity'] ?? $row['actualQuantity'] ?? 0);
            $net = self::amount($row['netAmount'] ?? $row['NetAmount'] ?? $row['grossAmount'] ?? $row['GrossAmount'] ?? 0);
            $unit = self::amount($row['netUnitPrice'] ?? $row['NetUnitPrice'] ?? $row['listUnitPriceAmount'] ?? $row['ListUnitPriceAmount'] ?? 0);
            if ($quantity <= 0) {
                continue;
            }
            if ($hasFreight) {
                $unit = $net > 0 ? round($net / $quantity, 2) : 0.0;
            } else {
                $unit = $unit > 0 ? $unit : ($net > 0 ? round($net / $quantity, 2) : 0.0);
                $net = $net > 0 ? $net : round($quantity * $unit, 2);
            }
            if ($unit <= 0 || $net <= 0) {
                continue;
            }
            $itemId = SolicitudMapper::text($row['itemId'] ?? $row['ItemId'] ?? $row['ID'] ?? $row['id'] ?? $row['purchaseOrderItemId'] ?? '')
                ?: throw new SolicitudException('Una línea del pedido de compra no trae itemId; no se puede referenciar en la factura de proveedor');

            $items[] = [
                'quantity' => $quantity,
                'netAmount' => round($net, 2),
                'netUnitPrice' => round($unit, 2),
                'purchaseOrderId' => $ocId,
                'purchaseOrderItemId' => $itemId,
            ];
        }

        return $items;
    }

    /** Importe del GET PO: número o {value|content|amount}. */
    private static function amount(mixed $value): float
    {
        if (is_array($value)) {
            return SolicitudMapper::number($value['value'] ?? $value['Value'] ?? $value['content'] ?? $value['amount'] ?? 0);
        }

        return SolicitudMapper::number($value);
    }

    /**
     * @param  array<string, mixed>  $row
     * @param  list<string>  $keys
     */
    private static function hasAny(array $row, array $keys): bool
    {
        foreach ($keys as $key) {
            if (isset($row[$key])) {
                return true;
            }
        }

        return false;
    }
}
