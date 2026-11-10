<?php

namespace App\Http\Middleware;

use App\Auth\CanonicalSessionStore;
use App\Auth\PermissionGate;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Uso: `gso.permission:btn_a,btn_b`. Basta con uno de los paths activos.
 */
final class EnsurePermission
{
    public function __construct(
        private readonly CanonicalSessionStore $store,
    ) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string ...$paths): Response
    {
        $session = $this->store->get();

        if ($session === null || ! PermissionGate::allows($session, ...$paths)) {
            return response()->json(['message' => 'No tiene permiso para esta acción'], 403);
        }

        return $next($request);
    }
}
