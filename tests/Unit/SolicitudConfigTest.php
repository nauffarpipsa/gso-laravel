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
