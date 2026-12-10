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
        $this->assertSame('test', config('gso-apis.env'));
        $this->assertSame('gso-session-test', config('session.cookie'));
        $this->assertSame('http://192.168.10.81:8023/api', $tenant->api('api'));
        $this->assertSame('http://192.168.10.81:8023/api', $tenant->api('intercompany'));
        $this->assertSame($tenant->api('api'), $tenant->api('pagos_sap'));
        $this->assertSame($tenant->api('api'), $tenant->api('report_viewer'));
        $this->assertSame('http://192.168.10.81:4009', $tenant->api('reservas_inv'));
        $this->assertSame('http://192.168.10.81:8002', $tenant->api('documentos'));
        $this->assertSame('http://192.168.10.81:3002/Corporativo', $tenant->api('corporativo_odata'));
        $this->assertSame('http://192.168.10.81:4002', $tenant->api('websocket'));
        $this->assertSame('http://192.168.10.81:8030/api/', $tenant->api('prestamos'));
        $this->assertSame($tenant->api('prestamos'), $tenant->api('prestamos_sap'));
        $this->assertSame($tenant->api('prestamos'), $tenant->api('catalogos_bancos'));
        $this->assertSame('http://192.168.10.81:4007/api/', $tenant->api('amortizacion'));
        $this->assertSame($tenant->api('amortizacion'), $tenant->api('reportes'));
        $this->assertSame('Procesadora Indrustrial de Plasticos', $tenant->branding()['title']);
        $this->assertSame('104', (string) ($tenant->login()['company_number'] ?? ''));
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
        $this->assertSame('http://192.168.10.81:8023/api', $tenant->api('intercompany'));
        $this->assertSame('http://192.168.10.80:8002', $tenant->api('documentos'));
        $this->assertSame('http://192.168.10.80:3002/Corporativo', $tenant->api('corporativo_odata'));
        $this->assertSame('http://192.168.10.80:4002', $tenant->api('websocket'));
        $this->assertSame('http://192.168.10.80:8030/api/', $tenant->api('prestamos'));
        $this->assertSame($tenant->api('prestamos'), $tenant->api('prestamos_sap'));
        $this->assertSame('http://192.168.10.80:4005/api/', $tenant->api('amortizacion'));
        $this->assertSame($tenant->api('amortizacion'), $tenant->api('reportes'));
        $this->assertSame('Nauffar Germany Doors And Windows', $tenant->branding()['title']);
        $this->assertSame('103', (string) ($tenant->login()['company_number'] ?? ''));
    }

    public function test_pimfg_uses_own_auth_code_and_pipsa_hosts(): void
    {
        $tenant = Tenant::fromId('pimfg');

        $this->assertSame('PIMFG', $tenant->id);
        $this->assertSame('pipsa', $tenant->authContract());
        $this->assertSame('PIMFG', $tenant->apiCode());
        $this->assertSame('media/logos/companies/pimfg/login.png', $tenant->branding()['logo_asset']);
        $this->assertSame('media/logos/companies/pimfg/menu.svg', $tenant->branding()['menu_logo_asset']);
        $this->assertSame('http://192.168.10.81:8023/api/PIMFG/Auth', $tenant->api('login'));
        $this->assertSame('http://192.168.10.81:4002', $tenant->api('websocket'));
        $this->assertSame('http://192.168.10.81:8030/api/', $tenant->api('prestamos'));
        $this->assertSame('Pipsa MFG', $tenant->name());
    }

    public function test_unknown_tenant_is_rejected(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        Tenant::fromId('acme');
    }

    public function test_empty_app_tenant_throws(): void
    {
        config(['tenancy.id' => '']);

        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('APP_TENANT');
        Tenant::fromEnv();
    }

    public function test_unknown_api_key_throws(): void
    {
        $this->expectException(\RuntimeException::class);
        $this->expectExceptionMessage('no configurada');
        Tenant::fromId('pipsa')->api('clave_que_no_existe');
    }

    public function test_helper_resolves_bound_tenant(): void
    {
        $this->assertInstanceOf(Tenant::class, tenant());
        $this->assertTrue(tenant('features.solicitud'));
    }
}
