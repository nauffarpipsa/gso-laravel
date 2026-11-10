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
     * @return list<string>
     */
    public function salesOrgIds(): array
    {
        $ids = self::csv((string) config('solicitud.sales_org_ids'));
        if ($ids === []) {
            throw new SolicitudException('Configure SOLICITUD_SALES_ORG_ID en .env para consultar pedidos', 500);
        }

        return $ids;
    }

    public function salesOrderDocType(): string
    {
        return trim((string) config('solicitud.sales_order_doc_type'));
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

    /**
     * @return list<string>
     */
    public function skipFreightHeadSapcodes(): array
    {
        return self::csv((string) config('solicitud.skip_freight_head_sapcodes'));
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
            'skipFreightHeadSapcodes' => $this->skipFreightHeadSapcodes(),
            'reservasEnabled' => $this->reservasEnabled(),
            'salesOrgIds' => self::csv((string) config('solicitud.sales_org_ids')),
        ];
    }

    /**
     * @return list<string>
     */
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
