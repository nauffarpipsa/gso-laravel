<?php

namespace App\Http\Integrations;

use App\Intercompany\SolicitudException;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;

/**
 * API .NET intercompany (8021): catálogos, RequestHeader/RequestDetail, precios, productos, lotes y pedidos.
 * Base `{intercompany}` sin groupCode. El PI|DW|PIMFG del login va en query `companyGroup`, no en el path.
 */
final class IntercompanyClient
{
    private const TIMEOUT_SECONDS = 300;

    private const CONNECT_TIMEOUT_SECONDS = 30;

    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @return list<array<string, mixed>>
     */
    public function companies(string $group): array
    {
        $query = $group !== '' ? ['companyGroup' => $group] : [];

        return $this->get('intercompany/Company/Get', $query)->orFail('Error al obtener compañías')->rows();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function headquarters(string $companyId): array
    {
        return $this->get('intercompany/Headquarter/Get', ['companyId' => $companyId])
            ->orFail('Error al obtener sedes')
            ->rows();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function salesUnits(string $companyId, string $salesCountry): array
    {
        return $this->get('intercompany/TbSalesUnit/GetByCompany/'.rawurlencode($companyId), ['salesCountry' => $salesCountry])
            ->orFail('Error al obtener unidad de venta')
            ->rows();
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function inventoryUnits(string $companyCode): array
    {
        return $this->get('intercompany/TbInventoryUnit/GetByCompany/'.rawurlencode($companyCode))
            ->orFail('Error al obtener unidades de inventario')
            ->rows();
    }

    /**
     * @param  array<string, string|int>  $query
     * @return list<array<string, mixed>>
     */
    public function requestHeaders(array $query): array
    {
        return $this->get('intercompany/RequestHeader/Get', $query)->orFail('Error al obtener solicitudes')->rows();
    }

    /**
     * @return array<string, mixed>|null
     */
    public function requestHeader(int $id): ?array
    {
        $response = $this->get('intercompany/RequestHeader/GetById/'.$id);
        if (! $response->ok()) {
            return null;
        }
        $record = $response->record();

        return $record !== null && isset($record['id']) ? $record : null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function requestDetails(int $headerId): array
    {
        return $this->get('intercompany/RequestDetail/GetById/'.$headerId)
            ->orFail('No se pudo obtener el detalle de la solicitud')
            ->rows();
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function createRequest(array $payload): mixed
    {
        return $this->send('post', 'intercompany/RequestHeader/Create', $payload)
            ->orFail('Error al crear solicitud')
            ->data();
    }

    /**
     * PUT parcial: solo los campos a modificar.
     *
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>|null
     */
    public function updateRequest(int $id, array $payload): ?array
    {
        $record = $this->send('put', 'intercompany/RequestHeader/Update/'.$id, $payload)
            ->orFail('Error al actualizar solicitud')
            ->record();

        return $record !== null && isset($record['id']) ? $record : null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function salesPrices(string $sellerCompanyCode, string $buyerCompanyCode, string $currency): array
    {
        $path = 'intercompany/ProductCost/company/'.rawurlencode($sellerCompanyCode)
            .'/sales-prices/'.rawurlencode($buyerCompanyCode).'/'.rawurlencode($currency);

        return $this->get($path)->orFail('Error al obtener precios de venta')->rows();
    }

    /**
     * Catálogo de productos/pesos. Con providerCompanyId + buyerCompanyId trae la homologación del comprador.
     *
     * @param  array<string, string>  $query
     * @return list<array<string, mixed>>
     */
    public function productsByCompany(string $companyNumber, array $query): array
    {
        return $this->get('MerchandiseMovements/Products/ByCompany/'.rawurlencode($companyNumber), array_filter($query))
            ->orFail('Error al obtener catálogo de productos')
            ->rows();
    }

    /**
     * Una consulta por producto, en paralelo. Producto sin fila o con error = null.
     *
     * @param  list<string>  $productIds
     * @param  array<string, string>  $partyQuery
     * @return array<string, array<string, mixed>|null>
     */
    public function productsByIds(string $companyNumber, array $productIds, array $partyQuery): array
    {
        $url = $this->url('MerchandiseMovements/Products/ByCompany/'.rawurlencode($companyNumber));
        $responses = Http::pool(fn (Pool $pool) => array_map(
            fn (string $productId) => $pool->as($productId)
                ->acceptJson()
                ->timeout(self::TIMEOUT_SECONDS)
                ->connectTimeout(self::CONNECT_TIMEOUT_SECONDS)
                ->get($url, array_filter([...$partyQuery, 'productId' => $productId])),
            $productIds,
        ));

        $out = [];
        foreach ($productIds as $productId) {
            $response = $responses[$productId] ?? null;
            if (! $response instanceof Response) {
                $out[$productId] = null;

                continue;
            }
            $parsed = IntercompanyResponse::from($response);
            $out[$productId] = $parsed->ok() ? ($parsed->rows()[0] ?? null) : null;
        }

        return $out;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function productLots(string $productId, string $sede, string $area, string $companyNumber): array
    {
        return $this->get($this->productLotsPath($productId, $sede, $area), ['companyCode' => $companyNumber])
            ->orFail('Error al obtener lotes')
            ->rows();
    }

    public function productLotsUrl(string $productId, string $sede, string $area, string $companyNumber): string
    {
        return $this->url($this->productLotsPath($productId, $sede, $area)).'?companyCode='.rawurlencode($companyNumber);
    }

    private function productLotsPath(string $productId, string $sede, string $area): string
    {
        return 'MerchandiseMovements/Products/'.rawurlencode($productId).'/'.rawurlencode($sede).'/'.rawurlencode($area);
    }

    /**
     * Pedidos de cliente: 8023 GET /api/SalesOrders/Created (token de sesión).
     *
     * @param  array<string, string>  $query
     */
    public function salesOrders(array $query): IntercompanyResponse
    {
        try {
            $response = $this->http()->get(
                rtrim($this->tenant->api('api'), '/').'/SalesOrders/Created',
                array_filter($query),
            );
        } catch (ConnectionException $e) {
            throw SolicitudException::upstream('No fue posible contactar la API de pedidos', $e);
        }

        return IntercompanyResponse::from($response);
    }

    /**
     * @param  array<string, mixed>  $query
     */
    private function get(string $path, array $query = []): IntercompanyResponse
    {
        return $this->send('get', $path, $query);
    }

    /**
     * @param  array<string, mixed>  $data
     */
    private function send(string $method, string $path, array $data = []): IntercompanyResponse
    {
        try {
            $response = $this->http()->{$method}($this->url($path), $data);
        } catch (ConnectionException $e) {
            throw SolicitudException::upstream('No fue posible contactar la API intercompany', $e);
        }

        return IntercompanyResponse::from($response);
    }

    private function http(): PendingRequest
    {
        return Http::acceptJson()->asJson()->timeout(self::TIMEOUT_SECONDS)->connectTimeout(self::CONNECT_TIMEOUT_SECONDS);
    }

    private function url(string $path): string
    {
        return rtrim($this->tenant->api('intercompany'), '/').'/'.ltrim($path, '/');
    }
}
