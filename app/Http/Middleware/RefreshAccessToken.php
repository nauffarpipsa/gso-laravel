<?php

namespace App\Http\Middleware;

use App\Auth\AccessTokenRefresher;
use App\Auth\Exceptions\AuthSessionExpiredException;
use App\Auth\Exceptions\AuthUnavailableException;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

final class RefreshAccessToken
{
    public function __construct(
        private readonly AccessTokenRefresher $tokens,
    ) {}

    /**
     * @param  Closure(Request): Response  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        try {
            $this->tokens->ensureFresh();
        } catch (AuthSessionExpiredException $e) {
            return response()->json([
                'message' => $e->getMessage(),
                'expired' => true,
            ], 401);
        } catch (AuthUnavailableException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 503);
        }

        return $next($request);
    }
}
