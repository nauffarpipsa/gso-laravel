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
     * @return array{
     *     lotes: list<array{lote: string, available: float, productDescription: string}>,
     *     meta: array{url: string, sede: string, area: string, companyCode: string}
     * }
     */
    public function execute(IntercompanySession $session, string $productId): array
    {
        $location = $this->companies->logisticsLocation($session);
        $companyNumber = $session->requireCompanyNumber();
        $rows = $this->client->productLots($productId, $location['sede'], $location['area'], $companyNumber);

        $lots = [];
        foreach ($rows as $row) {
            $lote = SolicitudMapper::lotId(self::lotKey(
                SolicitudMapper::text($row['stock'] ?? ''),
                SolicitudMapper::text($row['batch'] ?? ''),
                SolicitudMapper::text($row['lote'] ?? ''),
            ));
            $amount = SolicitudMapper::number($row['amount'] ?? 0);
            $rowProduct = SolicitudMapper::text($row['producId'] ?? $row['productId'] ?? '');
            if ($amount <= 0 || ($rowProduct !== '' && $rowProduct !== $productId)) {
                continue;
            }
            if (isset($lots[$lote])) {
                $lots[$lote]['available'] += $amount;

                continue;
            }
            $lots[$lote] = [
                'lote' => $lote,
                'available' => $amount,
                'productDescription' => SolicitudMapper::text($row['productoDescription'] ?? ''),
            ];
        }

        return [
            'lotes' => array_values($lots),
            'meta' => [
                'url' => $this->client->productLotsUrl($productId, $location['sede'], $location['area'], $companyNumber),
                'sede' => $location['sede'],
                'area' => $location['area'],
                'companyCode' => $companyNumber,
            ],
        ];
    }

    /** "CODIGO-ARTICULO/P3254027" → "P3254027". stock y batch vacíos → "" (inventario sin lote). */
    private static function lotKey(string $stock, string $batch, string $lote = ''): string
    {
        if (str_contains($stock, '/')) {
            $parts = explode('/', $stock);
            $suffix = trim((string) end($parts));
            if ($suffix !== '') {
                return $suffix;
            }
        }
        if ($lote !== '' && ! str_contains($lote, '/')) {
            return $lote;
        }

        return $batch !== '' ? $batch : $stock;
    }
}
