<?php

namespace Tests\Unit;

use App\Auth\MenuSpaMapper;
use App\Tenancy\Tenant;
use Tests\TestCase;

class MenuSpaMapperTest extends TestCase
{
    public function test_keeps_nested_router_link_sent_by_auth(): void
    {
        $menu = [
            [
                'label' => 'Opciones',
                'items' => [
                    [
                        'label' => 'Configuraciones',
                        'items' => [
                            ['label' => 'Listado de Roles', 'routerLink' => '/roles'],
                        ],
                    ],
                ],
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertSame('/roles', $mapped[0]['items'][0]['items'][0]['routerLink']);
    }

    public function test_ignores_php_path_without_spa_label(): void
    {
        $menu = [
            [
                'label' => 'Etiquetas',
                'path' => 'apps/Impresiones/Etiquetas/Etiquetas.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertArrayNotHasKey('routerLink', $mapped[0]);
    }

    public function test_label_without_router_link_does_not_open_a_view(): void
    {
        $menu = MenuSpaMapper::map([
            [
                'label' => 'Aprobador',
                'items' => [
                    ['label' => 'Documentos'],
                    ['label' => 'Otra cosa'],
                ],
            ],
        ], Tenant::fromId('pipsa'));

        $this->assertArrayNotHasKey('routerLink', $menu[0]['items'][0]);
        $this->assertArrayNotHasKey('routerLink', $menu[0]['items'][1]);
    }

    public function test_keeps_router_link_sent_by_auth(): void
    {
        $menu = MenuSpaMapper::map([
            ['label' => 'Lista de Usuarios', 'routerLink' => '/usuarios'],
            ['label' => 'Documentos', 'routerLink' => '/'],
        ], Tenant::fromId('pipsa'));

        $this->assertSame('/usuarios', $menu[0]['routerLink']);
        $this->assertArrayNotHasKey('routerLink', $menu[1]);
    }

    public function test_solicitud_intercompany_follows_tenant_feature(): void
    {
        $menu = [['label' => 'Solicitud Intercompany', 'routerLink' => '/intercompany']];

        $this->assertSame('/intercompany', MenuSpaMapper::map($menu, Tenant::fromId('pipsa'))[0]['routerLink']);
        $this->assertArrayNotHasKey('routerLink', MenuSpaMapper::map($menu, Tenant::fromId('nauffar'))[0]);
    }

    public function test_php_path_does_not_open_a_view(): void
    {
        $menu = [
            [
                'label' => 'Lista de Usuarios',
                'path' => 'apps/configuraciones/users/usuario.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertArrayNotHasKey('routerLink', $mapped[0]);
    }
}
