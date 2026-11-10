<?php

namespace App\Http\Integrations;

use App\Auth\Contracts\AuthResponseAdapter;
use App\Auth\LoginContext;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

final class AuthApiClient
{
    /**
     * @return array<string, mixed>
     *
     * @throws ConnectionException
     */
    public function login(Tenant $tenant, AuthResponseAdapter $adapter, LoginContext $context): array
    {
        $url = $adapter->loginUrl($tenant);

        $response = Http::acceptJson()
            ->asJson()
            ->timeout(30)
            ->connectTimeout(10)
            ->post($url, $adapter->requestBody($context));

        $json = $response->json();

        return is_array($json) ? $json : [];
    }

    /**
     * @return array<string, mixed>
     *
     * @throws ConnectionException
     */
    public function refresh(Tenant $tenant, string $refreshToken): array
    {
        $response = Http::acceptJson()
            ->asJson()
            ->timeout(30)
            ->connectTimeout(10)
            ->post($this->authUrl($tenant, '/refresh'), [
                'refreshToken' => $refreshToken,
            ]);

        $json = $response->json();

        return is_array($json) ? $json : [];
    }

    /**
     * @throws ConnectionException
     */
    public function logout(Tenant $tenant, string $accessToken): void
    {
        Http::acceptJson()
            ->withToken($accessToken)
            ->timeout(30)
            ->connectTimeout(10)
            ->post($this->authUrl($tenant, '/logout'));
    }

    private function authUrl(Tenant $tenant, string $suffix): string
    {
        return rtrim($tenant->api('login'), '/').$suffix;
    }

    /**
     * @return array<string, mixed>
     *
     * @throws ConnectionException
     */
    public function countries(Tenant $tenant): array
    {
        $base = rtrim($tenant->api('auth'), '/');

        $response = Http::acceptJson()
            ->timeout(30)
            ->connectTimeout(10)
            ->get($base.'/Country/GetByCompany');

        $json = $response->json();
        if (! is_array($json)) {
            return [
                'statusResult' => false,
                'dataResult' => [],
                'messageResult' => 'Respuesta inválida del servicio de catálogo.',
            ];
        }

        $rows = $this->extractCountryRows($json);

        $failed = ($json['statusResult'] ?? null) === false
            || ($json['isCorrect'] ?? null) === false;

        return [
            'statusResult' => ! $failed,
            'dataResult' => $rows,
            'messageResult' => (string) ($json['messageResult'] ?? $json['message'] ?? ''),
        ];
    }

    /**
     * Pipsa: statusResult + dataResult. Nauffar legado: isCorrect + data (lista o un objeto).
     *
     * @param  array<string, mixed>  $json
     * @return list<array<string, mixed>>
     */
    private function extractCountryRows(array $json): array
    {
        $rows = $json['dataResult'] ?? $json['data'] ?? [];
        if (is_array($rows) && ! array_is_list($rows)) {
            $nested = $rows['dataResult'] ?? $rows['data'] ?? null;
            $rows = is_array($nested) ? $nested : [$rows];
        }

        if (! is_array($rows)) {
            return [];
        }

        return array_values(array_filter($rows, 'is_array'));
    }
}
