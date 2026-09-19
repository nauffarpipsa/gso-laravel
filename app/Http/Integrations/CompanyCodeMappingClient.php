<?php

namespace App\Http\Integrations;

use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Proxy Intercompany API: CompanyCodeMapping.
 *
 * URL canónica (swagger):
 *   {GSO_API}/intercompany/CompanyCodeMapping/{Get|CreateBulk|UpdateBulk|DeleteBulk}
 *   ej. http://192.168.10.81:8023/api/intercompany/CompanyCodeMapping/Get
 *
 * `tenant->api('intercompany')` debe ser el host con `/api` (sin `/intercompany`).
 */
final class CompanyCodeMappingClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @param  array<string, string|int|null>  $filters
     * @return list<array<string, mixed>>
     */
    public function list(array $filters = []): array
    {
        $query = [];
        foreach (['newCompanyId', 'oldCompanyId', 'newCode', 'oldCode'] as $key) {
            $value = $filters[$key] ?? null;
            if ($value !== null && $value !== '') {
                $query[$key] = $value;
            }
        }

        return $this->listOrEmpty($this->send('GET', '/Get', $query, null));
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @return list<array<string, mixed>>
     */
    public function createBulk(array $records): array
    {
        return $this->listOrEmpty($this->send('POST', '/CreateBulk', null, $records));
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @return list<array<string, mixed>>
     */
    public function updateBulk(array $records): array
    {
        return $this->listOrEmpty($this->send('PUT', '/UpdateBulk', null, $records));
    }

    /**
     * @param  list<int>  $ids
     */
    public function deleteBulk(array $ids): mixed
    {
        return $this->send('DELETE', '/DeleteBulk', null, array_values($ids));
    }

    private function resourceBase(): string
    {
        $api = rtrim($this->tenant->api('intercompany'), '/');
        if ($api === '') {
            throw new RuntimeException('API intercompany no configurada para esta compañía');
        }

        // Si .env ya trae .../api/intercompany, no duplicar el segmento.
        if (str_ends_with(strtolower($api), '/intercompany')) {
            return $api.'/CompanyCodeMapping';
        }

        return $api.'/intercompany/CompanyCodeMapping';
    }

    /**
     * @param  array<string, mixed>|null  $query
     * @param  mixed  $body
     */
    private function send(string $method, string $path, ?array $query, mixed $body): mixed
    {
        $url = $this->resourceBase().$path;
        if ($query !== null && $query !== []) {
            $url .= (str_contains($url, '?') ? '&' : '?').http_build_query($query);
        }

        try {
            $pending = Http::withHeaders([
                'Accept' => 'application/json, text/plain, */*',
            ])
                ->timeout(60)
                ->connectTimeout(10);

            $verb = strtoupper($method);
            $response = match ($verb) {
                'GET' => $pending->get($url),
                'POST' => $pending->asJson()->post($url, $body ?? []),
                'PUT' => $pending->asJson()->put($url, $body ?? []),
                'DELETE' => $pending->withHeaders([
                    'Content-Type' => 'application/json',
                    'Accept' => 'application/json, text/plain, */*',
                ])->withBody(json_encode($body ?? [], JSON_UNESCAPED_UNICODE), 'application/json')->delete($url),
                default => throw new RuntimeException("Método HTTP no soportado: {$method}"),
            };
        } catch (ConnectionException $e) {
            Log::warning('CompanyCodeMapping connection failed', ['url' => $url, 'error' => $e->getMessage()]);
            throw new RuntimeException('No fue posible contactar el servicio de homologación intercompany. Intente de nuevo más tarde.', 0, $e);
        }

        $json = $response->json();
        if (! is_array($json)) {
            Log::warning('CompanyCodeMapping non-JSON response', [
                'url' => $url,
                'status' => $response->status(),
                'body' => mb_substr($response->body(), 0, 500),
            ]);
            throw new RuntimeException(
                'Respuesta inválida del servicio de homologación intercompany. Intente de nuevo más tarde.',
                502
            );
        }

        if (! $response->successful()) {
            $message = (string) ($json['messageResult'] ?? $json['message'] ?? 'Error en API Intercompany');
            Log::warning('CompanyCodeMapping upstream error', [
                'url' => $url,
                'status' => $response->status(),
                'message' => $message,
            ]);

            if ($response->status() === 404 && str_contains($url, 'UpdateBulk')) {
                throw new RuntimeException(
                    'No se encontró ningún registro con los MappingId enviados. Para altas nuevas deje vacía la columna «ID Registro» (solo llénela al actualizar existentes).',
                    404
                );
            }

            throw new RuntimeException($message, $response->status());
        }

        if (($json['statusResult'] ?? null) !== true) {
            $message = (string) ($json['messageResult'] ?? $json['message'] ?? 'Validación fallida en API Intercompany');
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
