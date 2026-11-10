<?php

namespace App\Http\Middleware;

use App\Tenancy\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Uso: `gso.feature:solicitud`. Módulo apagado en el tenant = 404.
 */
final class EnsureTenantFeature
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string $feature): Response
    {
        if (! $this->tenant->feature($feature)) {
            abort(404);
        }

        return $next($request);
    }
}
