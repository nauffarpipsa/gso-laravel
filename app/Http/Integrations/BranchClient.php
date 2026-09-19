<?php

namespace App\Http\Integrations;

use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Proxy catálogo de sucursales (Brach — typo histórico del API).
 * Base: /api/{groupCode} (PI|PIMFG|DW), igual que IAM User/Role.
 */
final class BranchClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function list(): array
    {
        return $this->listOrEmpty($this->send('GET', '/Brach/Get'));
    }

    private function resourceBase(): string
    {
        $groupCode = strtoupper($this->tenant->apiCode());
        if ($groupCode === '') {
            throw new RuntimeException('groupCode IAM (api_code) no configurado para esta compañía');
        }

        $api = rtrim($this->tenant->api('api'), '/');
        if ($api === '') {
            throw new RuntimeException('API no configurada para esta compañía');
        }

        if (str_ends_with(strtoupper($api), '/'.$groupCode)) {
            return $api;
        }

        return $api.'/'.$groupCode;
    }

    private function send(string $method, string $path): mixed
    {
        $url = $this->resourceBase().$path;

        try {
            $response = Http::withHeaders([
                'Accept' => 'application/json, text/plain, */*',
            ])
                ->timeout(60)
                ->connectTimeout(15)
                ->retry(3, 300, static fn ($exception): bool => $exception instanceof ConnectionException)
                ->get($url);
        } catch (ConnectionException $e) {
            Log::warning('BranchClient connection failed', ['url' => $url, 'error' => $e->getMessage()]);
            throw new RuntimeException('No fue posible contactar el servicio de sucursales. Intente de nuevo más tarde.', 0, $e);
        }

        $json = $response->json();
        if (! is_array($json)) {
            Log::warning('BranchClient non-JSON response', [
                'url' => $url,
                'status' => $response->status(),
            ]);
            throw new RuntimeException('Respuesta inválida del servicio de sucursales. Intente de nuevo más tarde.', 502);
        }

        if (! $response->successful()) {
            $message = (string) ($json['messageResult'] ?? $json['message'] ?? 'Error en API de sucursales');
            throw new RuntimeException($message, $response->status());
        }

        if (($json['statusResult'] ?? null) !== true) {
            $message = (string) ($json['messageResult'] ?? $json['message'] ?? 'Validación fallida en API de sucursales');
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
