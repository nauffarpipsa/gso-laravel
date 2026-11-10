<?php

namespace App\Intercompany;

use App\Http\Integrations\IntercompanyClient;

/**
 * Precios ProductCost (proveedor → solicitante, por moneda). Siempre en vivo: no hay caché en disco.
 */
final class SalesPriceCatalog
{
    public function __construct(
        private readonly IntercompanyClient $client,
    ) {}

    /**
     * @return list<array{productCode: string, salesPrice: float, cost: float, contribution: float, salesPriceUsd: float, newCode: ?string, oldDescription: string}>
     */
    public function load(string $sellerCompanyCode, string $buyerCompanyCode, string $currency): array
    {
        $out = [];
        foreach ($this->client->salesPrices($sellerCompanyCode, $buyerCompanyCode, $currency) as $item) {
            $code = self::read($item, 'productCode');
            if ($code === '') {
                continue;
            }
            $out[] = [
                'productCode' => $code,
                'salesPrice' => SolicitudMapper::number(self::read($item, 'salesPrice')),
                'cost' => SolicitudMapper::number(self::read($item, 'cost', 'standardCost', 'purchasePrice')),
                'contribution' => SolicitudMapper::number(self::read($item, 'contribution')),
                'salesPriceUsd' => SolicitudMapper::number(self::read($item, 'salesPriceUsd')),
                'newCode' => self::read($item, 'newCode') ?: null,
                'oldDescription' => self::read($item, 'oldDescription'),
            ];
        }

        return $out;
    }

    /**
     * Por productCode; si no existe, por newCode (homologación de costo).
     *
     * @param  list<array<string, mixed>>  $catalog
     * @return array{entry: array<string, mixed>, matchedBy: 'productCode'|'newCode'}|null
     */
    public static function find(array $catalog, string $code): ?array
    {
        $code = trim($code);
        if ($code === '') {
            return null;
        }
        foreach (['productCode', 'newCode'] as $key) {
            foreach ($catalog as $entry) {
                if (strcasecmp((string) ($entry[$key] ?? ''), $code) === 0) {
                    return ['entry' => $entry, 'matchedBy' => $key];
                }
            }
        }

        return null;
    }

    /**
     * Asigna price/cost/pricePorcentage/priceUsd a cada línea de Create.
     * Precio 0 solo se acepta cuando el match es por newCode (regalía HN).
     *
     * @param  list<array<string, mixed>>  $details
     * @return list<array<string, mixed>>
     */
    public function apply(array $details, string $sellerCompanyCode, string $buyerCompanyCode, string $currency): array
    {
        $catalog = $this->load($sellerCompanyCode, $buyerCompanyCode, $currency);
        $missing = [];
        $zero = [];

        foreach ($details as $i => $row) {
            $found = self::find($catalog, (string) $row['itemCode']);
            if ($found === null) {
                $missing[] = $row['itemCode'];

                continue;
            }
            $entry = $found['entry'];
            $byNewCode = $found['matchedBy'] === 'newCode';
            $details[$i] = [
                ...$row,
                'price' => $entry['salesPrice'],
                'cost' => $entry['cost'],
                'pricePorcentage' => $entry['contribution'],
                'priceUsd' => $entry['salesPriceUsd'],
                'itemCodeMapping' => $byNewCode ? ($entry['productCode'] ?: null) : null,
                'dscriptionCodeMapping' => $byNewCode ? ($entry['oldDescription'] ?: null) : null,
            ];
            if (! $byNewCode && $entry['salesPrice'] <= 0) {
                $zero[] = $row['itemCode'];
            }
        }

        if ($missing !== []) {
            throw new SolicitudException('No se encontró precio de venta para: '.implode(', ', array_unique($missing)));
        }
        if ($zero !== []) {
            throw new SolicitudException('No se puede crear la solicitud: el precio no puede ser 0 para: '.implode(', ', array_unique($zero)));
        }

        return $details;
    }

    /**
     * Primer valor no vacío entre alias camelCase/PascalCase.
     *
     * @param  array<string, mixed>  $item
     */
    private static function read(array $item, string ...$names): string
    {
        $wanted = array_map('strtolower', $names);
        foreach ($item as $key => $value) {
            if (! in_array(strtolower((string) $key), $wanted, true)) {
                continue;
            }
            $text = SolicitudMapper::text($value);
            if ($text !== '' && strcasecmp($text, 'null') !== 0) {
                return $text;
            }
        }

        return '';
    }
}
