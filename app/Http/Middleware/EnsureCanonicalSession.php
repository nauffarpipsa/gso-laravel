<?php

namespace App\Http\Middleware;

use App\Auth\CanonicalSessionStore;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class EnsureCanonicalSession
{
    public function __construct(
        private readonly CanonicalSessionStore $store,
    ) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        if ($this->store->get() === null) {
            return response()->json([
                'message' => 'No hay sesión activa',
                'expired' => true,
            ], 401);
        }

        return $next($request);
    }
}
