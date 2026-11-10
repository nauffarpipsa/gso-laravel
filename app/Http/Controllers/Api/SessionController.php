<?php

namespace App\Http\Controllers\Api;

use App\Auth\CanonicalSessionStore;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdateSessionTimeoutRequest;
use Illuminate\Http\JsonResponse;

final class SessionController extends Controller
{
    public function __construct(
        private readonly CanonicalSessionStore $store,
    ) {}

    public function ping(): JsonResponse
    {
        $last = $this->store->lastActivity();
        $idle = $this->store->idleSeconds();
        $elapsed = $last === null ? 0 : max(0, now()->getTimestamp() - $last);

        return response()->json([
            'data' => [
                'valid' => true,
                'time_remaining' => max(0, $idle - $elapsed),
                'time_elapsed' => $elapsed,
                'idle_seconds' => $idle,
            ],
        ]);
    }

    public function updateTimeout(UpdateSessionTimeoutRequest $request): JsonResponse
    {
        $seconds = $request->timeoutSeconds();
        $this->store->putIdleSeconds($seconds);

        return response()
            ->json([
                'data' => [
                    'idle_seconds' => $seconds,
                ],
            ])
            ->cookie($this->store->idleCookie($seconds));
    }
}
