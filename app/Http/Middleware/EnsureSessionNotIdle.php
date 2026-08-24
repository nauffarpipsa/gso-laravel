<?php

namespace App\Http\Middleware;

use App\Auth\CanonicalSessionStore;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class EnsureSessionNotIdle
{
    public function __construct(
        private readonly CanonicalSessionStore $store,
    ) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $last = $this->store->lastActivity();
        $idle = (int) config('gso.idle_seconds', 1200);

        if ($last !== null && (now()->getTimestamp() - $last) > $idle) {
            $this->store->forget();

            return response()->json([
                'message' => 'Sesión expirada por inactividad',
                'expired' => true,
            ], 401);
        }

        $response = $next($request);
        $this->store->touch();

        return $response;
    }
}
