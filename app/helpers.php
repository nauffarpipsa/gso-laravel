<?php

use App\Tenancy\Tenant;

if (! function_exists('tenant')) {
    /**
     * Tenant del deploy actual, o un valor de su config (dot notation).
     */
    function tenant(?string $key = null, mixed $default = null): mixed
    {
        $tenant = app(Tenant::class);

        if ($key === null) {
            return $tenant;
        }

        return $tenant->get($key, $default);
    }
}
