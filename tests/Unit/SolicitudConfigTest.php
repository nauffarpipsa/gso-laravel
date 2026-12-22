<?php

namespace Tests\Unit;

use App\Intercompany\SolicitudConfig;
use App\Intercompany\SolicitudException;
use Tests\TestCase;

class SolicitudConfigTest extends TestCase
{
    public function test_sales_org_ids_keep_numeric_prefix_from_labeled_env(): void
    {
        config(['solicitud.sales_org_ids' => '3031000 OPERACIONES, 3023220']);

        $config = new SolicitudConfig;

        $this->assertSame(['3031000', '3023220'], $config->salesOrgIds());
        $this->assertSame(['3031000 OPERACIONES', '3023220'], $config->salesOrgLabels());
        $this->assertSame(['3031000 OPERACIONES', '3023220'], $config->forClient()['salesOrgIds']);
    }

    public function test_sales_org_ids_require_configuration(): void
    {
        config(['solicitud.sales_org_ids' => '']);

        $this->expectException(SolicitudException::class);

        (new SolicitudConfig)->salesOrgIds();
    }

    public function test_employee_ids_come_from_config(): void
    {
        config([
            'solicitud.direct_sales_employee_id' => '2324',
            'solicitud.purchase_order_employee_id' => '1236',
        ]);

        $config = new SolicitudConfig;

        $this->assertSame('2324', $config->directSalesEmployeeId());
        $this->assertSame('1236', $config->purchaseOrderEmployeeId());
    }

    public function test_direct_sales_employee_id_requires_configuration(): void
    {
        config(['solicitud.direct_sales_employee_id' => '']);

        $this->expectException(SolicitudException::class);

        (new SolicitudConfig)->directSalesEmployeeId();
    }

    public function test_tax_overrides_match_customer_supplier_pairs(): void
    {
        config([
            'solicitud.direct_sales_tax_code' => '500',
            'solicitud.direct_sales_tax_overrides' => '3000000|3100000=310,1000000|3100000=310',
            'solicitud.purchase_order_tax_code' => '1',
            'solicitud.purchase_order_tax_overrides' => '3000000|3100000=10,1000000|3100000=10',
        ]);

        $config = new SolicitudConfig;

        $this->assertSame('310', $config->directSalesTaxCode('1000000', '3100000'));
        $this->assertSame('310', $config->directSalesTaxCode('3000000', '3100000'));
        $this->assertSame('500', $config->directSalesTaxCode('3100000', '1000000'));
        $this->assertSame('10', $config->purchaseOrderTaxCode('1000000', '3100000'));
        $this->assertSame('10', $config->purchaseOrderTaxCode('3000000', '3100000'));
        $this->assertSame('1', $config->purchaseOrderTaxCode('3100000', '1000000'));
    }

    public function test_skip_freight_matches_customer_supplier_and_warehouse(): void
    {
        config(['solicitud.skip_freight_rules' => '3100000|3031000']);
        $config = new SolicitudConfig;
        $header = ['customerCompanyId' => 3000000, 'supplierCompanyId' => 3100000, 'headSapcode' => '"3031000"'];

        $this->assertTrue($config->skipsFreight($header));
        $this->assertTrue($config->skipsFreight([...$header, 'customerCompanyId' => 3200000]));
        $this->assertFalse($config->skipsFreight([...$header, 'supplierCompanyId' => 3000000]));
        $this->assertFalse($config->skipsFreight([...$header, 'headSapcode' => '3031001']));
        $this->assertSame(
            [['supplierCompanyId' => '3100000', 'headSapcode' => '3031000']],
            $config->forClient()['skipFreightRules'],
        );
    }

    public function test_skip_freight_rejects_rule_without_supplier(): void
    {
        config(['solicitud.skip_freight_rules' => '3031000']);

        $this->expectException(SolicitudException::class);

        (new SolicitudConfig)->skipFreightRules();
    }

    public function test_cross_company_po_pair_is_only_3100000_and_3000000(): void
    {
        $config = new SolicitudConfig;

        $this->assertTrue($config->isCrossCompanyPoPair('3100000', '3000000'));
        $this->assertTrue($config->isCrossCompanyPoPair('3000000', '3100000'));
        $this->assertFalse($config->isCrossCompanyPoPair('3100000', '3200000'));
        $this->assertFalse($config->isCrossCompanyPoPair('3100000', '3100000'));
        $this->assertSame(['3100000', '3000000'], $config->forClient()['crossCompanyPoIds']);
    }
}
