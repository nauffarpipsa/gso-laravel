<?php

namespace Tests\Unit;

use App\Auth\CanonicalSession;
use App\Auth\ScreenGate;
use PHPUnit\Framework\TestCase;

class ScreenGateTest extends TestCase
{
    public function test_allows_when_permission_path_is_active(): void
    {
        $session = $this->session(menu: [], pathActive: ['/documentos' => true]);

        $this->assertTrue(ScreenGate::allows($session, '/documentos'));
    }

    public function test_allows_legacy_php_permission_path(): void
    {
        $session = $this->session(
            menu: [],
            pathActive: ['apps/autorizaciones/documentos/documentos.php' => true],
        );

        $this->assertTrue(ScreenGate::allows($session, '/documentos'));
    }

    public function test_allows_when_menu_has_documentos(): void
    {
        $session = $this->session(
            menu: [
                ['label' => 'Aprobador', 'items' => [['label' => 'Documentos', 'routerLink' => '/documentos']]],
            ],
            pathActive: [],
        );

        $this->assertTrue(ScreenGate::allows($session, '/documentos'));
    }

    public function test_denies_without_view_on_role(): void
    {
        $session = $this->session(
            menu: [['label' => 'Prestamos', 'items' => []]],
            pathActive: ['/prestamos' => true],
        );

        $this->assertFalse(ScreenGate::allows($session, '/documentos'));
    }

    /**
     * @param  list<array<string, mixed>>  $menu
     * @param  array<string, bool>  $pathActive
     */
    private function session(array $menu, array $pathActive): CanonicalSession
    {
        return new CanonicalSession(
            user: ['userName' => 'jperez'],
            menu: $menu,
            permissions: [],
            userName: 'jperez',
            employeeCode: null,
            department: null,
            email: null,
            token: null,
            context: [],
            permissionPathActive: $pathActive,
        );
    }
}
