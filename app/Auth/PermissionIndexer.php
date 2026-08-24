<?php

namespace App\Auth;

final class PermissionIndexer
{
    /**
     * @param  list<array<string, mixed>>  $permissions
     * @return array{byId: array<string, array<string, mixed>>, buttonsByFather: array<string, list<array<string, mixed>>>, pathActive: array<string, bool>}
     */
    public static function index(array $permissions): array
    {
        $byId = [];
        $buttonsByFather = [];
        $pathActive = [];

        foreach ($permissions as $p) {
            if (! is_array($p)) {
                continue;
            }
            $pid = $p['permissionId'] ?? null;
            if ($pid !== null && $pid !== '') {
                $byId[(string) (int) $pid] = $p;
            }
        }

        foreach ($permissions as $p) {
            if (! is_array($p)) {
                continue;
            }
            $typeId = isset($p['typeId']) ? (int) $p['typeId'] : 1;
            if ($typeId === 2) {
                $fid = $p['fatherId'] ?? null;
                if ($fid !== null && $fid !== '') {
                    $fk = (string) (int) $fid;
                    $buttonsByFather[$fk] ??= [];
                    $buttonsByFather[$fk][] = $p;
                }
            }

            $path = isset($p['path']) ? trim((string) $p['path']) : '';
            if ($path !== '' && $path !== '/') {
                $pk = mb_strtolower($path, 'UTF-8');
                $active = ! empty($p['active']);
                $pathActive[$pk] = ($pathActive[$pk] ?? false) || $active;
            }
        }

        return [
            'byId' => $byId,
            'buttonsByFather' => $buttonsByFather,
            'pathActive' => $pathActive,
        ];
    }
}
