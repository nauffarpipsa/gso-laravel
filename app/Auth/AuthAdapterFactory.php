<?php

namespace App\Auth;

use App\Auth\Adapters\PipsaAuthAdapter;
use App\Auth\Contracts\AuthResponseAdapter;
use App\Tenancy\Tenant;
use InvalidArgumentException;

final class AuthAdapterFactory
{
    public static function forTenant(Tenant $tenant): AuthResponseAdapter
    {
        return match ($tenant->authContract()) {
            'pipsa' => new PipsaAuthAdapter,
            default => throw new InvalidArgumentException('Contrato Auth no soportado: '.$tenant->authContract()),
        };
    }
}
