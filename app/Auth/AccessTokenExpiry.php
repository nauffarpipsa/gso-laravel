<?php

namespace App\Auth;

/** Vencimiento del access token. Auth lo emite a 20 minutos. */
final class AccessTokenExpiry
{
    public const LIFETIME_SECONDS = 1200;

    public static function fromJwt(string $jwt): int
    {
        $parts = explode('.', $jwt);
        if (count($parts) < 2) {
            return time() + self::LIFETIME_SECONDS;
        }

        $payload = $parts[1];
        $payload .= str_repeat('=', (4 - strlen($payload) % 4) % 4);
        $data = json_decode(base64_decode(strtr($payload, '-_', '+/')), true);
        if (is_array($data) && is_numeric($data['exp'] ?? null)) {
            return (int) $data['exp'];
        }

        return time() + self::LIFETIME_SECONDS;
    }
}
