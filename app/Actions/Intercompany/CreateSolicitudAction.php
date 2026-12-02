<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanyClient;
use App\Intercompany\CompanyCatalog;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SalesPriceCatalog;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;
use App\Intercompany\SolicitudPermission;
use DateTimeImmutable;
use DateTimeZone;

/**
 * RequestHeader/Create (manual o desde pedidos). Partes, unidad de venta y precios se
 * resuelven en el servidor; del SPA solo se toman proveedor, moneda, almacén y cantidades.
 */
final class CreateSolicitudAction
{
    public function __construct(
        private readonly IntercompanyClient $client,
        private readonly CompanyCatalog $companies,
        private readonly SalesPriceCatalog $prices,
    ) {}

    /**
     * @param  array{supplierCompanyId: int, currency: string, headSapcode?: ?string, details: list<array<string, mixed>>, origin?: list<array<string, mixed>>}  $input
     */
    public function execute(IntercompanySession $session, array $input): mixed
    {
        $origin = $input['origin'] ?? [];
        $customer = $this->companies->customerParty($session);
        $supplier = $this->resolveSupplier((int) $input['supplierCompanyId'], $session);
        $currency = SolicitudMapper::currency($input['currency']);
        $this->companies->assertCurrency((string) $supplier['supplierCompanyId'], $currency, $session);

        $headSapcode = trim((string) ($input['headSapcode'] ?? ''));
        if ($headSapcode === '' && ($origin !== [] || $this->companies->requiresWarehouse($session))) {
            throw new SolicitudException('Seleccione el almacén destino (headSapcode)');
        }

        $sellerCode = (string) $supplier['supplierCompanyId'];
        $details = $this->prices->apply(
            self::consolidate($input['details']),
            $sellerCode,
            (string) $customer['customerCompanyId'],
            $currency,
        );

        $payload = [
            'companyId' => $supplier['companyId'],
            'customerCompanyId' => $customer['customerCompanyId'],
            'supplierCompanyId' => $supplier['supplierCompanyId'],
            'customerId' => $customer['customerId'],
            'supplierId' => $supplier['supplierId'],
            'saleSapcode' => SolicitudMapper::sapCode($this->companies->saleSapcode($sellerCode, $session)),
            'currency' => $currency,
            'taxCode' => 'EXE',
            'createBy' => $session->userName,
            'createAt' => (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.v\Z'),
            'origin' => self::origin($origin),
            'details' => $details,
        ];
        if ($headSapcode !== '') {
            $payload['headSapcode'] = SolicitudMapper::sapCode($headSapcode);
        }

        return $this->client->createRequest($payload);
    }

    /**
     * El proveedor debe estar en la lista que el usuario puede ver (grupo de sesión salvo permiso).
     *
     * @return array{companyId: int, supplierCompanyId: int, supplierId: string, companyProductId: string}
     */
    private function resolveSupplier(int $supplierCompanyId, IntercompanySession $session): array
    {
        $anyGroup = $session->can(SolicitudPermission::ELEGIR_PROVEEDOR, SolicitudPermission::FILTRAR_GRUPO);
        $allowed = array_column($this->companies->suppliers($session, $anyGroup ? '' : $session->group), 'companyId');
        if (! in_array($supplierCompanyId, $allowed, true)) {
            throw new SolicitudException('La compañía proveedora no está disponible para su compañía');
        }

        return $this->companies->supplierParty($supplierCompanyId, $session);
    }

    /**
     * Una línea por itemCode (suma cantidades); lineNumberSap = 10, 20, ...
     *
     * @param  list<array<string, mixed>>  $lines
     * @return list<array<string, mixed>>
     */
    private static function consolidate(array $lines): array
    {
        $byCode = [];
        foreach ($lines as $line) {
            $code = trim((string) $line['itemCode']);
            $row = $byCode[$code] ?? [
                'itemCode' => $code,
                'itemCodeHomolocated' => null,
                'dscriptionCodeHomolocated' => null,
                'itemDscription' => '',
                'quantityRequested' => 0.0,
                'price' => 0.0,
                'weight' => 0.0,
            ];
            $row['quantityRequested'] += (float) $line['quantityRequested'];
            $row['itemDscription'] = $row['itemDscription'] ?: trim((string) ($line['itemDscription'] ?? ''));
            $row['itemCodeHomolocated'] ??= SolicitudMapper::nullable($line['buyerItemId'] ?? null);
            $row['dscriptionCodeHomolocated'] ??= SolicitudMapper::nullable($line['buyerItemDescription'] ?? null);
            if ((float) ($line['weight'] ?? 0) > 0) {
                $row['weight'] = (float) $line['weight'];
            }
            $byCode[$code] = $row;
        }

        $rows = array_values($byCode);
        foreach ($rows as $i => $row) {
            $rows[$i]['lineNumberSap'] = ($i + 1) * 10;
        }

        return $rows;
    }

    /**
     * [{orderId, customerId, items:[{productId, quantity}]}]
     *
     * @param  list<array<string, mixed>>  $orders
     * @return list<array<string, mixed>>
     */
    private static function origin(array $orders): array
    {
        return array_map(fn (array $order) => [
            'orderId' => trim((string) $order['orderId']),
            'customerId' => trim((string) ($order['customerId'] ?? '')),
            'items' => array_map(fn (array $item) => [
                'productId' => trim((string) $item['productId']),
                'quantity' => (float) $item['quantity'],
            ], $order['items']),
        ], $orders);
    }
}
