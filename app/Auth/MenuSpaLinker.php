<?php

namespace App\Auth;

use App\Tenancy\Tenant;

/**
 * El Auth API no trae rutas SPA. Al migrar un módulo, el BFF pinta routerLink
 * para que el menú de login/me apunte al React Router en lugar del PHP legado.
 */
final class MenuSpaLinker
{
    /**
     * @var array<string, array{route: string, feature: string}>
     */
    private const SPA_ITEMS = [
        'documentos' => ['route' => '/documentos', 'feature' => 'autorizaciones'],
    ];

    /**
     * @param  list<array<string, mixed>>  $menu
     * @return list<array<string, mixed>>
     */
    public static function apply(array $menu, Tenant $tenant): array
    {
        $out = [];
        foreach ($menu as $node) {
            if (! is_array($node)) {
                continue;
            }
            $out[] = self::applyNode($node, $tenant);
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $node
     * @return array<string, mixed>
     */
    private static function applyNode(array $node, Tenant $tenant): array
    {
        $items = $node['items'] ?? null;
        if (is_array($items) && $items !== []) {
            $children = [];
            foreach ($items as $child) {
                if (! is_array($child)) {
                    continue;
                }
                $children[] = self::applyNode($child, $tenant);
            }
            $node['items'] = $children;
        }

        $label = mb_strtolower(trim((string) ($node['label'] ?? '')), 'UTF-8');
        $spec = self::SPA_ITEMS[$label] ?? null;
        if ($spec === null || ! $tenant->feature($spec['feature'])) {
            return $node;
        }

        $node['routerLink'] = $spec['route'];

        return $node;
    }
}
