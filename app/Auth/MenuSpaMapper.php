<?php

namespace App\Auth;

use App\Tenancy\Tenant;

/**
 * El menú de Auth trae routerLink. Si ya es una ruta (`/roles`), se conserva.
 * `/` o vacío sigue el label de las pantallas que ya existen.
 */
final class MenuSpaMapper
{
    /** @var array<string, string> */
    private const LABEL_TO_SPA = [
        'documentos' => '/documentos',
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
        'solicitud intercompany' => '/intercompany',
    ];

    /** @var array<string, string> */
    private const FEATURE_BY_ROUTE = [
        '/documentos' => 'autorizaciones',
        '/intercompany' => 'solicitud',
    ];

    /**
     * @param  list<array<string, mixed>>  $menu
     * @return list<array<string, mixed>>
     */
    public static function map(array $menu, Tenant $tenant): array
    {
        $out = [];
        foreach ($menu as $node) {
            if (! is_array($node)) {
                continue;
            }
            $out[] = self::mapNode($node, $tenant);
        }

        return $out;
    }

    /**
     * @param  array<string, mixed>  $node
     * @return array<string, mixed>
     */
    private static function mapNode(array $node, Tenant $tenant): array
    {
        $items = $node['items'] ?? null;
        if (is_array($items) && $items !== []) {
            $mapped = [];
            foreach ($items as $child) {
                if (is_array($child)) {
                    $mapped[] = self::mapNode($child, $tenant);
                }
            }
            $node['items'] = $mapped;
        }

        $existing = trim((string) ($node['routerLink'] ?? ''));
        $spa = self::resolveSpaRoute($node, $tenant);
        if ($spa !== null) {
            $node['routerLink'] = $spa;
        } elseif ($existing !== '' && $existing !== '/' && $existing !== '#' && ! str_starts_with($existing, 'http://') && ! str_starts_with($existing, 'https://')) {
            unset($node['routerLink']);
        }

        return $node;
    }

    /**
     * @param  array<string, mixed>  $node
     */
    private static function resolveSpaRoute(array $node, Tenant $tenant): ?string
    {
        $existing = trim((string) ($node['routerLink'] ?? ''));
        if ($existing !== '' && $existing !== '/' && $existing !== '#' && str_starts_with($existing, '/')) {
            return self::routeIfFeature($tenant, explode('?', $existing)[0]);
        }

        $label = mb_strtolower(trim((string) ($node['label'] ?? '')), 'UTF-8');
        if ($label !== '' && isset(self::LABEL_TO_SPA[$label])) {
            return self::routeIfFeature($tenant, self::LABEL_TO_SPA[$label]);
        }

        return null;
    }

    private static function routeIfFeature(Tenant $tenant, string $route): ?string
    {
        $path = explode('?', $route)[0];
        foreach (self::FEATURE_BY_ROUTE as $prefix => $feature) {
            if ($path === $prefix || str_starts_with($path, $prefix.'/')) {
                if (! $tenant->feature($feature)) {
                    return null;
                }

                break;
            }
        }

        return $path;
    }
}
