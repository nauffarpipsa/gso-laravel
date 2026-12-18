<?php

namespace App\Actions\Intercompany;

use App\Intercompany\IntercompanySession;
use App\Intercompany\SapDocument;
use App\Intercompany\Solicitudes;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;

/**
 * PUT parcial de RequestHeader por el proveedor:
 * - confirmar: cantidades (≤ solicitada, enteras) + lotes que sumen lo confirmado + invSapcode.
 * - rechazar: pendiente → todo en cero; confirmada → cancelar (status false, conserva cantidades).
 * - lotes: reasignar lotes tras DirectSales 422 (confirmada, sin OV ni inconsistente).
 */
final class UpdateSolicitudAction
{
    private const EPSILON = 0.0001;

    public function __construct(
        private readonly Solicitudes $solicitudes,
    ) {}

    /**
     * @param  'confirmar'|'rechazar'|'lotes'  $accion
     * @param  array{invSapcode?: ?string, details?: list<array<string, mixed>>}  $input
     * @return array<string, mixed>
     */
    public function execute(IntercompanySession $session, int $id, string $accion, array $input): array
    {
        $header = $this->solicitudes->supplierHeader($id, $session);
        if ($accion === 'rechazar' && SolicitudMapper::flag($header['confirmed'] ?? false)) {
            self::assertActive($header);

            return $this->solicitudes->update($id, ['status' => false], $session);
        }
        $accion === 'lotes' ? self::assertCanReassignLots($header) : self::assertPending($header);

        $apiById = [];
        foreach ($this->solicitudes->details($id) as $line) {
            $lineId = (int) ($line['id'] ?? 0);
            if ($lineId > 0) {
                $apiById[$lineId] = $line;
            }
        }

        $details = $accion === 'rechazar'
            ? array_map(fn (int $lineId) => ['id' => $lineId, 'quantityConfirmed' => 0.0], array_keys($apiById))
            : self::buildDetails($input['details'] ?? [], $accion, $apiById);

        $payload = match ($accion) {
            'lotes' => ['details' => $details],
            'confirmar' => [
                'status' => true,
                'confirmed' => true,
                'invSapcode' => SolicitudMapper::scalar($input['invSapcode'] ?? null)
                    ?? throw new SolicitudException('Seleccione la unidad de inventario (invSapcode) antes de confirmar la solicitud.'),
                'details' => $details,
            ],
            'rechazar' => ['status' => false, 'confirmed' => false, 'details' => $details],
        };

        return $this->solicitudes->update($id, $payload, $session);
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private static function assertPending(array $header): void
    {
        self::assertActive($header);
        if (SolicitudMapper::flag($header['confirmed'] ?? false)) {
            throw new SolicitudException('Solo se puede confirmar o rechazar una solicitud pendiente (Sin confirmar)');
        }
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private static function assertActive(array $header): void
    {
        if (! SolicitudMapper::flag($header['status'] ?? false)) {
            throw new SolicitudException('La solicitud ya está rechazada o cancelada');
        }
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private static function assertCanReassignLots(array $header): void
    {
        if (! SolicitudMapper::flag($header['confirmed'] ?? false)) {
            throw new SolicitudException('La solicitud debe estar confirmada para reasignar lotes');
        }
        self::assertActive($header);
        if (SapDocument::hasInvoice($header)) {
            throw new SolicitudException('No se pueden reasignar lotes: la factura SAP ya existe');
        }
        if (SapDocument::isInconsistent($header)) {
            throw new SolicitudException('La solicitud está inconsistente en SAP; no se pueden reasignar lotes');
        }
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     * @param  array<int, array<string, mixed>>  $apiById
     * @return list<array<string, mixed>>
     */
    private static function buildDetails(array $lines, string $accion, array $apiById): array
    {
        $details = [];
        $anyQuantity = false;

        foreach ($lines as $line) {
            $lineId = (int) $line['id'];
            $apiLine = $apiById[$lineId] ?? throw new SolicitudException("La línea {$lineId} no pertenece a la solicitud");
            $itemCode = SolicitudMapper::text($apiLine['itemCode'] ?? '');
            $label = $itemCode !== '' ? $itemCode : 'sin código';
            $requested = SolicitudMapper::number($apiLine['quantityRequested'] ?? 0);
            $confirmed = $accion === 'lotes'
                ? SolicitudMapper::number($apiLine['quantityConfirmed'] ?? 0)
                : (float) max(0, (int) round((float) ($line['quantityConfirmed'] ?? 0)));

            if ($requested > 0 && $confirmed > $requested + self::EPSILON) {
                throw new SolicitudException("La cantidad confirmada no puede superar la solicitada en el artículo {$label}");
            }

            $lotes = [];
            if ($confirmed > 0) {
                $anyQuantity = true;
                $lotes = self::lots($line['lotes'] ?? [], $itemCode);
                $sum = array_sum(array_column($lotes, 'quantity'));
                if (abs($sum - $confirmed) > self::EPSILON) {
                    throw new SolicitudException("La suma de lotes debe igualar la cantidad confirmada en el artículo {$label}");
                }
            }

            $details[] = ['id' => $lineId, 'quantityConfirmed' => $confirmed, 'lotes' => $lotes];
        }

        if (! $anyQuantity) {
            throw new SolicitudException('Debe confirmar al menos una cantidad mayor a cero o use Rechazar');
        }

        return $details;
    }

    /**
     * @param  list<array<string, mixed>>  $lots
     * @return list<array{id: int, lote: string, quantity: float, itemCode: string}>
     */
    private static function lots(array $lots, string $itemCode): array
    {
        $out = [];
        foreach ($lots as $lot) {
            $key = SolicitudMapper::lotId($lot['lote'] ?? '');
            $quantity = (float) $lot['quantity'];
            if ($quantity <= 0) {
                continue;
            }
            $out[] = ['id' => (int) ($lot['id'] ?? 0), 'lote' => $key, 'quantity' => $quantity, 'itemCode' => $itemCode];
        }

        return $out;
    }
}
