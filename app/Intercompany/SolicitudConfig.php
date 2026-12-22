<?php

namespace App\Intercompany;

use DateTimeZone;

/**
 * Lectura tipada de config/solicitud.php.
 */
final class SolicitudConfig
{
    /**
     * @return list<string>
     */
    public function currencies(): array
    {
        $list = self::csv((string) config('solicitud.currencies'));
        $list = array_values(array_unique(array_map('strtoupper', $list)));
        if ($list === []) {
            throw new \RuntimeException('Configure SOLICITUD_CURRENCIES en .env');
        }

        return $list;
    }

    public function defaultCurrency(): string
    {
        $default = strtoupper(trim((string) config('solicitud.default_currency')));

        return in_array($default, $this->currencies(), true) ? $default : $this->currencies()[0];
    }

    /**
     * Texto de SOLICITUD_SALES_ORG_ID tal cual el .env (el input de la pantalla).
     *
     * @return list<string>
     */
    public function salesOrgLabels(): array
    {
        $parts = self::csv((string) config('solicitud.sales_org_ids'));
        if ($parts === []) {
            throw new SolicitudException('Configure SOLICITUD_SALES_ORG_ID en .env para consultar pedidos', 500);
        }

        return $parts;
    }

    /**
     * Ids numéricos para SalesOrders/Created. "3031000 OPERACIONES" → 3031000.
     *
     * @return list<string>
     */
    public function salesOrgIds(): array
    {
        $ids = [];
        foreach ($this->salesOrgLabels() as $part) {
            if (preg_match('/^(\d+)/', $part, $m) === 1) {
                $ids[] = $m[1];
            }
        }
        $ids = array_values(array_unique($ids));
        if ($ids === []) {
            throw new SolicitudException('Configure SOLICITUD_SALES_ORG_ID en .env para consultar pedidos', 500);
        }

        return $ids;
    }

    public function defaultHeadSapcode(): string
    {
        return trim((string) config('solicitud.default_head_sapcode'));
    }

    public function timezone(): DateTimeZone
    {
        return new DateTimeZone((string) config('solicitud.timezone'));
    }

    public function fechaRangoDias(): int
    {
        return max(1, (int) config('solicitud.fecha_rango_dias'));
    }

    public function directSalesTaxCode(string $customerCompanyId, string $supplierCompanyId): string
    {
        return self::taxCode(
            (string) config('solicitud.direct_sales_tax_code'),
            (string) config('solicitud.direct_sales_tax_overrides'),
            $customerCompanyId,
            $supplierCompanyId,
        );
    }

    public function purchaseOrderTaxCode(string $customerCompanyId, string $supplierCompanyId): string
    {
        return self::taxCode(
            (string) config('solicitud.purchase_order_tax_code'),
            (string) config('solicitud.purchase_order_tax_overrides'),
            $customerCompanyId,
            $supplierCompanyId,
        );
    }

    public function directSalesEmployeeId(): string
    {
        return self::required('direct_sales_employee_id', 'SOLICITUD_DIRECT_SALES_EMPLOYEE_ID');
    }

    public function purchaseOrderEmployeeId(): string
    {
        return self::required('purchase_order_employee_id', 'SOLICITUD_PURCHASE_ORDER_EMPLOYEE_ID');
    }

    /**
     * El mismo almacén destino puede llevar flete o no según qué compañía proveedora despacha.
     *
     * @return list<array{supplierCompanyId: string, headSapcode: string}>
     */
    public function skipFreightRules(): array
    {
        $rules = [];
        foreach (self::csv((string) config('solicitud.skip_freight_rules')) as $chunk) {
            $parts = array_map('trim', explode('|', $chunk));
            if (count($parts) !== 2 || in_array('', $parts, true)) {
                throw new SolicitudException(
                    "SOLICITUD_SKIP_FREIGHT_HEAD_SAPCODES: '{$chunk}' debe ser supplierCompanyId|headSapcode",
                    500,
                );
            }
            $rules[] = ['supplierCompanyId' => $parts[0], 'headSapcode' => $parts[1]];
        }

        return $rules;
    }

    /**
     * @param  array<string, mixed>  $header
     */
    public function skipsFreight(array $header): bool
    {
        $supplier = SolicitudMapper::text($header['supplierCompanyId'] ?? '');
        $head = SolicitudMapper::scalar($header['headSapcode'] ?? null) ?? '';
        foreach ($this->skipFreightRules() as $rule) {
            if ($rule === ['supplierCompanyId' => $supplier, 'headSapcode' => $head]) {
                return true;
            }
        }

        return false;
    }

    public function maxFreightUsd(): float
    {
        $max = (float) self::required('max_freight_usd', 'SOLICITUD_MAX_FREIGHT_USD');
        if ($max <= 0) {
            throw new SolicitudException('SOLICITUD_MAX_FREIGHT_USD debe ser mayor a cero', 500);
        }

        return $max;
    }

    public function freightStockId(): string
    {
        return trim((string) config('solicitud.flete_stock_id'));
    }

    public function freightExportStockId(): string
    {
        return trim((string) config('solicitud.flete_export_stock_id'));
    }

    /**
     * @return array{name: string, subPath: string}
     */
    public function pdfReport(): array
    {
        $name = trim((string) config('solicitud.pdf_report_name'));
        $subPath = trim((string) config('solicitud.pdf_sub_path'));
        if ($name === '' || $subPath === '') {
            throw new SolicitudException('Configure SOLICITUD_PDF_REPORT_NAME y SOLICITUD_PDF_SUB_PATH en .env', 500);
        }

        return ['name' => $name, 'subPath' => $subPath];
    }

    public function reservasEnabled(): bool
    {
        return (bool) config('solicitud.reservas_enabled');
    }

    /**
     * Par HN donde una empresa puede crear el pedido de compra de la otra (HNL↔USD).
     *
     * @return list<string>
     */
    public function crossCompanyPoIds(): array
    {
        $ids = self::csv((string) config('solicitud.cross_company_po_ids'));

        return $ids !== [] ? $ids : ['3100000', '3000000'];
    }

    public function isCrossCompanyPoPair(string $customerCompanyId, string $supplierCompanyId): bool
    {
        $customer = trim($customerCompanyId);
        $supplier = trim($supplierCompanyId);
        if ($customer === '' || $supplier === '' || $customer === $supplier) {
            return false;
        }

        $ids = $this->crossCompanyPoIds();

        return in_array($customer, $ids, true) && in_array($supplier, $ids, true);
    }

    public function outboundWaitSeconds(): int
    {
        return max(0, (int) config('solicitud.outbound_wait_seconds'));
    }

    /**
     * @return array<string, mixed>
     */
    public function forClient(): array
    {
        return [
            'currencies' => $this->currencies(),
            'defaultCurrency' => $this->defaultCurrency(),
            'defaultHeadSapcode' => $this->defaultHeadSapcode(),
            'fechaRangoDias' => $this->fechaRangoDias(),
            'skipFreightRules' => $this->skipFreightRules(),
            'maxFreightUsd' => $this->maxFreightUsd(),
            'reservasEnabled' => $this->reservasEnabled(),
            'salesOrgIds' => $this->salesOrgLabels(),
            'crossCompanyPoIds' => $this->crossCompanyPoIds(),
        ];
    }

    /**
     * @return list<string>
     */
    private static function required(string $key, string $envName): string
    {
        $value = trim((string) config('solicitud.'.$key));
        if ($value === '') {
            throw new SolicitudException("Configure {$envName} en .env", 500);
        }

        return $value;
    }

    private static function csv(string $raw): array
    {
        $parts = array_map('trim', explode(',', $raw));

        return array_values(array_unique(array_filter($parts, fn (string $part) => $part !== '')));
    }

    private static function taxCode(string $default, string $overrides, string $customer, string $supplier): string
    {
        $default = trim($default);
        if ($default === '') {
            throw new SolicitudException('Configure el código de impuesto de la solicitud en .env', 500);
        }

        $pair = trim($customer).'|'.trim($supplier);
        foreach (self::csv($overrides) as $chunk) {
            [$key, $code] = array_pad(array_map('trim', explode('=', $chunk, 2)), 2, '');
            if ($key === $pair && $code !== '') {
                return $code;
            }
        }

        return $default;
    }
}
