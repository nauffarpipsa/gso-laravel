<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanyClient;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SolicitudConfig;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;

/**
 * Pedidos de cliente creados en SAP (SalesOrders/Created), una consulta por org. de ventas,
 * agrupados por documentUuid. Si falla alguna org. se devuelve como advertencia.
 */
final class ListPedidosAction
{
    /** Sales Order SAP. Fijo en SalesOrders/Created; no es variable de sesión. */
    private const DOC_TYPE_CD = '114';

    public function __construct(
        private readonly IntercompanyClient $client,
        private readonly SolicitudConfig $config,
    ) {}

    /**
     * @return array{pedidos: list<array<string, mixed>>, advertencias: list<string>}
     */
    public function execute(IntercompanySession $session, string $desde, string $hasta): array
    {
        $lines = [];
        $errors = [];
        $anyOk = false;

        foreach ($this->config->salesOrgLabels() as $salesOrgId) {
            $response = $this->client->salesOrders([
                'companyId' => $session->companyCode,
                'salesOrgId' => $salesOrgId,
                'dateFrom' => $desde,
                'dateTo' => $hasta,
                'docTypeCd' => self::DOC_TYPE_CD,
            ]);
            if (! $response->ok()) {
                $errors[] = $salesOrgId.': '.$response->message();

                continue;
            }
            $anyOk = true;
            array_push($lines, ...$response->rows());
        }

        if (! $anyOk) {
            throw SolicitudException::upstream('Error al obtener pedidos: '.implode(' | ', $errors));
        }

        return ['pedidos' => self::group($lines), 'advertencias' => $errors];
    }

    /**
     * @param  list<array<string, mixed>>  $lines
     * @return list<array<string, mixed>>
     */
    private static function group(array $lines): array
    {
        $orders = [];
        foreach ($lines as $row) {
            $orderId = SolicitudMapper::text($row['documentUuid'] ?? '');
            if ($orderId === '') {
                continue;
            }
            $orders[$orderId] ??= [
                'orderId' => $orderId,
                'documentDescription' => SolicitudMapper::text($row['documentDescription'] ?? ''),
                'createdOnDate' => self::sapDate($row['createdOnDate'] ?? null),
                'accountCode' => SolicitudMapper::text($row['accountCode'] ?? ''),
                'accountDescription' => SolicitudMapper::text($row['accountDescription'] ?? ''),
                'salesOrgCode' => SolicitudMapper::text($row['salesOrgCode'] ?? ''),
                'salesOrgDescription' => SolicitudMapper::text($row['salesOrgDescription'] ?? ''),
                'lineas' => [],
            ];
            $orders[$orderId]['lineas'][] = [
                'orderLineCode' => SolicitudMapper::text($row['orderLineCode'] ?? ''),
                'productCode' => SolicitudMapper::text($row['productCode'] ?? ''),
                'productDescription' => SolicitudMapper::text($row['productDescription'] ?? ''),
                'requestedQuantity' => SolicitudMapper::number($row['requestedQuantity'] ?? 0),
            ];
        }

        return array_values($orders);
    }

    /** ISO o "/Date(ms)/" → Y-m-d. */
    private static function sapDate(mixed $value): string
    {
        $raw = SolicitudMapper::text($value);
        if (preg_match('/\/Date\((-?\d+)\)\//', $raw, $m) === 1) {
            return gmdate('Y-m-d', intdiv((int) $m[1], 1000));
        }
        if (preg_match('/^(\d{4}-\d{2}-\d{2})/', $raw, $m) === 1) {
            return $m[1];
        }

        return $raw;
    }
}
