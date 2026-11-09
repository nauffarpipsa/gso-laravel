<?php

namespace Tests\Unit;

use App\Auth\MenuSpaMapper;
use PHPUnit\Framework\TestCase;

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

        $mapped = MenuSpaMapper::map($menu);

        $this->assertSame('/roles', $mapped[0]['items'][0]['items'][0]['routerLink']);
    }

    public function test_maps_legacy_path_to_spa_router_link(): void
    {
        $menu = [
            [
                'label' => 'Roles',
                'path' => 'apps/configuraciones/roles/role.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu);

        $this->assertSame('/roles', $mapped[0]['routerLink']);
    }

    public function test_maps_usuarios_label_to_spa_router_link(): void
    {
        $menu = [
            [
                'label' => 'Lista de Usuarios',
                'path' => 'apps/configuraciones/users/usuario.php',
            ],
        ];

        $mapped = MenuSpaMapper::map($menu);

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

        $mapped = MenuSpaMapper::map($menu);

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

        $mapped = MenuSpaMapper::map($menu);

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

        $mapped = MenuSpaMapper::map($menu);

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

        $mapped = MenuSpaMapper::map($menu);

        $this->assertSame('/homologacion-afiliadas', $mapped[0]['routerLink']);
    }
}
