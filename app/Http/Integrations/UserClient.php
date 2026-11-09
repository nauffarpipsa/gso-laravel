<?php

namespace App\Http\Integrations;

use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Proxy IAM Auth API: User, UsersByCompany, UserPermission.
 * Base: /api/{groupCode} (PI|PIMFG|DW).
 */
final class UserClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function list(): array
    {
        return $this->listOrEmpty($this->send('GET', '/User/Get', null, null));
    }

    /**
     * @return array<string, mixed>
     */
    public function get(int $userId): array
    {
        $data = $this->send('GET', '/User/Get/'.$userId, null, null);
        if (is_array($data) && array_is_list($data) && count($data) === 1 && is_array($data[0])) {
            return $data[0];
        }

        return is_array($data) ? $data : [];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function create(array $payload): array
    {
        $data = $this->send('POST', '/User/Add', null, $payload);

        return is_array($data) ? $data : [];
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function update(array $payload, int $idApplication): array
    {
        unset($payload['idApplication'], $payload['IdApplication']);
        $data = $this->send('PUT', '/User/Update', ['idApplication' => $idApplication], $payload);

        return is_array($data) ? $data : [];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listUserCompanies(): array
    {
        return $this->listOrEmpty($this->send('GET', '/UsersByCompany/Get', null, null));
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function createUserCompany(array $payload): mixed
    {
        return $this->send('POST', '/UsersByCompany/Create', null, $payload);
    }

    public function deleteUserCompanies(int $userId): mixed
    {
        return $this->send('DELETE', '/UsersByCompany/Delete/'.$userId, null, null);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function listPermissions(int $userId): array
    {
        return $this->listOrEmpty($this->send('GET', '/UserPermission/'.$userId, null, null));
    }

    /**
     * @param  list<array<string, mixed>>  $records
     */
    public function savePermissions(array $records, int $idApplication): mixed
    {
        return $this->send('PUT', '/UserPermission', ['idApplication' => $idApplication], $records);
    }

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
     * @param  mixed  $body
     */
    private function send(string $method, string $path, ?array $query, mixed $body): mixed
    {
        $url = $this->iamBase().$path;
        if ($query !== null && $query !== []) {
            $url .= (str_contains($url, '?') ? '&' : '?').http_build_query($query);
        }

        try {
            $pending = Http::withHeaders([
                'Accept' => 'application/json, text/plain, */*',
            ])
                ->timeout(60)
                ->connectTimeout(15)
                ->retry(3, 300, static fn ($exception): bool => $exception instanceof ConnectionException);

            $verb = strtoupper($method);
            $response = match ($verb) {
                'GET' => $pending->get($url),
                'POST' => $pending->asJson()->post($url, $body ?? []),
                'PUT' => $pending->asJson()->put($url, $body ?? []),
                'DELETE' => $pending->delete($url),
                default => throw new RuntimeException("Método HTTP no soportado: {$method}"),
            };
        } catch (ConnectionException $e) {
            Log::warning('UserClient connection failed', ['url' => $url, 'error' => $e->getMessage()]);
            throw new RuntimeException('No fue posible contactar el servicio de usuarios. Intente de nuevo más tarde.', 0, $e);
        }

        $json = $response->json();
        if (! is_array($json)) {
            Log::warning('UserClient non-JSON response', [
                'url' => $url,
                'status' => $response->status(),
                'body' => mb_substr($response->body(), 0, 500),
            ]);
            throw new RuntimeException('Respuesta inválida del servicio de usuarios. Intente de nuevo más tarde.', 502);
        }

        if (! $response->successful()) {
            $message = (string) ($json['messageResult'] ?? $json['message'] ?? 'Error en Auth API');
            Log::warning('UserClient upstream error', [
                'url' => $url,
                'status' => $response->status(),
                'message' => $message,
            ]);
            throw new RuntimeException($message, $response->status());
        }

        if (($json['statusResult'] ?? null) !== true) {
            $message = (string) ($json['messageResult'] ?? $json['message'] ?? 'Validación fallida en Auth API');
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
