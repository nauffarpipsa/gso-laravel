<?php

namespace App\Auth;

/**
 * Paridad con GSO/Login/Login.php: Dashboard primero, Opciones al final, resto A–Z.
 */
final class MenuSorter
{
    /**
     * @param  list<array<string, mixed>>  $menu
     * @return list<array<string, mixed>>
     */
    public static function sort(array $menu): array
    {
        $roots = [];
        foreach ($menu as $node) {
            if (! is_array($node)) {
                continue;
            }
            $roots[] = self::sortNode($node);
        }

        $dashboard = [];
        $opciones = [];
        $rest = [];
        foreach ($roots as $n) {
            $lab = trim((string) ($n['label'] ?? ''));
            if (strcasecmp($lab, 'Dashboard') === 0) {
                $dashboard[] = $n;
            } elseif (strcasecmp($lab, 'Opciones') === 0) {
                $opciones[] = $n;
            } else {
                $rest[] = $n;
            }
        }

        $byLabel = fn (array $a, array $b): int => self::labelCmp($a['label'] ?? '', $b['label'] ?? '');
        usort($dashboard, $byLabel);
        usort($rest, $byLabel);
        usort($opciones, $byLabel);

        return array_values(array_merge($dashboard, $rest, $opciones));
    }

    /**
     * @param  array<string, mixed>  $node
     * @return array<string, mixed>
     */
    private static function sortNode(array $node): array
    {
        $items = $node['items'] ?? null;
        if (! is_array($items) || $items === []) {
            $node['items'] = [];

            return $node;
        }

        $sortedChildren = [];
        foreach ($items as $child) {
            if (! is_array($child)) {
                continue;
            }
            $sortedChildren[] = self::sortNode($child);
        }

        usort($sortedChildren, fn (array $a, array $b): int => self::labelCmp($a['label'] ?? '', $b['label'] ?? ''));
        $node['items'] = $sortedChildren;

        return $node;
    }

    private static function labelCmp(mixed $a, mixed $b): int
    {
        $left = mb_strtolower(trim((string) $a), 'UTF-8');
        $right = mb_strtolower(trim((string) $b), 'UTF-8');

        return strcmp($left, $right);
    }
}
