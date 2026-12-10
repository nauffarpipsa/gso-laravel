<?php

namespace App\Http\Integrations;

use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Proxy IAM Auth API: /api/{groupCode}/Role|Permission|Country|Brach|…
 * groupCode = tenant api_code (PI|DW).
 */
final class RolePermissionClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function listRoles(): array
    {
        return $this->listOrEmpty($this->get('/Role'));
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listApplications(): array
    {
        return $this->listOrEmpty($this->get('/Role/Aplication'));
    }

    /**
     * @return array<string, mixed>
     */
    public function getRole(int $roleId, ?string $countryCode = null): array
    {
        $path = '/Role/'.$roleId;
        if ($countryCode !== null && trim($countryCode) !== '') {
            $path .= '/'.rawurlencode(trim($countryCode));
        }

        $data = $this->get($path);
        if (is_array($data) && array_is_list($data) && count($data) === 1 && is_array($data[0])) {
            return $data[0];
        }

        return is_array($data) ? $data : [];
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function createRole(array $payload, int $idApplication): mixed
    {
        unset($payload['idApplication'], $payload['IdApplication']);

        return $this->send('POST', '/Role', ['idApplication' => $idApplication], $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function updateRole(array $payload, int $idApplication): mixed
    {
        unset($payload['idApplication'], $payload['IdApplication']);

        return $this->send('PUT', '/Role', ['idApplication' => $idApplication], $payload);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listPermissions(int $idApplication): array
    {
        return $this->listOrEmpty($this->get('/Permission', ['idApplication' => $idApplication]));
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function createPermission(array $payload): mixed
    {
        return $this->send('POST', '/Permission', null, $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function updatePermission(array $payload): mixed
    {
        return $this->send('PUT', '/Permission', null, $payload);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listTypePermissions(): array
    {
        return $this->listOrEmpty($this->get('/Permission/GetTypePermission'));
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listCountries(): array
    {
        return $this->listOrEmpty($this->get('/Country/Get'));
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listBranches(): array
    {
        return $this->listOrEmpty($this->get('/Brach/Get'));
    }

    /**
     * @param  array<string, mixed>|null  $query
     */
    private function get(string $path, ?array $query = null): mixed
    {
        return $this->send('GET', $path, $query, null);
    }

    /**
     * Base IAM: /api/{groupCode} — groupCode = tenant api_code (PI|DW).
     */
    private function iamBase(): string
    {
        $groupCode = strtoupper($this->tenant->apiCode());
        if ($groupCode === '') {
            throw new RuntimeException('groupCode IAM (api_code) no configurado para esta compañía');
        }

        $auth = rtrim($this->tenant->api('auth'), '/');
        if ($auth !== '' && str_ends_with(strtoupper($auth), '/'.$groupCode)) {
            return $auth;
        }

        $apiRoot = rtrim($this->tenant->api('api'), '/');
        if ($apiRoot !== '') {
            return $apiRoot.'/'.$groupCode;
        }

        if ($auth !== '') {
            return $auth.'/'.$groupCode;
        }

        throw new RuntimeException('API auth/IAM no configurada para esta compañía');
    }

    /**
     * @param  array<string, mixed>|null  $query
     * @param  array<string, mixed>|null  $body
     */
    private function send(string $method, string $path, ?array $query, ?array $body): mixed
    {
        $url = $this->iamBase().$path;
        if ($query !== null && $query !== []) {
            $url .= (str_contains($url, '?') ? '&' : '?').http_build_query($query);
        }

        try {
            $pending = Http::acceptJson()
                ->asJson()
                ->timeout(60)
                ->connectTimeout(15)
                ->retry(3, 300, static fn ($exception): bool => $exception instanceof ConnectionException, throw: false);

            $response = match (strtoupper($method)) {
                'GET' => $pending->get($url),
                'POST' => $pending->post($url, $body ?? []),
                'PUT' => $pending->put($url, $body ?? []),
                default => throw new RuntimeException("Método HTTP no soportado: {$method}"),
            };
        } catch (ConnectionException $e) {
            throw new RuntimeException('No fue posible contactar el servicio de roles/permisos', 0, $e);
        }

        $json = $response->json();
        if (! is_array($json)) {
            throw new RuntimeException('Respuesta inválida del servicio de roles/permisos', 502);
        }

        if (! $response->successful()) {
            $message = (string) ($json['message'] ?? $json['messageResult'] ?? 'Error en Auth API');
            throw new RuntimeException($message, $response->status());
        }

        if (($json['statusResult'] ?? null) !== true) {
            $message = (string) ($json['message'] ?? $json['messageResult'] ?? 'Validación fallida en Auth API');
            throw new RuntimeException($message, 400);
        }

        return $json['dataResult'] ?? null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function listOrEmpty(mixed $data): array
    {
        if (! is_array($data)) {
            return [];
        }

        return array_values(array_filter($data, 'is_array'));
    }
}
