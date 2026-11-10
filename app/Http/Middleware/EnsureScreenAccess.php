<?php

namespace App\Http\Middleware;

use App\Auth\CanonicalSessionStore;
use App\Auth\ScreenGate;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Uso: `gso.screen:/roles`. Exige que el rol del usuario tenga la pantalla asignada.
 */
final class EnsureScreenAccess
{
    public function __construct(
        private readonly CanonicalSessionStore $store,
    ) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next, string $screen): Response
    {
        $session = $this->store->get();
        $allowed = false;
        if ($session !== null) {
            foreach (explode(',', $screen) as $candidate) {
                if (ScreenGate::allows($session, trim($candidate))) {
                    $allowed = true;
                    break;
                }
            }
        }

        if (! $allowed) {
            return response()->json(['message' => 'No tiene permiso para esta vista'], 403);
        }

        return $next($request);
    }
}
