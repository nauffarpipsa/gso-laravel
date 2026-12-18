<?php

namespace App\Intercompany;

use App\Http\Integrations\IntercompanyClient;
use Illuminate\Support\Facades\Log;

/**
 * RequestHeader/RequestDetail con control de propiedad: la compañía de sesión debe ser
 * cliente o proveedor de la solicitud; solo el proveedor la modifica.
 */
final class Solicitudes
{
    public function __construct(
        private readonly IntercompanyClient $client,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function header(int $id, IntercompanySession $session): array
    {
        $header = $this->client->requestHeader($id)
            ?? $this->findInList($id, 'supplierCompanyId', $session)
            ?? $this->findInList($id, 'customerCompanyId', $session)
            ?? throw SolicitudException::notFound();

        $parties = [SolicitudMapper::text($header['supplierCompanyId'] ?? ''), SolicitudMapper::text($header['customerCompanyId'] ?? '')];
        if (! in_array($session->companyCode, $parties, true)) {
            throw SolicitudException::notFound();
        }

        return $header;
    }

    /**
     * @return array<string, mixed>
     */
    public function supplierHeader(int $id, IntercompanySession $session): array
    {
        $header = $this->header($id, $session);
        if (SolicitudMapper::text($header['supplierCompanyId'] ?? '') !== $session->companyCode) {
            throw new SolicitudException('Solo la compañía proveedora puede modificar esta solicitud', 403);
        }

        return $header;
    }

    /**
     * @return array<string, mixed>
     */
    public function confirmedHeader(int $id, IntercompanySession $session): array
    {
        $header = $this->header($id, $session);
        if (! SolicitudMapper::flag($header['confirmed'] ?? false)) {
            throw new SolicitudException('La solicitud debe estar confirmada');
        }
        if (! SolicitudMapper::flag($header['status'] ?? false)) {
            throw new SolicitudException('La solicitud está cancelada; no se puede continuar el proceso en SAP');
        }

        return $header;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function details(int $id): array
    {
        return $this->client->requestDetails($id);
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function update(int $id, array $payload, IntercompanySession $session): array
    {
        return $this->client->updateRequest($id, $payload) ?? $this->header($id, $session);
    }

    /**
     * PUT tras un documento SAP ya creado: el error debe dejar claro que SAP sí quedó.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function updateAfterSap(int $id, array $payload, IntercompanySession $session): array
    {
        try {
            return $this->update($id, $payload, $session);
        } catch (SolicitudException $e) {
            Log::error('[Solicitud] SAP OK pero falló el PUT de cabecera', ['id' => $id, 'payload' => $payload, 'error' => $e->getMessage()]);
            throw SolicitudException::upstream('La operación en SAP fue exitosa, pero no se pudo actualizar la solicitud: '.$e->getMessage(), $e);
        }
    }

    /**
     * PUT secundario dentro de un error SAP: si falla se registra y se devuelve null,
     * porque el error SAP original es el que debe ver el usuario.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>|null
     */
    public function tryUpdate(int $id, array $payload): ?array
    {
        try {
            return $this->client->updateRequest($id, $payload);
        } catch (SolicitudException $e) {
            Log::error('[Solicitud] PUT secundario de cabecera falló', ['id' => $id, 'payload' => $payload, 'error' => $e->getMessage()]);

            return null;
        }
    }

    /**
     * @return array<string, mixed>|null
     */
    private function findInList(int $id, string $partyKey, IntercompanySession $session): ?array
    {
        foreach ($this->client->requestHeaders([$partyKey => $session->companyCode]) as $row) {
            if ((int) ($row['id'] ?? 0) === $id) {
                return $row;
            }
        }

        return null;
    }
}
