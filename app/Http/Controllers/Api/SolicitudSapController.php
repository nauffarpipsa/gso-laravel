<?php

namespace App\Http\Controllers\Api;

use App\Actions\Intercompany\CreateEntregaEntranteAction;
use App\Actions\Intercompany\CreateFacturaAction;
use App\Actions\Intercompany\CreateFacturaProveedorAction;
use App\Actions\Intercompany\CreatePedidoCompraAction;
use App\Actions\Intercompany\SyncEntregaSalienteAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Intercompany\CreateFacturaProveedorRequest;
use App\Http\Requests\Intercompany\CreateFacturaRequest;
use App\Http\Requests\Intercompany\CreatePedidoCompraRequest;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SolicitudMapper;
use Illuminate\Http\JsonResponse;

/**
 * Flujo SAP post-confirmación: factura → (entrega saliente) → pedido de compra → entrega entrante → factura proveedor.
 */
final class SolicitudSapController extends Controller
{
    public function factura(int $solicitud, CreateFacturaRequest $request, IntercompanySession $session, CreateFacturaAction $action): JsonResponse
    {
        return $this->result($action->execute($session, $solicitud, (float) $request->validated('freight')));
    }

    public function entregaSaliente(int $solicitud, IntercompanySession $session, SyncEntregaSalienteAction $action): JsonResponse
    {
        return $this->result($action->execute($session, $solicitud));
    }

    public function pedidoCompra(int $solicitud, CreatePedidoCompraRequest $request, IntercompanySession $session, CreatePedidoCompraAction $action): JsonResponse
    {
        $input = $request->validated();
        $freightUsd = isset($input['freightUsd']) ? (float) $input['freightUsd'] : null;
        $exchangeRate = isset($input['exchangeRate']) ? (float) $input['exchangeRate'] : null;
        $usdExchangeRate = isset($input['usdExchangeRate']) ? (float) $input['usdExchangeRate'] : null;

        return $this->result($action->execute($session, $solicitud, $input['currency'], $freightUsd, $exchangeRate, $usdExchangeRate));
    }

    public function entregaEntrante(int $solicitud, IntercompanySession $session, CreateEntregaEntranteAction $action): JsonResponse
    {
        return $this->result($action->execute($session, $solicitud));
    }

    public function facturaProveedor(int $solicitud, CreateFacturaProveedorRequest $request, IntercompanySession $session, CreateFacturaProveedorAction $action): JsonResponse
    {
        $input = $request->validated();

        return $this->result($action->execute($session, $solicitud, $input['date'], $input['currency']));
    }

    /**
     * @param  array{header: array<string, mixed>, message: string, warning?: bool}  $result
     */
    private function result(array $result): JsonResponse
    {
        $payload = ['data' => SolicitudMapper::header($result['header']), 'message' => $result['message']];
        if (($result['warning'] ?? false) === true) {
            $payload['warning'] = true;
        }

        return response()->json($payload);
    }
}
