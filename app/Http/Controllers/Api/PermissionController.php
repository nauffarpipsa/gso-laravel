<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Integrations\RolePermissionClient;
use App\Http\Requests\StorePermissionRequest;
use App\Http\Requests\UpdatePermissionRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

final class PermissionController extends Controller
{
    public function __construct(
        private readonly RolePermissionClient $client,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $idApplication = $request->query('idApplication');
        if ($idApplication === null || $idApplication === '' || ! is_numeric($idApplication)) {
            return response()->json(['message' => 'idApplication es requerido'], 422);
        }

        try {
            $data = $this->client->listPermissions((int) $idApplication);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function types(): JsonResponse
    {
        try {
            $data = $this->client->listTypePermissions();
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function store(StorePermissionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $payload = [
            'permissionId' => 0,
            'path' => $validated['path'],
            'description' => $validated['description'],
            'icon' => $validated['icon'] ?? 'X',
            'fatherId' => (int) ($validated['fatherId'] ?? 0),
            'typeId' => (int) $validated['typeId'],
            'active' => (bool) $validated['active'],
            'position' => (int) ($validated['position'] ?? 0),
            'contryCode' => (string) ($validated['contryCode'] ?? ''),
        ];

        try {
            $data = $this->client->createPermission($payload);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data], 201);
    }

    public function update(UpdatePermissionRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $payload = [
            'permissionId' => (int) $validated['permissionId'],
            'path' => $validated['path'],
            'description' => $validated['description'],
            'icon' => $validated['icon'] ?? 'X',
            'fatherId' => (int) ($validated['fatherId'] ?? 0),
            'typeId' => (int) $validated['typeId'],
            'active' => (bool) $validated['active'],
            'position' => (int) ($validated['position'] ?? 0),
            'contryCode' => (string) ($validated['contryCode'] ?? ''),
        ];

        try {
            $data = $this->client->updatePermission($payload);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    private function upstreamError(RuntimeException $e): JsonResponse
    {
        $status = $e->getCode();
        if (! is_int($status) || $status < 400 || $status > 599) {
            $status = str_contains($e->getMessage(), 'contactar') ? 503 : 502;
        }

        return response()->json(['message' => $e->getMessage()], $status);
    }
}
