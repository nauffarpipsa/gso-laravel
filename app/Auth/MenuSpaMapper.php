<?php

namespace App\Auth;

/**
 * Reescribe nodos del menú IAM hacia rutas SPA migradas (routerLink).
 */
final class MenuSpaMapper
{
    /** @var array<string, string> */
    private const LABEL_TO_SPA = [
        'roles' => '/roles',
        'roles y permisos' => '/roles',
        'listado de roles' => '/roles',
        'lista de usuarios' => '/usuarios',
        'usuarios' => '/usuarios',
        'homologacion intercompany' => '/homologacion-intercompany',
        'homologación intercompany' => '/homologacion-intercompany',
        'contribucion por producto' => '/contribucion-producto',
        'contribución por producto' => '/contribucion-producto',
        'contribucion por categorias' => '/contribucion-categorias',
        'contribución por categorías' => '/contribucion-categorias',
        'contribucion por categorías' => '/contribucion-categorias',
        'homologacion de afiliadas' => '/homologacion-afiliadas',
        'homologación de afiliadas' => '/homologacion-afiliadas',
    ];

    /** @var array<string, string> */
    private const LEGACY_TO_SPA = [
        'apps/configuraciones/roles/role.php' => '/roles',
        'apps/configuraciones/roles/roles.php' => '/roles',
        'apps/configuraciones/roles/role-permission-form.php' => '/roles/nuevo',
        'apps/configuraciones/users/usuario.php' => '/usuarios',
        'apps/configuraciones/users/usuario-crear.php' => '/usuarios/nuevo',
        'apps/import_export/intercompany_homologation/index.php' => '/homologacion-intercompany',
        'apps/import_export/contribution_product/index.php' => '/contribucion-producto',
        'apps/import_export/contribution_category/index.php' => '/contribucion-categorias',
        'apps/import_export/affiliate_homologation/index.php' => '/homologacion-afiliadas',
    ];

    /**
     * @param  list<array<string, mixed>>  $menu
     * @return list<array<string, mixed>>
     */
    public static function map(array $menu): array
    {
        $out = [];
        foreach ($menu as $node) {
            if (! is_array($node)) {
                continue;
            }
            $out[] = self::mapNode($node);
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $node
     * @return array<string, mixed>
     */
    private static function mapNode(array $node): array
    {
        $items = $node['items'] ?? null;
        if (is_array($items) && $items !== []) {
            $mapped = [];
            foreach ($items as $child) {
                if (is_array($child)) {
                    $mapped[] = self::mapNode($child);
                }
            }
            $node['items'] = $mapped;
        }

        $spa = self::resolveSpaRoute($node);
        if ($spa !== null) {
            $node['routerLink'] = $spa;
        }

        return $node;
    }

    /**
     * @param  array<string, mixed>  $node
     */
    private static function resolveSpaRoute(array $node): ?string
    {
        $label = mb_strtolower(trim((string) ($node['label'] ?? '')), 'UTF-8');
        if ($label !== '' && isset(self::LABEL_TO_SPA[$label])) {
            return self::LABEL_TO_SPA[$label];
        }

        foreach (['routerLink', 'route', 'path', 'legacyPath', 'href'] as $key) {
            $raw = trim((string) ($node[$key] ?? ''));
            if ($raw === '' || $raw === '#') {
                continue;
            }
            $normalized = self::normalizeLegacyPath($raw);
            if (isset(self::LEGACY_TO_SPA[$normalized])) {
                return self::LEGACY_TO_SPA[$normalized];
            }
        }

        return null;
    }

    private static function normalizeLegacyPath(string $path): string
    {
        $path = str_replace('\\', '/', $path);

        return ltrim(explode('?', $path)[0], '/');
    }
}
