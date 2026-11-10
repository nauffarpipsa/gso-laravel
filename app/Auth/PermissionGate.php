<?php

namespace App\Auth;

/**
 * Permisos de botón/combobox (typeId 2) por path, como `hasPermissionPath()` del legado.
 */
final class PermissionGate
{
    public static function allows(CanonicalSession $session, string ...$paths): bool
    {
        foreach ($paths as $path) {
            $key = mb_strtolower(trim($path), 'UTF-8');
            if (($session->permissionPathActive[$key] ?? false) === true) {
                return true;
            }
        }

        return false;
    }
}
