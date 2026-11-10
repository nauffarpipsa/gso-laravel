<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanyClient;
use App\Intercompany\CompanyCatalog;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SolicitudMapper;

/**
 * Inventario SAP del artículo en la sede/área de la compañía de sesión (el proveedor que confirma).
 */
final class ListLotesAction
{
    public function __construct(
        private readonly IntercompanyClient $client,
        private readonly CompanyCatalog $companies,
    ) {}

    /**
     * @return list<array{lote: string, available: float, productDescription: string}>
     */
    public function execute(IntercompanySession $session, string $productId): array
    {
        $location = $this->companies->logisticsLocation($session);
        $rows = $this->client->productLots($productId, $location['sede'], $location['area'], $session->requireCompanyNumber());

        $lots = [];
        foreach ($rows as $row) {
            $lote = self::lotKey(SolicitudMapper::text($row['stock'] ?? ''), SolicitudMapper::text($row['batch'] ?? ''));
            $amount = SolicitudMapper::number($row['amount'] ?? 0);
            $rowProduct = SolicitudMapper::text($row['producId'] ?? $row['productId'] ?? '');
            if ($lote === '' || $amount <= 0 || ($rowProduct !== '' && $rowProduct !== $productId)) {
                continue;
            }
            $lots[] = [
                'lote' => $lote,
                'available' => $amount,
                'productDescription' => SolicitudMapper::text($row['productoDescription'] ?? ''),
            ];
        }

        return $lots;
    }

    /** "CODIGO-ARTICULO/P3254027" → "P3254027"; si no, batch o stock. */
    private static function lotKey(string $stock, string $batch): string
    {
        if (str_contains($stock, '/')) {
            $parts = explode('/', $stock);
            $suffix = trim((string) end($parts));
            if ($suffix !== '') {
                return $suffix;
            }
        }

        return $batch !== '' ? $batch : $stock;
    }
}
