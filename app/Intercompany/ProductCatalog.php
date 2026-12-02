<?php

namespace App\Intercompany;

use App\Http\Integrations\IntercompanyClient;

/**
 * Productos/pesos (MerchandiseMovements/Products/ByCompany) con homologación del comprador.
 */
final class ProductCatalog
{
    public function __construct(
        private readonly IntercompanyClient $client,
        private readonly CompanyCatalog $companies,
        private readonly SalesPriceCatalog $prices,
    ) {}

    /**
     * Catálogo de la solicitud manual. Con proveedor (permiso de paso 1): catálogo del proveedor
     * (companyProductId) + precios de referencia; sin proveedor: catálogo de la compañía de sesión.
     *
     * @return array{productos: list<array<string, mixed>>, avisoPrecios: ?string}
     */
    public function forManual(IntercompanySession $session, ?int $supplierCompanyId, string $currency): array
    {
        $companyNumber = $session->requireCompanyNumber();
        $party = [];
        $priceCatalog = [];
        $priceWarning = null;

        if ($supplierCompanyId !== null) {
            $row = $this->companies->find((string) $supplierCompanyId, $session)
                ?? throw new SolicitudException('No se encontró la compañía proveedora en el catálogo intercompany');
            $companyNumber = SolicitudMapper::text($row['companyProductId'] ?? '')
                ?: throw new SolicitudException('La compañía proveedora no tiene un id configurado para cargar productos');
            $party = ['providerCompanyId' => (string) $supplierCompanyId, 'buyerCompanyId' => $session->companyCode];
            $this->companies->assertCurrency((string) $supplierCompanyId, $currency, $session);
            try {
                $priceCatalog = $this->prices->load((string) $supplierCompanyId, $session->companyCode, $currency);
            } catch (SolicitudException $e) {
                $priceWarning = 'Precios de referencia no disponibles: '.$e->getMessage();
            }
        }

        $products = [];
        foreach ($this->client->productsByCompany($companyNumber, $party) as $item) {
            $product = self::product($item);
            if ($product === null) {
                continue;
            }
            $price = SalesPriceCatalog::find($priceCatalog, $product['productId'])['entry'] ?? [];
            $products[] = [
                ...$product,
                'salesPrice' => (float) ($price['salesPrice'] ?? 0),
                'salesPriceUsd' => (float) ($price['salesPriceUsd'] ?? 0),
            ];
        }
        usort($products, fn (array $a, array $b) => strcasecmp($a['productId'], $b['productId']));

        return ['productos' => $products, 'avisoPrecios' => $priceWarning];
    }

    /**
     * Peso y homologación por producto (flujo desde pedido), consultas en paralelo.
     *
     * @param  list<string>  $productIds
     * @return array<string, array<string, mixed>>
     */
    public function weights(IntercompanySession $session, array $productIds, int $supplierCompanyId): array
    {
        $party = ['providerCompanyId' => (string) $supplierCompanyId, 'buyerCompanyId' => $session->companyCode];
        $out = [];
        foreach ($this->client->productsByIds($session->requireCompanyNumber(), $productIds, $party) as $productId => $item) {
            $product = $item !== null ? self::product($item) : null;
            $out[$productId] = $product !== null
                ? [...$product, 'productId' => $productId, 'found' => true]
                : ['productId' => $productId, 'productDescription' => '', 'netWeightKg' => 0.0, 'buyerItemId' => null, 'buyerItemDescription' => null, 'found' => false];
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $item
     * @return array{productId: string, productDescription: string, netWeightKg: float, buyerItemId: ?string, buyerItemDescription: ?string}|null
     */
    private static function product(array $item): ?array
    {
        $productId = SolicitudMapper::text($item['productId'] ?? '');
        if ($productId === '') {
            return null;
        }

        return [
            'productId' => $productId,
            'productDescription' => SolicitudMapper::text($item['productDescription'] ?? ''),
            'netWeightKg' => SolicitudMapper::number($item['netWeight'] ?? 0),
            'buyerItemId' => SolicitudMapper::nullable($item['buyerItemId'] ?? $item['BuyerItemId'] ?? null),
            'buyerItemDescription' => SolicitudMapper::nullable($item['buyerItemDescription'] ?? $item['BuyerItemDescription'] ?? null),
        ];
    }
}
