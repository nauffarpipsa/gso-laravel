<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Integrations\RolePermissionClient;
use App\Http\Requests\StoreRoleRequest;
use App\Http\Requests\UpdateRoleRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

final class RoleController extends Controller
{
    public function __construct(
        private readonly RolePermissionClient $client,
    ) {}

    public function index(): JsonResponse
    {
        try {
            $data = $this->client->listRoles();
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function applications(): JsonResponse
    {
        try {
            $data = $this->client->listApplications();
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function countries(): JsonResponse
    {
        try {
            $data = $this->client->listCountries();
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function show(Request $request, int $role): JsonResponse
    {
        $countryCode = $request->query('countryCode');
        $country = is_string($countryCode) ? $countryCode : null;

        try {
            $data = $this->client->getRole($role, $country);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function store(StoreRoleRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $idApplication = (int) $validated['idApplication'];
        $payload = [
            'roleId' => 0,
            'description' => $validated['description'],
            'active' => (bool) $validated['active'],
            'detail' => $validated['detail'],
            'companyGroup' => (string) ($validated['companyGroup'] ?? ''),
        ];

        try {
            $data = $this->client->createRole($payload, $idApplication);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data], 201);
    }

    public function update(UpdateRoleRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $idApplication = (int) $validated['idApplication'];
        $payload = [
            'roleId' => (int) $validated['roleId'],
            'description' => $validated['description'],
            'active' => (bool) $validated['active'],
            'detail' => $validated['detail'],
            'companyGroup' => (string) ($validated['companyGroup'] ?? ''),
        ];

        try {
            $data = $this->client->updateRole($payload, $idApplication);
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
