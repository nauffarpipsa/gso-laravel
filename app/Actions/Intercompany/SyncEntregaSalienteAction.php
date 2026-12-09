<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanyResponse;
use App\Http\Integrations\IntercompanySapClient;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SapDocument;
use App\Intercompany\Solicitudes;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;

/**
 * GET DirectSales/outbound-deliveries/{ovId}. Released → PUT datos fiscales e isInconsistent=false
 * (habilita el pedido de compra). Otro estado → isInconsistent=true hasta reintentar.
 */
final class SyncEntregaSalienteAction
{
    public function __construct(
        private readonly IntercompanySapClient $sap,
        private readonly Solicitudes $solicitudes,
    ) {}

    /**
     * Reintento manual desde el detalle.
     *
     * @return array{header: array<string, mixed>, message: string, warning?: bool}
     */
    public function execute(IntercompanySession $session, int $id): array
    {
        $header = $this->solicitudes->confirmedHeader($id, $session);
        $ovId = SolicitudMapper::text($header['ovId'] ?? '');
        if (! SapDocument::hasInvoice($header) || $ovId === '') {
            throw new SolicitudException('Debe existir una venta directa (ovId) para consultar la entrega saliente');
        }

        $result = $this->sync($session, $id, $ovId);

        return [
            'header' => $result['header'],
            'message' => $result['released'] ? 'Entrega saliente liberada. Puede crear el pedido de compra.' : $result['message'],
            'warning' => ! $result['released'],
        ];
    }

    /**
     * @return array{released: bool, message: string, header: array<string, mixed>}
     */
    public function sync(IntercompanySession $session, int $id, string $ovId): array
    {
        $response = $this->sap->outboundDeliveries($ovId);
        if (! $response->ok()) {
            throw SolicitudException::upstream('Error en SAP (outbound-deliveries): '.$response->message());
        }

        $released = self::released($response);
        if ($released === null) {
            return [
                'released' => false,
                'message' => self::notReleasedMessage(self::firstStatus($response)),
                'header' => $this->solicitudes->tryUpdate($id, ['isInconsistent' => true]) ?? $this->solicitudes->header($id, $session),
            ];
        }

        $payload = [
            'invoiceId' => SolicitudMapper::text($released['invoice'] ?? ''),
            'invoiceFiscalId' => SolicitudMapper::text($released['fiscalInvoiceId'] ?? ''),
            'outboundId' => SolicitudMapper::text($released['documentId'] ?? ''),
            'cai' => SolicitudMapper::text($released['cai'] ?? ''),
            'isInconsistent' => false,
        ];
        if (SolicitudMapper::text($released['invoiceTotal'] ?? '') !== '') {
            $payload['totalInvoce'] = round(SolicitudMapper::number($released['invoiceTotal']), 2);
        }
        if (SolicitudMapper::text($released['exchangeRate'] ?? '') !== '') {
            $payload['exchangeRate'] = round(SolicitudMapper::number($released['exchangeRate']), 6);
        }

        return [
            'released' => true,
            'message' => 'Entrega saliente liberada correctamente.',
            'header' => $this->solicitudes->updateAfterSap($id, $payload, $session),
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function released(IntercompanyResponse $response): ?array
    {
        foreach ($response->rows() as $row) {
            if (strcasecmp(SolicitudMapper::text($row['status'] ?? ''), 'Released') === 0) {
                return $row;
            }
        }

        return null;
    }

    private static function firstStatus(IntercompanyResponse $response): string
    {
        foreach ($response->rows() as $row) {
            $status = SolicitudMapper::text($row['status'] ?? '');
            if ($status !== '') {
                return $status;
            }
        }

        return '';
    }

    private static function notReleasedMessage(string $status): string
    {
        $detail = $status === ''
            ? 'aún no está disponible en SAP (no se liberó)'
            : "no se liberó (estado actual: {$status})";

        return "La factura se creó, pero la entrega saliente {$detail}. "
            .'La solicitud quedó inconsistente y el pedido de compra está bloqueado. '
            .'Use «Reintentar entrega saliente» cuando el estado sea Liberado.';
    }
}
