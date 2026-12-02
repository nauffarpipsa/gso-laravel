<?php

namespace App\Http\Controllers\Api;

use App\Actions\LoginAction;
use App\Actions\LogoutAction;
use App\Auth\AccessTokenRefresher;
use App\Auth\CanonicalSessionStore;
use App\Auth\Exceptions\AuthSessionExpiredException;
use App\Auth\Exceptions\AuthUnavailableException;
use App\Auth\Exceptions\InvalidCredentialsException;
use App\Auth\MenuSpaMapper;
use App\Http\Controllers\Controller;
use App\Http\Integrations\AuthApiClient;
use App\Http\Middleware\EnsureSessionNotIdle;
use App\Http\Requests\StoreLoginRequest;
use App\Tenancy\CompanyDirectory;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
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
        private readonly LogoutAction $logoutAction,
        private readonly AccessTokenRefresher $tokens,
        private readonly EnsureSessionNotIdle $idle,
    ) {}

    public function bootstrap(): JsonResponse
    {
        return response()->json([
            'data' => array_merge($this->tenantPayload($this->tenant), [
                'companies' => $this->companies->toClientList(),
            ]),
        ]);
    }

    public function companies(): JsonResponse
    {
        try {
            $payload = $this->authApi->loginCompanies($this->tenant);
        } catch (ConnectionException|RuntimeException $e) {
            Log::warning('Catálogo de compañías no disponible', ['error' => $e->getMessage()]);

            return response()->json([
                'statusResult' => false,
                'data' => [],
                'messageResult' => 'No fue posible contactar el catálogo de compañías',
            ], 503);
        }

        if (($payload['statusResult'] ?? false) !== true) {
            return response()->json([
                'statusResult' => false,
                'data' => [],
                'messageResult' => $payload['messageResult'] !== '' ? $payload['messageResult'] : 'No se obtuvo el catálogo de compañías',
            ], 502);
        }

        /** @var list<array<string, mixed>> $rows */
        $rows = $payload['dataResult'];

        return response()->json([
            'statusResult' => true,
            'data' => $this->companies->fromGetCompanies($rows),
        ]);
    }

    public function countries(Request $request): JsonResponse
    {
        $selector = $request->query('companyGroup') ?? $request->query('companyId');
        try {
            $tenant = $this->companies->resolve(
                $selector !== null ? (string) $selector : null,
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
            Log::warning('Catálogo de países no disponible', ['error' => $e->getMessage()]);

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

        $creds = $request->credentials();
        $selector = $creds['companyId'] !== '' ? $creds['companyId'] : $creds['company'];
        try {
            $tenant = $this->companies->resolve($selector !== '' ? $selector : null, $this->tenant);
        } catch (InvalidArgumentException) {
            $tenant = $this->tenant;
        }

        return response()->json([
            'data' => [
                'session' => $session->toClientArray(),
                'tenant' => $this->tenantPayload($tenant),
            ],
        ]);
    }

    public function me(Request $request): JsonResponse
    {
        if ($this->store->get() === null) {
            return response()->json([
                'data' => ['session' => null],
            ]);
        }

        $idle = $this->idle->handle($request, fn () => response()->noContent());
        if ($idle->getStatusCode() === 401) {
            $body = json_decode((string) $idle->getContent(), true);

            return response()->json([
                'data' => ['session' => null],
                'expired' => true,
                'message' => is_array($body) ? (string) ($body['message'] ?? '') : '',
            ]);
        }

        try {
            $this->tokens->ensureFresh();
        } catch (AuthSessionExpiredException $e) {
            return response()->json([
                'data' => ['session' => null],
                'expired' => true,
                'message' => $e->getMessage(),
            ]);
        } catch (AuthUnavailableException $e) {
            return response()->json([
                'message' => $e->getMessage(),
            ], 503);
        }

        $session = $this->store->get();
        if ($session === null) {
            return response()->json([
                'data' => ['session' => null],
            ]);
        }

        $menu = MenuSpaMapper::map($session->menu, $this->tenant);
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
        $this->logoutAction->execute();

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
            'features' => $tenant->features(),
        ];
    }
}
