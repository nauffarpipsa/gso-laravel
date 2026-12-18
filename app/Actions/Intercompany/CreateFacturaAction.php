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
use DateTimeImmutable;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Sleep;

/**
 * Paso 1 SAP: venta directa (DirectSales) y sincronización de la entrega saliente.
 *
 * freight/total solo se guardan si SAP crea la OV (si no, un reintento duplicaría el aporte).
 * 422 = lotes inválidos, sin OV: el usuario reasigna lotes. "is inconsistent" (típico 409) =
 * la OV pudo crearse: se marca inconsistente para bloquear reenvíos.
 */
final class CreateFacturaAction
{
    private const NOMBRE_FISCAL_POS = 'ALUVINY';

    private const TERMINO_DE_PAGO = '106';

    private const FREIGHT_USD_TOO_HIGH = 'La solicitud está creada en USD; el monto del flete no puede ser tan alto. Por favor valide el valor en USD enviado por el área correspondiente.';

    public function __construct(
        private readonly IntercompanySapClient $sap,
        private readonly Solicitudes $solicitudes,
        private readonly SolicitudConfig $config,
        private readonly SyncEntregaSalienteAction $outbound,
    ) {}

    /**
     * @return array{header: array<string, mixed>, message: string, warning?: bool}
     */
    public function execute(IntercompanySession $session, int $id, float $freight): array
    {
        $header = $this->solicitudes->confirmedHeader($id, $session);
        if (SapDocument::hasInvoice($header)) {
            throw new SolicitudException('La factura ya fue creada para esta solicitud');
        }
        if (SapDocument::isInconsistent($header)) {
            throw new SolicitudException('La solicitud está marcada como inconsistente tras un intento previo de venta directa. No se puede reenviar; revise en SAP o con soporte.');
        }
        $headSapcode = SolicitudMapper::scalar($header['headSapcode'] ?? null) ?? '';
        if ($freight > 0 && in_array($headSapcode, $this->config->skipFreightHeadSapcodes(), true)) {
            throw new SolicitudException("El almacén destino {$headSapcode} no lleva flete en la factura");
        }
        if (SapDocument::currency($header) === 'USD' && $freight > $this->config->maxFreightUsd()) {
            throw new SolicitudException(self::FREIGHT_USD_TOO_HIGH);
        }

        $details = $this->solicitudes->details($id);
        $contribution = self::freightContribution($freight, SolicitudMapper::number($header['freightContribution'] ?? 0));
        $freightToSave = round($freight + $contribution, 2);
        $total = round(self::subtotal($details) + $freightToSave, 2);

        $sentOvId = $this->directSaleDocumentId($id);
        $response = $this->sap->directSale($this->payload($header, $details, $freight, $contribution, $id, $sentOvId));
        if (! $response->ok()) {
            $this->failDirectSale($id, $response);
        }

        $ovId = SapDocument::documentId($response, ['baseBusinessTransactionDocumentId', 'ovId']) ?? $sentOvId;
        if ($ovId === '') {
            if (SapDocument::isInconsistentResponse($response)) {
                $this->failDirectSale($id, $response);
            }
            throw SolicitudException::upstream('SAP no devolvió baseBusinessTransactionDocumentId para registrar el ovId');
        }

        try {
            $this->solicitudes->updateAfterSap($id, [
                'freight' => $freightToSave,
                'total' => $total,
                'hasOv' => true,
                'ovId' => $ovId,
                'isInconsistent' => false,
            ], $session);
        } catch (SolicitudException $e) {
            $this->solicitudes->tryUpdate($id, ['ovId' => $ovId, 'hasOv' => true]);
            throw $e;
        }

        $message = $response->message('Factura creada correctamente en SAP');
        Sleep::for($this->config->outboundWaitSeconds())->seconds();
        try {
            $sync = $this->outbound->sync($session, $id, $ovId);

            return [
                'header' => $sync['header'],
                'message' => $message.' '.($sync['released'] ? 'Entrega saliente liberada; datos fiscales actualizados.' : $sync['message']),
                'warning' => ! $sync['released'],
            ];
        } catch (SolicitudException $e) {
            Log::warning('[Solicitud] outbound-deliveries tras DirectSales', ['id' => $id, 'ovId' => $ovId, 'error' => $e->getMessage()]);

            return [
                'header' => $this->solicitudes->tryUpdate($id, ['isInconsistent' => true]) ?? $this->solicitudes->header($id, $session),
                'message' => $message.' La factura se creó, pero no se pudo consultar la entrega saliente: '.$e->getMessage()
                    .' La solicitud quedó inconsistente hasta reintentar la consulta.',
                'warning' => true,
            ];
        }
    }

    private function failDirectSale(int $id, IntercompanyResponse $response): never
    {
        $message = 'Error en SAP (DirectSales): '.$response->message();
        if ($response->statusCode() === 422) {
            throw new SolicitudException($message, 422, ['allowReassignLots' => true]);
        }
        if (! SapDocument::isInconsistentResponse($response)) {
            throw SolicitudException::upstream($message);
        }

        $payload = self::inconsistentPayload($response);
        $this->solicitudes->tryUpdate($id, $payload);
        if (isset($payload['ovId'])) {
            $message .= " Se detectó venta directa creada pero inconsistente (ovId {$payload['ovId']}). No reintente; revise en SAP.";
        }

        throw new SolicitudException($message, 502, [
            'isInconsistent' => true,
            'refresh' => true,
            ...array_filter(['ovId' => $payload['ovId'] ?? null]),
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private static function inconsistentPayload(IntercompanyResponse $response): array
    {
        $ovId = SapDocument::ovIdFromNotes($response);

        return $ovId !== null ? ['isInconsistent' => true, 'ovId' => $ovId, 'hasOv' => true] : ['isInconsistent' => true];
    }

    /**
     * DirectSales: YYYYMM-DD-{id} (ej. 202611-20-1579). El ovId es este id enviado.
     */
    private function directSaleDocumentId(int $id): string
    {
        $now = new DateTimeImmutable('now', $this->config->timezone());

        return $now->format('Ym').'-'.$now->format('d').'-'.$id;
    }

    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $details
     * @return array<string, mixed>
     */
    private function payload(array $header, array $details, float $freight, float $contribution, int $id, string $documentId): array
    {
        $saleSapcode = SolicitudMapper::scalar($header['saleSapcode'] ?? null)
            ?? throw new SolicitudException('La solicitud no tiene saleSapcode (unidad de venta) configurado');
        $invSapcode = SolicitudMapper::scalar($header['invSapcode'] ?? null)
            ?? throw new SolicitudException('La solicitud no tiene invSapcode (unidad de inventario) configurado');
        $customerId = SolicitudMapper::text($header['customerId'] ?? '')
            ?: throw new SolicitudException('La solicitud no tiene customerId configurado');
        $currency = SapDocument::currency($header)
            ?: throw new SolicitudException('La solicitud no tiene moneda (currency) configurada');

        $tax = [
            'productTaxationCharacteristicsCode' => $this->config->directSalesTaxCode(
                SolicitudMapper::text($header['customerCompanyId'] ?? ''),
                SolicitudMapper::text($header['supplierCompanyId'] ?? ''),
            ),
            'productTaxationCharacteristicsCodeListId' => strtoupper(SolicitudMapper::scalar($header['supplierCountryCode'] ?? null) ?? 'HN'),
        ];

        $items = [];
        foreach ($details as $line) {
            $quantity = SolicitudMapper::number($line['quantityConfirmed'] ?? 0);
            $productId = SolicitudMapper::text($line['itemCode'] ?? '');
            if ($quantity <= 0 || $productId === '') {
                continue;
            }
            $base = [
                'description' => SolicitudMapper::text($line['itemDscription'] ?? ''),
                'productInternalId' => $productId,
                'decimalValue' => SolicitudMapper::number($line['price'] ?? 0),
                'priceCurrencyCode' => $currency,
            ];
            $lots = array_filter(
                is_array($line['requestsDetailsLotes'] ?? null) ? $line['requestsDetailsLotes'] : [],
                fn ($lot) => is_array($lot) && SolicitudMapper::number($lot['quantity'] ?? 0) > 0,
            );
            if ($lots === []) {
                $items[] = [...$base, 'identifiedStockId' => '', 'quantity' => (int) round($quantity), ...$tax];

                continue;
            }
            foreach ($lots as $lot) {
                $items[] = [
                    ...$base,
                    'identifiedStockId' => SolicitudMapper::lotId($lot['lote'] ?? ''),
                    'quantity' => (int) round(SolicitudMapper::number($lot['quantity'])),
                    ...$tax,
                ];
            }
        }
        if ($items === []) {
            throw new SolicitudException('No hay líneas confirmadas con cantidad para enviar a SAP');
        }

        if ($freight > 0) {
            $items[] = self::freightItem($freight, 'FLETE', $this->config->freightStockId(), $currency, $tax);
            if ($contribution > 0) {
                $items[] = self::freightItem($contribution, 'FLETE-EXPORT', $this->config->freightExportStockId(), $currency, $tax);
            }
        }

        $now = new DateTimeImmutable('now', $this->config->timezone());

        return [
            'baseBusinessTransactionDocumentId' => $documentId,
            'proposedInvoiceDate' => $now->format('Y-m-d'),
            'cai1' => '',
            'cotizacion' => (string) $id,
            'fechaLimiteEmision' => $now->format('Y-m-d'),
            'noFacturaInterna' => (string) $id,
            'noFacturaFiscal' => '',
            'nombrefiscalPos' => self::NOMBRE_FISCAL_POS,
            'terminoDePago' => self::TERMINO_DE_PAGO,
            'buyerPartyInternalId' => $customerId,
            'salesUnitPartyInternalId' => $saleSapcode,
            'employeeResponsiblePartyInternalId' => $this->config->directSalesEmployeeId(),
            'payerPartyInternalId' => $customerId,
            'shipFromLocationInternalId' => $invSapcode,
            'currencyCode' => $currency,
            'items' => $items,
        ];
    }

    /**
     * @param  array<string, string>  $tax
     * @return array<string, mixed>
     */
    private static function freightItem(float $amount, string $productId, string $stockId, string $currency, array $tax): array
    {
        return [
            'description' => 'SERVICIO DE FLETE',
            'productInternalId' => $productId,
            'identifiedStockId' => $stockId,
            'quantity' => 1,
            'decimalValue' => $amount,
            'priceCurrencyCode' => $currency,
            ...$tax,
        ];
    }

    /** Aporte de flete: freightContribution es ratio (0.15) o porcentaje (15). */
    private static function freightContribution(float $freight, float $ratio): float
    {
        if ($freight <= 0 || $ratio <= 0) {
            return 0.0;
        }

        return round($freight * ($ratio > 1 ? $ratio / 100 : $ratio), 2);
    }

    /**
     * Σ cantidad confirmada × precio. Una línea confirmada en 0 no se despacha, así que no suma.
     *
     * @param  list<array<string, mixed>>  $details
     */
    private static function subtotal(array $details): float
    {
        $sum = 0.0;
        foreach ($details as $line) {
            $quantity = SolicitudMapper::number($line['quantityConfirmed'] ?? 0);
            $price = SolicitudMapper::number($line['price'] ?? 0);
            if ($quantity > 0 && $price > 0) {
                $sum += round($quantity * $price, 2);
            }
        }

        return round($sum, 2);
    }
}
