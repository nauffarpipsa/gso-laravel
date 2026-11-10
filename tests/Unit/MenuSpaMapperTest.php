<?php

namespace Tests\Unit;

use App\Auth\MenuSpaMapper;
use App\Tenancy\Tenant;
use Tests\TestCase;

class MenuSpaMapperTest extends TestCase
{
    public function test_maps_roles_label_to_spa_router_link(): void
    {
        $menu = [
            [
                'label' => 'Opciones',
                'items' => [
                    [
                        'label' => 'Configuraciones',
                        'items' => [
                            ['label' => 'Listado de Roles'],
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

    public function test_documentos_gets_spa_router_link_when_feature_on(): void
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

        $this->assertSame('/documentos', $menu[0]['items'][0]['routerLink']);
        $this->assertArrayNotHasKey('routerLink', $menu[0]['items'][1]);
    }

    public function test_keeps_router_link_sent_by_auth(): void
    {
        $menu = MenuSpaMapper::map([
            ['label' => 'Lista de Usuarios', 'routerLink' => '/usuarios'],
            ['label' => 'Documentos', 'routerLink' => '/'],
        ], Tenant::fromId('pipsa'));

        $this->assertSame('/usuarios', $menu[0]['routerLink']);
        $this->assertSame('/documentos', $menu[1]['routerLink']);
    }

    public function test_solicitud_intercompany_follows_tenant_feature(): void
    {
        $menu = [['label' => 'Solicitud Intercompany']];

        $this->assertSame('/intercompany', MenuSpaMapper::map($menu, Tenant::fromId('pipsa'))[0]['routerLink']);
        $this->assertArrayNotHasKey('routerLink', MenuSpaMapper::map($menu, Tenant::fromId('nauffar'))[0]);
    }

    public function test_maps_usuarios_label_to_spa_router_link(): void
    {
        $menu = [
            [
                'label' => 'Lista de Usuarios',
                'path' => 'apps/configuraciones/users/usuario.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertSame('/usuarios', $mapped[0]['routerLink']);
    }

    public function test_maps_homologacion_intercompany_label(): void
    {
        $menu = [
            [
                'label' => 'Homologacion Intercompany',
                'path' => 'apps/import_export/intercompany_homologation/index.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertSame('/homologacion-intercompany', $mapped[0]['routerLink']);
    }

    public function test_maps_contribucion_producto_label(): void
    {
        $menu = [
            [
                'label' => 'Contribucion por Producto',
                'path' => 'apps/import_export/contribution_product/index.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertSame('/contribucion-producto', $mapped[0]['routerLink']);
    }

    public function test_maps_contribucion_categorias_label(): void
    {
        $menu = [
            [
                'label' => 'Contribucion por Categorias',
                'path' => 'apps/import_export/contribution_category/index.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertSame('/contribucion-categorias', $mapped[0]['routerLink']);
    }

    public function test_maps_homologacion_afiliadas_label(): void
    {
        $menu = [
            [
                'label' => 'Homologacion de Afiliadas',
                'path' => 'apps/import_export/affiliate_homologation/index.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu, Tenant::fromId('pipsa'));

        $this->assertSame('/homologacion-afiliadas', $mapped[0]['routerLink']);
    }
}
