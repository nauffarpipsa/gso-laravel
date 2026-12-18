<?php

namespace App\Http\Controllers\Api;

use App\Auth\CanonicalSessionStore;
use App\Http\Controllers\Controller;
use App\Http\Integrations\RolePermissionClient;
use App\Http\Integrations\UserClient;
use App\Http\Requests\StoreUserRequest;
use App\Http\Requests\UpdateUserRequest;
use App\Http\Requests\UpdateUserStatusRequest;
use Illuminate\Http\JsonResponse;
use RuntimeException;

final class UsuariosController extends Controller
{
    public function __construct(
        private readonly UserClient $users,
        private readonly RolePermissionClient $catalog,
        private readonly CanonicalSessionStore $store,
    ) {}

    public function index(): JsonResponse
    {
        try {
            $data = $this->users->list();
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function show(int $user): JsonResponse
    {
        try {
            $data = $this->users->get($user);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function store(StoreUserRequest $request): JsonResponse
    {
        $validated = $request->validated();
        $actorId = $this->actorId();
        $payload = [
            'userId' => 0,
            'roleId' => (int) $validated['roleId'],
            'roleName' => (string) ($validated['roleName'] ?? ''),
            'firstName' => (string) $validated['firstName'],
            'lastName' => (string) $validated['lastName'],
            'phone' => (string) ($validated['phone'] ?? ''),
            'email' => (string) $validated['email'],
            'buyerCode' => (string) ($validated['buyerCode'] ?? ''),
            'supplierCode' => (string) ($validated['supplierCode'] ?? ''),
            'status' => (bool) $validated['status'],
            'updatedBy' => $actorId,
            'updatedAt' => now()->toIso8601String(),
        ];

        try {
            $created = $this->users->create($payload);
            $userId = (int) ($created['userId'] ?? 0);
            if ($userId > 0) {
                $this->syncSucursales($userId, $validated['companyIds'], $actorId);
                $this->savePermissionsIfAny(
                    $userId,
                    (int) $validated['idApplication'],
                    $validated['permissions'] ?? [],
                );
            }
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $created], 201);
    }

    public function update(UpdateUserRequest $request, int $user): JsonResponse
    {
        $validated = $request->validated();
        $actorId = $this->actorId();
        $idApplication = (int) $validated['idApplication'];
        $payload = [
            'userId' => $user,
            'roleId' => (int) $validated['roleId'],
            'roleName' => (string) ($validated['roleName'] ?? ''),
            'firstName' => (string) $validated['firstName'],
            'lastName' => (string) $validated['lastName'],
            'phone' => (string) ($validated['phone'] ?? ''),
            'email' => (string) $validated['email'],
            'buyerCode' => (string) ($validated['buyerCode'] ?? ''),
            'supplierCode' => (string) ($validated['supplierCode'] ?? ''),
            'status' => (bool) $validated['status'],
            'updatedBy' => $actorId,
            'updatedAt' => now()->toIso8601String(),
        ];

        try {
            $updated = $this->users->update($payload, $idApplication);
            $this->syncSucursales($user, $validated['companyIds'], $actorId);
            $this->savePermissionsIfAny($user, $idApplication, $validated['permissions'] ?? []);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $updated]);
    }

    public function updateStatus(UpdateUserStatusRequest $request, int $user): JsonResponse
    {
        $validated = $request->validated();
        $payload = [
            'userId' => $user,
            'roleId' => (int) $validated['roleId'],
            'roleName' => (string) ($validated['roleName'] ?? ''),
            'firstName' => (string) $validated['firstName'],
            'lastName' => (string) $validated['lastName'],
            'phone' => (string) ($validated['phone'] ?? ''),
            'email' => (string) ($validated['email'] ?? ''),
            'buyerCode' => (string) ($validated['buyerCode'] ?? ''),
            'supplierCode' => (string) ($validated['supplierCode'] ?? ''),
            'status' => (bool) $validated['status'],
            'updatedBy' => $this->actorId(),
            'updatedAt' => now()->toIso8601String(),
        ];

        try {
            $data = $this->users->update($payload, (int) $validated['idApplication']);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function sucursales(int $user): JsonResponse
    {
        try {
            $all = $this->users->listUserCompanies();
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        $rows = array_values(array_filter(
            $all,
            static fn (array $row): bool => (int) ($row['userId'] ?? 0) === $user && ($row['status'] ?? true) !== false
        ));

        return response()->json(['data' => $rows]);
    }

    public function permissions(int $user): JsonResponse
    {
        try {
            $data = $this->users->listPermissions($user);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function sedes(): JsonResponse
    {
        try {
            $data = $this->catalog->listBranches();
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    /**
     * @param  list<int|string>  $companyIds
     */
    private function syncSucursales(int $userId, array $companyIds, int $actorId): void
    {
        foreach ($this->users->listUserCompanies() as $row) {
            if ((int) ($row['userId'] ?? 0) !== $userId) {
                continue;
            }

            $linkId = (int) ($row['userCompanyId'] ?? 0);
            if ($linkId <= 0) {
                continue;
            }

            try {
                $this->users->deleteUserCompany($linkId);
            } catch (RuntimeException $e) {
                if ($e->getCode() !== 404) {
                    throw $e;
                }
            }
        }

        foreach ($companyIds as $companyId) {
            $this->users->createUserCompany([
                'userId' => $userId,
                'companyId' => (int) $companyId,
                'userRefId' => $userId,
                'status' => true,
                'createdBy' => $actorId,
                'createdAt' => now()->toIso8601String(),
                'updatedBy' => 0,
                'updatedAt' => null,
            ]);
        }
    }

    /**
     * @param  list<array<string, mixed>>  $permissions
     */
    private function savePermissionsIfAny(int $userId, int $idApplication, array $permissions): void
    {
        if ($permissions === []) {
            return;
        }

        $records = [];
        foreach ($permissions as $row) {
            $records[] = [
                'userPermissionId' => 0,
                'userId' => $userId,
                'permissionId' => (int) $row['permissionId'],
                'active' => (bool) ($row['active'] ?? true),
                'contryCode' => (string) $row['contryCode'],
            ];
        }

        $this->users->savePermissions($records, $idApplication);
    }

    private function actorId(): int
    {
        $session = $this->store->get();
        if ($session === null) {
            return 0;
        }

        $code = $session->employeeCode;
        if (is_numeric($code)) {
            return (int) $code;
        }

        return 0;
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
