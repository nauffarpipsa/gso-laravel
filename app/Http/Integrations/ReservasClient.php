<?php

namespace App\Http\Integrations;

use App\Intercompany\SolicitudException;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * Microservicio de reservas temporales de lotes (`reservas_inv`, Redis + TTL).
 */
final class ReservasClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function active(string $articleId): array
    {
        $rows = $this->ensureOk($this->call(fn (PendingRequest $http, string $base) => $http->get($base.'/reservations/active', ['article' => $articleId])))
            ->json();

        return is_array($rows) && array_is_list($rows) ? array_values(array_filter($rows, 'is_array')) : [];
    }

    /**
     * @param  array<string, mixed>  $body
     * @return array<string, mixed>
     */
    public function reserve(array $body): array
    {
        $json = $this->ensureOk($this->call(fn (PendingRequest $http, string $base) => $http->post($base.'/reservations', $body)))
            ->json();

        return is_array($json) ? $json : [];
    }

    public function release(string $reservationId): void
    {
        $response = $this->call(fn (PendingRequest $http, string $base) => $http->delete($base.'/reservations/'.rawurlencode($reservationId)));
        if ($response->status() !== 404) {
            $this->ensureOk($response);
        }
    }

    /**
     * @param  list<string>  $reservationIds
     */
    public function heartbeat(string $userId, array $reservationIds): void
    {
        $body = ['userId' => $userId];
        if ($reservationIds !== []) {
            $body['reservationIds'] = $reservationIds;
        }

        $this->ensureOk($this->call(fn (PendingRequest $http, string $base) => $http->post($base.'/reservations/heartbeat', $body)));
    }

    /**
     * @param  callable(PendingRequest, string): Response  $request
     */
    private function call(callable $request): Response
    {
        try {
            return $request(
                Http::acceptJson()->asJson()->timeout(10)->connectTimeout(5),
                rtrim($this->tenant->api('reservas_inv'), '/'),
            );
        } catch (ConnectionException $e) {
            throw new SolicitudException('Servicio de reservas no disponible. Comuníquese con el administrador de sistemas', 503, [], $e);
        }
    }

    private function ensureOk(Response $response): Response
    {
        if ($response->successful()) {
            return $response;
        }

        $json = $response->json();
        $message = is_array($json) ? ($json['message']['message'] ?? $json['message'] ?? null) : null;
        $text = is_string($message) && $message !== '' ? $message : 'Error HTTP '.$response->status().' en reservas';
        $status = $response->status() === 409 ? 409 : 502;

        throw new SolicitudException($text, $status);
    }
}
