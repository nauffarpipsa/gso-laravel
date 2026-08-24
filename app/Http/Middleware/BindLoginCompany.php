<?php

namespace App\Http\Middleware;

use App\Auth\AuthAdapterFactory;
use App\Auth\CanonicalSessionStore;
use App\Auth\Contracts\AuthResponseAdapter;
use App\Tenancy\Tenant;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Tras el login, el BFF usa la compañía elegida (Pipsa/Nauffar), no solo APP_TENANT.
 */
final class BindLoginCompany
{
    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $id = session()->get(CanonicalSessionStore::COMPANY_KEY);
        if (! is_string($id) || $id === '') {
            $tenant = Tenant::fromEnv();
        } else {
            try {
                $tenant = Tenant::fromId($id);
            } catch (\InvalidArgumentException) {
                $tenant = Tenant::fromEnv();
            }
        }

        app()->instance(Tenant::class, $tenant);
        app()->instance(AuthResponseAdapter::class, AuthAdapterFactory::forTenant($tenant));

        return $next($request);
    }
}
