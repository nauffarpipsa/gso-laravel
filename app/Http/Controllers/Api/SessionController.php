<?php

namespace App\Http\Controllers\Api;

use App\Auth\CanonicalSessionStore;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;

final class SessionController extends Controller
{
    public function __construct(
        private readonly CanonicalSessionStore $store,
    ) {}

    public function ping(): JsonResponse
    {
        $last = $this->store->lastActivity();
        $idle = (int) config('gso.idle_seconds', 1200);
        $elapsed = $last === null ? 0 : max(0, now()->getTimestamp() - $last);

        return response()->json([
            'data' => [
                'valid' => true,
                'time_remaining' => max(0, $idle - $elapsed),
                'time_elapsed' => $elapsed,
            ],
        ]);
    }
}
