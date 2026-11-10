<?php

namespace App\Http\Controllers\Api;

use App\Actions\Intercompany\ListLotesAction;
use App\Actions\Intercompany\ListPedidosAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Intercompany\ProductWeightsRequest;
use App\Intercompany\CompanyCatalog;
use App\Intercompany\IntercompanySession;
use App\Intercompany\ProductCatalog;
use App\Intercompany\SolicitudConfig;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;
use App\Intercompany\SolicitudPermission;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

final class IntercompanyCatalogController extends Controller
{
    public function config(SolicitudConfig $config): JsonResponse
    {
        return response()->json(['data' => $config->forClient()]);
    }

    public function contexto(IntercompanySession $session, CompanyCatalog $companies): JsonResponse
    {
        $company = $companies->sessionCompany($session);

        return response()->json(['data' => [
            'solicitante' => SolicitudMapper::company($company),
            'requiereAlmacen' => SolicitudMapper::flag($company['purchaseOrderPossible'] ?? false),
        ]]);
    }

    /** Sin permiso de filtro se fuerza el grupo de sesión; `todas` requiere el permiso de paso 1. */
    public function companias(Request $request, IntercompanySession $session, CompanyCatalog $companies): JsonResponse
    {
        $filters = $request->validate([
            'grupo' => ['nullable', 'in:DW,PI'],
            'todas' => ['nullable', 'boolean'],
        ]);
        $all = (bool) ($filters['todas'] ?? false) && $session->can(SolicitudPermission::ELEGIR_PROVEEDOR);
        $group = match (true) {
            $all => '',
            isset($filters['grupo']) && $session->can(SolicitudPermission::FILTRAR_GRUPO) => $filters['grupo'],
            default => $session->group,
        };

        return response()->json(['data' => $companies->suppliers($session, $group), 'grupo' => $group ?: null]);
    }

    public function sedes(IntercompanySession $session, CompanyCatalog $companies): JsonResponse
    {
        return response()->json(['data' => $companies->headquarters($session)]);
    }

    public function unidadesVenta(Request $request, IntercompanySession $session, CompanyCatalog $companies): JsonResponse
    {
        $proveedor = $request->validate(['proveedor' => ['required', 'integer', 'min:1']])['proveedor'];

        return response()->json(['data' => $companies->salesUnits((string) $proveedor, $session)]);
    }

    public function unidadesInventario(IntercompanySession $session, CompanyCatalog $companies): JsonResponse
    {
        return response()->json(['data' => $companies->inventoryUnits($session)]);
    }

    public function productos(Request $request, IntercompanySession $session, ProductCatalog $catalog, SolicitudConfig $config): JsonResponse
    {
        $filters = $request->validate([
            'proveedor' => ['nullable', 'integer', 'min:1'],
            'moneda' => ['required', Rule::in($config->currencies())],
        ]);
        $supplier = isset($filters['proveedor']) ? (int) $filters['proveedor'] : null;
        if ($supplier !== null && ! $session->can(SolicitudPermission::ELEGIR_PROVEEDOR)) {
            throw new SolicitudException('No tiene permiso para elegir la compañía proveedora del catálogo', 403);
        }
        $result = $catalog->forManual($session, $supplier, $filters['moneda']);

        return response()->json(['data' => $result['productos'], 'avisoPrecios' => $result['avisoPrecios']]);
    }

    public function pesos(ProductWeightsRequest $request, IntercompanySession $session, ProductCatalog $catalog): JsonResponse
    {
        $input = $request->validated();

        return response()->json(['data' => $catalog->weights($session, $input['productIds'], (int) $input['proveedor'])]);
    }

    public function pedidos(Request $request, IntercompanySession $session, ListPedidosAction $action): JsonResponse
    {
        $range = $request->validate([
            'desde' => ['required', 'date_format:Y-m-d'],
            'hasta' => ['required', 'date_format:Y-m-d', 'after_or_equal:desde'],
        ]);
        $result = $action->execute($session, $range['desde'], $range['hasta']);

        return response()->json(['data' => $result['pedidos'], 'advertencias' => $result['advertencias']]);
    }

    public function lotes(string $producto, IntercompanySession $session, ListLotesAction $action): JsonResponse
    {
        return response()->json(['data' => $action->execute($session, $producto)]);
    }
}
