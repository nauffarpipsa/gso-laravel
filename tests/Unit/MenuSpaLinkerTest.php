<?php

namespace Tests\Unit;

use App\Auth\MenuSpaLinker;
use App\Tenancy\Tenant;
use Tests\TestCase;

class MenuSpaLinkerTest extends TestCase
{
    public function test_documentos_gets_spa_router_link_when_feature_on(): void
    {
        $menu = MenuSpaLinker::apply([
            [
                'label' => 'Aprobador',
                'items' => [
                    ['label' => 'Documentos'],
                    ['label' => 'Otra cosa'],
                ],
            ],
        ], Tenant::fromId('pipsa'));

        $this->assertSame('/documentos', $menu[0]['items'][0]['routerLink']);
        $this->assertArrayNotHasKey('routerLink', $menu[0]['items'][1]);
    }
}
