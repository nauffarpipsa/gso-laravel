<?php

namespace App\Http\Controllers\Api;

use App\Actions\LoginAction;
use App\Auth\CanonicalSessionStore;
use App\Auth\Exceptions\AuthUnavailableException;
use App\Auth\Exceptions\InvalidCredentialsException;
use App\Auth\MenuSpaLinker;
use App\Auth\MenuSpaMapper;
use App\Http\Controllers\Controller;
use App\Http\Integrations\AuthApiClient;
use App\Http\Requests\StoreLoginRequest;
use App\Tenancy\CompanyDirectory;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;
use RuntimeException;

final class AuthController extends Controller
{
    public function __construct(
        private readonly Tenant $tenant,
        private readonly CompanyDirectory $companies,
        private readonly CanonicalSessionStore $store,
        private readonly AuthApiClient $authApi,
        private readonly LoginAction $loginAction,
    ) {}

    public function bootstrap(): JsonResponse
    {
        return response()->json([
            'data' => array_merge($this->tenantPayload($this->tenant), [
                'companies' => $this->companies->toClientList(),
            ]),
        ]);
    }

    public function countries(Request $request): JsonResponse
    {
        try {
            $tenant = $this->companies->resolve(
                $request->query('companyId') !== null ? (string) $request->query('companyId') : null,
                $this->tenant,
            );
        } catch (InvalidArgumentException $e) {
            return response()->json([
                'statusResult' => false,
                'dataResult' => [],
                'messageResult' => $e->getMessage(),
            ], 422);
        }

        try {
            $payload = $this->authApi->countries($tenant);
        } catch (ConnectionException|RuntimeException $e) {
            return response()->json([
                'statusResult' => false,
                'dataResult' => [],
                'message' => 'No fue posible contactar el servicio de catálogo',
            ], 503);
        }

        return response()->json($payload);
    }

    public function login(StoreLoginRequest $request): JsonResponse
    {
        try {
            $session = $this->loginAction->execute($request->credentials());
        } catch (InvalidCredentialsException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 401);
        } catch (AuthUnavailableException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 503);
        } catch (RuntimeException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 500);
        }

        $companyId = $request->credentials()['companyId'] ?? '';
        $tenant = $this->companies->resolve($companyId !== '' ? $companyId : null, $this->tenant);

        return response()->json([
            'data' => [
                'session' => $session->toClientArray(),
                'tenant' => $this->tenantPayload($tenant),
            ],
        ]);
    }

    public function me(): JsonResponse
    {
        $session = $this->store->get();
        if ($session === null) {
            return response()->json([
                'message' => 'No hay sesión activa',
                'expired' => true,
            ], 401);
        }

        $menu = MenuSpaLinker::apply(MenuSpaMapper::map($session->menu), $this->tenant);
        $session = $session->withMenu($menu);

        return response()->json([
            'data' => [
                'session' => $session->toClientArray(),
                'tenant' => $this->tenantPayload($this->tenant),
            ],
        ]);
    }

    public function logout(): JsonResponse
    {
        $this->store->forget();

        return response()->json(['data' => true]);
    }

    /**
     * @return array<string, mixed>
     */
    private function tenantPayload(Tenant $tenant): array
    {
        return [
            'id' => $tenant->id,
            'name' => $tenant->name(),
            'authContract' => $tenant->authContract(),
            'apiCode' => $tenant->apiCode(),
            'branding' => $tenant->branding(),
            'legacyBasePath' => $tenant->legacyBasePath(),
            'features' => $tenant->features(),
        ];
    }
}
