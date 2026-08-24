<?php

namespace Tests\Feature;

use App\Tenancy\Tenant;
use Tests\TestCase;

class TenantConfigTest extends TestCase
{
    public function test_default_tenant_is_pipsa_with_solicitud(): void
    {
        $tenant = app(Tenant::class);

        $this->assertSame('pipsa', $tenant->id);
        $this->assertSame('pipsa', $tenant->authContract());
        $this->assertSame('PI', $tenant->apiCode());
        $this->assertTrue($tenant->feature('solicitud'));
        $this->assertTrue($tenant->feature('operaciones'));
        $this->assertFalse($tenant->feature('requisas'));
        $this->assertSame('http://192.168.10.81:8023/api/PI/Auth', $tenant->api('login'));
        $this->assertSame('http://192.168.10.81:8023/api/PI', $tenant->api('auth'));
        $this->assertSame('http://192.168.10.81:8023/api', $tenant->api('api'));
        $this->assertSame($tenant->api('api'), $tenant->api('intercompany'));
        $this->assertSame($tenant->api('api'), $tenant->api('pagos_sap'));
        $this->assertSame($tenant->api('api'), $tenant->api('documentos'));
        $this->assertSame('http://192.168.10.81:4002', $tenant->api('websocket'));
        $this->assertSame('http://192.168.10.81:8030/api/', $tenant->api('prestamos'));
        $this->assertSame($tenant->api('prestamos'), $tenant->api('prestamos_sap'));
        $this->assertSame($tenant->api('prestamos'), $tenant->api('catalogos_bancos'));
        $this->assertSame('http://192.168.10.81:4007/api/', $tenant->api('amortizacion'));
        $this->assertSame($tenant->api('amortizacion'), $tenant->api('reportes'));
        $this->assertSame('Procesadora Indrustrial de Plasticos', $tenant->branding()['title']);
        $this->assertSame('104', (string) ($tenant->login()['company_number'] ?? ''));
        $this->assertSame('/CorporativoPipsa/GSO', $tenant->legacyBasePath());
    }

    public function test_nauffar_uses_shared_base_with_dw_and_own_websocket(): void
    {
        $tenant = Tenant::fromId('nauffar');

        $this->assertSame('pipsa', $tenant->authContract());
        $this->assertSame('DW', $tenant->apiCode());
        $this->assertFalse($tenant->feature('solicitud'));
        $this->assertFalse($tenant->feature('contributions'));
        $this->assertFalse($tenant->feature('operaciones'));
        $this->assertTrue($tenant->feature('prestamos'));
        $this->assertTrue($tenant->feature('requisas'));
        $this->assertSame('http://192.168.10.81:8023/api/DW/Auth', $tenant->api('login'));
        $this->assertSame('http://192.168.10.81:8023/api/DW', $tenant->api('auth'));
        $this->assertSame('http://192.168.10.81:8023/api', $tenant->api('api'));
        $this->assertSame($tenant->api('api'), $tenant->api('intercompany'));
        $this->assertSame('http://192.168.10.80:4002', $tenant->api('websocket'));
        $this->assertSame('http://192.168.10.80:8030/api/', $tenant->api('prestamos'));
        $this->assertSame($tenant->api('prestamos'), $tenant->api('prestamos_sap'));
        $this->assertSame('http://192.168.10.80:4005/api/', $tenant->api('amortizacion'));
        $this->assertSame($tenant->api('amortizacion'), $tenant->api('reportes'));
        $this->assertSame('/Corporativo/GSO', $tenant->legacyBasePath());
        $this->assertSame('Nauffar Germany Doors And Windows', $tenant->branding()['title']);
        $this->assertSame('103', (string) ($tenant->login()['company_number'] ?? ''));
    }

    public function test_unknown_tenant_is_rejected(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        Tenant::fromId('acme');
    }

    public function test_helper_resolves_bound_tenant(): void
    {
        $this->assertInstanceOf(Tenant::class, tenant());
        $this->assertTrue(tenant('features.solicitud'));
    }
}
