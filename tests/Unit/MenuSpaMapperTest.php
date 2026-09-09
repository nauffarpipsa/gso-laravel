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
}
