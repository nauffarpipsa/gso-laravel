<?php

namespace App\Auth;

/**
 * Vista de pantalla (typeId 1) asignada al rol: path activo y/o ítem en el menú de Auth.
 */
final class ScreenGate
{
    /**
     * @var array<string, list<string>>
     */
    private const PATH_ALIASES = [
        '/documentos' => [
            '/documentos',
            'apps/autorizaciones/documentos/documentos.php',
        ],
    ];

    /**
     * @var array<string, list<string>>
     */
    private const MENU_LABELS = [
        '/documentos' => ['documentos'],
    ];

    public static function allows(CanonicalSession $session, string $screen): bool
    {
        foreach (self::PATH_ALIASES[$screen] ?? [$screen] as $path) {
            $key = mb_strtolower($path, 'UTF-8');
            if (($session->permissionPathActive[$key] ?? false) === true) {
                return true;
            }
        }

        return self::menuHasScreen($session->menu, $screen);
    }

    /**
     * @param  list<array<string, mixed>>  $menu
     */
    private static function menuHasScreen(array $menu, string $screen): bool
    {
        $labels = self::MENU_LABELS[$screen] ?? [];

        foreach ($menu as $node) {
            if (! is_array($node)) {
                continue;
            }

            $router = trim((string) ($node['routerLink'] ?? $node['route'] ?? ''));
            if ($router === $screen) {
                return true;
            }

            $label = mb_strtolower(trim((string) ($node['label'] ?? '')), 'UTF-8');
            if ($label !== '' && in_array($label, $labels, true)) {
                return true;
            }

            $items = $node['items'] ?? [];
            if (is_array($items) && $items !== [] && self::menuHasScreen(array_values($items), $screen)) {
                return true;
            }
        }

        return false;
    }
}
