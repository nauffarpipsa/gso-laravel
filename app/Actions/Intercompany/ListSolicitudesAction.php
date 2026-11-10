<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanyClient;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SolicitudConfig;
use App\Intercompany\SolicitudMapper;
use DateTimeImmutable;
use DateTimeZone;

/**
 * Recibidas = la sesión es proveedora; enviadas = la sesión es solicitante (solo consulta).
 * Las fechas son días calendario locales; la API filtra en UTC.
 */
final class ListSolicitudesAction
{
    public function __construct(
        private readonly IntercompanyClient $client,
        private readonly SolicitudConfig $config,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function execute(IntercompanySession $session, string $vista, ?string $desde, ?string $hasta): array
    {
        $query = [($vista === 'enviadas' ? 'customerCompanyId' : 'supplierCompanyId') => $session->companyCode];
        if ($desde !== null) {
            $query['startDate'] = $this->toUtc($desde.' 00:00:00');
        }
        if ($hasta !== null) {
            $query['endDate'] = $this->toUtc($hasta.' 23:59:59');
        }

        return array_map(SolicitudMapper::header(...), $this->client->requestHeaders($query));
    }

    private function toUtc(string $localDateTime): string
    {
        return (new DateTimeImmutable($localDateTime, $this->config->timezone()))
            ->setTimezone(new DateTimeZone('UTC'))
            ->format('Y-m-d\TH:i:s');
    }
}
