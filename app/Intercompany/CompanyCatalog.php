<?php

namespace App\Intercompany;

use App\Http\Integrations\IntercompanyClient;

/**
 * Catálogos por compañía: Company/Get (memo por request), sedes, unidades de venta e inventario.
 * Las partes cliente/proveedor de una solicitud salen de aquí, nunca del body del SPA.
 */
final class CompanyCatalog
{
    /** @var array<string, list<array<string, mixed>>> */
    private array $companiesByGroup = [];

    public function __construct(
        private readonly IntercompanyClient $client,
    ) {}

    /**
     * Proveedoras posibles: activas, con venta directa y distintas a la compañía de sesión.
     *
     * @return list<array<string, mixed>>
     */
    public function suppliers(IntercompanySession $session, string $group): array
    {
        $out = [];
        foreach ($this->companies($group) as $row) {
            if (! SolicitudMapper::flag($row['status'] ?? false)
                || ! SolicitudMapper::flag($row['directSalesPossible'] ?? false)
                || SolicitudMapper::text($row['companyId'] ?? '') === $session->companyCode) {
                continue;
            }
            $out[] = SolicitudMapper::company($row);
        }

        return $out;
    }

    /**
     * Compañía de sesión activa en su grupo (solicitante / proveedor que confirma).
     *
     * @return array<string, mixed>
     */
    public function sessionCompany(IntercompanySession $session): array
    {
        foreach ($this->companies($session->group) as $row) {
            if (SolicitudMapper::flag($row['status'] ?? false) && SolicitudMapper::text($row['companyId'] ?? '') === $session->companyCode) {
                return $row;
            }
        }

        throw new SolicitudException('No se encontró la compañía de sesión en el catálogo intercompany', 404);
    }

    /**
     * Busca por companyId SAP en el grupo de sesión y luego en todas.
     *
     * @return array<string, mixed>|null
     */
    public function find(string $companyId, IntercompanySession $session): ?array
    {
        $companyId = trim($companyId);
        if ($companyId === '' || $companyId === '0') {
            return null;
        }
        foreach (array_unique([$session->group, '']) as $group) {
            foreach ($this->companies($group) as $row) {
                if (SolicitudMapper::text($row['companyId'] ?? '') === $companyId) {
                    return $row;
                }
            }
        }

        return null;
    }

    /**
     * @return array{customerCompanyId: int, customerId: string}
     */
    public function customerParty(IntercompanySession $session): array
    {
        $row = $this->find($session->companyCode, $session)
            ?? throw new SolicitudException('No se encontró la compañía solicitante en el catálogo intercompany');
        $customerId = SolicitudMapper::text($row['customerId'] ?? '');
        if ($customerId === '') {
            throw new SolicitudException('customerId del solicitante no está configurado en el catálogo');
        }

        return ['customerCompanyId' => (int) $session->companyCode, 'customerId' => $customerId];
    }

    /**
     * @return array{companyId: int, supplierCompanyId: int, supplierId: string, companyProductId: string}
     */
    public function supplierParty(int $supplierCompanyId, IntercompanySession $session): array
    {
        $row = $this->find((string) $supplierCompanyId, $session)
            ?? throw new SolicitudException('No se encontró la compañía proveedora en el catálogo intercompany');
        $pk = (int) ($row['id'] ?? 0);
        $supplierId = SolicitudMapper::text($row['supplierId'] ?? '');
        if ($pk <= 0) {
            throw new SolicitudException('companyId (id interno) de la compañía proveedora no disponible');
        }
        if ($supplierId === '') {
            throw new SolicitudException('supplierId de la compañía proveedora no está configurado');
        }

        return [
            'companyId' => $pk,
            'supplierCompanyId' => (int) ($row['companyId'] ?? $supplierCompanyId),
            'supplierId' => $supplierId,
            'companyProductId' => SolicitudMapper::text($row['companyProductId'] ?? ''),
        ];
    }

    /**
     * Monedas habilitadas en Company/Get (`listCurrencies`) para la compañía SAP.
     *
     * @return list<array{currencyCode: string, currencyName: string, symbol: string, isDefault: bool}>
     */
    public function currenciesOf(string $companyId, IntercompanySession $session): array
    {
        $row = $this->find($companyId, $session)
            ?? throw new SolicitudException("No se encontró la compañía {$companyId} en el catálogo intercompany");
        $list = SolicitudMapper::currencies($row['listCurrencies'] ?? []);
        if ($list === []) {
            throw new SolicitudException("La compañía {$companyId} no tiene monedas configuradas (listCurrencies)");
        }

        return $list;
    }

    public function assertCurrency(string $companyId, string $currency, IntercompanySession $session): void
    {
        $codes = array_column($this->currenciesOf($companyId, $session), 'currencyCode');
        $currency = SolicitudMapper::currency($currency);
        if (! in_array($currency, $codes, true)) {
            throw new SolicitudException(
                "La moneda {$currency} no está habilitada para la compañía {$companyId}. Use: ".implode(', ', $codes)
            );
        }
    }

    /** Solicitante con purchaseOrderPossible exige almacén destino (headSapcode). */
    public function requiresWarehouse(IntercompanySession $session): bool
    {
        $row = $this->find($session->companyCode, $session);

        return $row === null || SolicitudMapper::flag($row['purchaseOrderPossible'] ?? false);
    }

    /**
     * Sede/área logística de la compañía de sesión para consultar lotes.
     *
     * @return array{sede: string, area: string}
     */
    public function logisticsLocation(IntercompanySession $session): array
    {
        $row = $this->sessionCompany($session);
        $sede = SolicitudMapper::text($row['sede'] ?? '');
        $area = SolicitudMapper::text($row['area'] ?? '');
        if ($sede === '' || $area === '') {
            throw new SolicitudException('La compañía de sesión no tiene sede o área logística configuradas');
        }

        return ['sede' => $sede, 'area' => $area];
    }

    /**
     * Almacenes destino (Headquarter) de la compañía de sesión.
     *
     * @return list<array{sapCode: string, description: string}>
     */
    public function headquarters(IntercompanySession $session): array
    {
        $out = [];
        foreach ($this->client->headquarters($session->companyCode) as $row) {
            $sapCode = SolicitudMapper::text($row['sapCode'] ?? '');
            if (! SolicitudMapper::flag($row['status'] ?? false)
                || SolicitudMapper::text($row['companyId'] ?? '') !== $session->companyCode
                || $sapCode === '') {
                continue;
            }
            $out[] = ['sapCode' => $sapCode, 'description' => SolicitudMapper::text($row['description'] ?? '')];
        }

        return $out;
    }

    /**
     * @return list<array{saleSapCode: string, saleDescription: string}>
     */
    public function salesUnits(string $supplierCompanyId, IntercompanySession $session): array
    {
        $out = [];
        foreach ($this->client->salesUnits($supplierCompanyId, $session->salesCountry()) as $row) {
            if (array_key_exists('saleStatus', $row) && ! SolicitudMapper::flag($row['saleStatus'])) {
                continue;
            }
            $sapCode = SolicitudMapper::text($row['saleSapCode'] ?? $row['sapCode'] ?? '');
            if ($sapCode !== '') {
                $out[] = [
                    'saleSapCode' => $sapCode,
                    'saleDescription' => SolicitudMapper::text($row['saleDescription'] ?? $row['description'] ?? ''),
                ];
            }
        }

        return $out;
    }

    /** Unidad de venta vigente del proveedor; no se confía en la que muestre el SPA. */
    public function saleSapcode(string $supplierCompanyId, IntercompanySession $session): string
    {
        return $this->salesUnits($supplierCompanyId, $session)[0]['saleSapCode']
            ?? throw new SolicitudException('La compañía proveedora no tiene unidad de venta configurada');
    }

    /**
     * Unidades de inventario (invSapcode) de la compañía de sesión.
     *
     * @return list<array{invSapcode: string, description: string}>
     */
    public function inventoryUnits(IntercompanySession $session): array
    {
        $out = [];
        foreach ($this->client->inventoryUnits($session->companyCode) as $row) {
            if (array_key_exists('inveStatus', $row) && ! SolicitudMapper::flag($row['inveStatus'])) {
                continue;
            }
            $sapCode = SolicitudMapper::text($row['inveSapCode'] ?? $row['inveSapcode'] ?? '');
            if ($sapCode !== '') {
                $out[] = ['invSapcode' => $sapCode, 'description' => SolicitudMapper::text($row['inveDescription'] ?? '')];
            }
        }

        return $out;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function companies(string $group): array
    {
        return $this->companiesByGroup[$group] ??= $this->client->companies($group);
    }
}
