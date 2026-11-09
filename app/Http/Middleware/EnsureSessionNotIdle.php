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
        $idle = $this->store->idleSeconds();

        if ($last !== null && (now()->getTimestamp() - $last) > $idle) {
            $this->store->forget();

            return response()->json([
                'message' => 'Sesión expirada por inactividad',
                'expired' => true,
            ], 401);
        }

        if ($this->shouldTouch($request)) {
            $this->store->touch();
        }

        return $next($request);
    }

    private function shouldTouch(Request $request): bool
    {
        if (! $request->is('api/session/ping')) {
            return true;
        }

        return $request->boolean('touch');
    }
}
