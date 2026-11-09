<?php

namespace Tests\Unit;

use App\Tenancy\CompanyDirectory;
use App\Tenancy\Tenant;
use Tests\TestCase;

class CompanyDirectoryTest extends TestCase
{
    public function test_lists_pipsa_and_nauffar_by_id(): void
    {
        $list = (new CompanyDirectory)->toClientList();
        $byId = [];
        foreach ($list as $row) {
            $byId[$row['id']] = $row;
        }

        $this->assertSame('Procesadora Indrustrial de Plasticos', $byId['pipsa']['name']);
        $this->assertSame('pipsa', $byId['pipsa']['authContract']);
        $this->assertSame('PI', $byId['pipsa']['apiCode']);
        $this->assertSame('Nauffar Germany Doors And Windows', $byId['nauffar']['name']);
        $this->assertSame('pipsa', $byId['nauffar']['authContract']);
        $this->assertSame('DW', $byId['nauffar']['apiCode']);
        $this->assertSame('NauffarLogin.png', $byId['nauffar']['branding']['logo_asset']);
        $this->assertSame('Pipsa.jpg', $byId['pipsa']['branding']['logo_asset']);
        $this->assertSame('Pipsa MFG', $byId['PIMFG']['name']);
        $this->assertSame('PIMFG', $byId['PIMFG']['apiCode']);
        $this->assertSame('PipsaMFG.png', $byId['PIMFG']['branding']['logo_asset']);
        $this->assertArrayNotHasKey('companyNumber', $byId['pipsa']);
    }

    public function test_resolve_pimfg_normalizes_case(): void
    {
        $fallback = Tenant::fromId('pipsa');
        $tenant = (new CompanyDirectory)->resolve('pimfg', $fallback);

        $this->assertSame('PIMFG', $tenant->id);
        $this->assertSame('PIMFG', $tenant->apiCode());
    }

    public function test_resolve_nauffar_id_returns_dw_profile(): void
    {
        $fallback = Tenant::fromId('pipsa');
        $tenant = (new CompanyDirectory)->resolve('nauffar', $fallback);

        $this->assertSame('nauffar', $tenant->id);
        $this->assertSame('pipsa', $tenant->authContract());
        $this->assertSame('DW', $tenant->apiCode());
    }
}
