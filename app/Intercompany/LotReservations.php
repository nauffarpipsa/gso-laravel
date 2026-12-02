<?php

namespace App\Intercompany;

use App\Http\Integrations\ReservasClient;

/**
 * Reservas temporales de lotes mientras el proveedor asigna (reservas_inv, TTL + heartbeat).
 * userId = usuario de sesión y documentId = id de la solicitud; nunca vienen del SPA.
 */
final class LotReservations
{
    public function __construct(
        private readonly ReservasClient $client,
        private readonly CompanyCatalog $companies,
        private readonly SolicitudConfig $config,
    ) {}

    /**
     * @return list<array{reservationId: string, lotId: string, quantity: float, propia: bool, usuario: string}>
     */
    public function active(IntercompanySession $session, int $documentId, string $articleId): array
    {
        $this->ensureEnabled();

        return array_map(fn (array $row) => [
            'reservationId' => SolicitudMapper::text($row['reservationId'] ?? ''),
            'lotId' => SolicitudMapper::text($row['lotId'] ?? ''),
            'quantity' => SolicitudMapper::number($row['quantity'] ?? 0),
            'propia' => $this->isMine($row, $session, $documentId),
            'usuario' => SolicitudMapper::text($row['userId'] ?? ''),
        ], $this->client->active($articleId));
    }

    /**
     * @param  array{articulo: string, lote: string, cantidad: int, disponible: int}  $input
     */
    public function reserve(IntercompanySession $session, int $documentId, array $input): string
    {
        $this->ensureEnabled();
        $location = $this->companies->logisticsLocation($session);
        $result = $this->client->reserve([
            'userId' => $session->userName,
            'articleId' => $input['articulo'],
            'lotId' => SolicitudMapper::lotId($input['lote'] ?? ''),
            'quantity' => $input['cantidad'],
            'area' => $location['area'],
            'warehouse' => $location['sede'],
            'documentId' => (string) $documentId,
            'baseAvailable' => $input['disponible'],
        ]);

        return SolicitudMapper::text($result['reservationId'] ?? '')
            ?: throw SolicitudException::upstream('El servicio de reservas no devolvió reservationId');
    }

    /** Solo libera reservas propias de esta solicitud; si ya no existe (TTL) no hay nada que hacer. */
    public function release(IntercompanySession $session, int $documentId, string $articleId, string $reservationId): void
    {
        $this->ensureEnabled();
        foreach ($this->client->active($articleId) as $row) {
            if (SolicitudMapper::text($row['reservationId'] ?? '') !== $reservationId) {
                continue;
            }
            if (! $this->isMine($row, $session, $documentId)) {
                throw new SolicitudException('La reserva pertenece a otro usuario o solicitud', 403);
            }
            $this->client->release($reservationId);

            return;
        }
    }

    /**
     * @param  list<string>  $reservationIds
     */
    public function heartbeat(IntercompanySession $session, array $reservationIds): void
    {
        $this->ensureEnabled();
        $this->client->heartbeat($session->userName, $reservationIds);
    }

    /**
     * @param  array<string, mixed>  $row
     */
    private function isMine(array $row, IntercompanySession $session, int $documentId): bool
    {
        return SolicitudMapper::text($row['userId'] ?? '') === $session->userName
            && SolicitudMapper::text($row['documentId'] ?? '') === (string) $documentId;
    }

    private function ensureEnabled(): void
    {
        if (! $this->config->reservasEnabled()) {
            throw new SolicitudException('Servicio de reservas no disponible. Comuníquese con el administrador de sistemas', 503);
        }
    }
}
