<?php

namespace App\Actions\Intercompany;

use App\Intercompany\IntercompanySession;
use App\Intercompany\SapDocument;
use App\Intercompany\Solicitudes;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;

/**
 * PUT parcial de price/pricePorcentage/comentario por línea. Solo antes de la venta directa:
 * DirectSales envía el precio de la línea, después ya no tiene efecto en SAP.
 */
final class UpdateSolicitudMargenAction
{
    public function __construct(
        private readonly Solicitudes $solicitudes,
    ) {}

    /**
     * @param  list<array{id: int|string, price: float|int|string, pricePorcentage: float|int|string, comentario: string}>  $lines
     * @return array<string, mixed>
     */
    public function execute(IntercompanySession $session, int $id, array $lines): array
    {
        self::assertEditable($this->solicitudes->supplierHeader($id, $session));

        $lineIds = array_map(fn (array $line) => (int) ($line['id'] ?? 0), $this->solicitudes->details($id));
        $details = [];
        foreach ($lines as $line) {
            $lineId = (int) $line['id'];
            if (! in_array($lineId, $lineIds, true)) {
                throw new SolicitudException("La línea {$lineId} no pertenece a la solicitud");
            }
            $details[] = [
                'id' => $lineId,
                'price' => (float) $line['price'],
                'pricePorcentage' => (float) $line['pricePorcentage'],
                'comentario' => trim($line['comentario']),
            ];
        }

        return $this->solicitudes->update($id, ['details' => $details], $session);
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private static function assertEditable(array $header): void
    {
        if (! SolicitudMapper::flag($header['status'] ?? false)) {
            throw new SolicitudException('La solicitud ya está rechazada o cancelada');
        }
        if (SapDocument::hasInvoice($header)) {
            throw new SolicitudException('No se puede editar el margen: la venta directa ya fue creada en SAP');
        }
        if (SapDocument::isInconsistent($header)) {
            throw new SolicitudException('La solicitud está inconsistente en SAP; no se puede editar el margen');
        }
    }
}
