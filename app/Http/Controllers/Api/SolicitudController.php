<?php

namespace App\Http\Controllers\Api;

use App\Actions\Intercompany\CreateSolicitudAction;
use App\Actions\Intercompany\ListSolicitudesAction;
use App\Actions\Intercompany\UpdateSolicitudAction;
use App\Actions\Intercompany\UpdateSolicitudMargenAction;
use App\Http\Controllers\Controller;
use App\Http\Integrations\ReportViewerClient;
use App\Http\Requests\Intercompany\StoreSolicitudRequest;
use App\Http\Requests\Intercompany\UpdateSolicitudLinesRequest;
use App\Http\Requests\Intercompany\UpdateSolicitudMargenRequest;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SolicitudConfig;
use App\Intercompany\Solicitudes;
use App\Intercompany\SolicitudMapper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

final class SolicitudController extends Controller
{
    public function index(Request $request, IntercompanySession $session, ListSolicitudesAction $action): JsonResponse
    {
        $filters = $request->validate([
            'vista' => ['nullable', 'in:recibidas,enviadas'],
            'desde' => ['nullable', 'date_format:Y-m-d'],
            'hasta' => ['nullable', 'date_format:Y-m-d', 'after_or_equal:desde'],
        ]);

        return response()->json(['data' => $action->execute(
            $session,
            $filters['vista'] ?? 'recibidas',
            $filters['desde'] ?? null,
            $filters['hasta'] ?? null,
        )]);
    }

    public function show(int $solicitud, IntercompanySession $session, Solicitudes $solicitudes): JsonResponse
    {
        $header = SolicitudMapper::header($solicitudes->header($solicitud, $session));

        return response()->json(['data' => [
            'cabecera' => $header,
            'lineas' => array_map(SolicitudMapper::line(...), $solicitudes->details($solicitud)),
            'esProveedor' => (string) $header['supplierCompanyId'] === $session->companyCode,
        ]]);
    }

    public function store(StoreSolicitudRequest $request, IntercompanySession $session, CreateSolicitudAction $action): JsonResponse
    {
        $created = $action->execute($session, $request->validated());
        $id = is_array($created) ? (int) ($created['id'] ?? 0) : (is_numeric($created) ? (int) $created : 0);

        return response()->json(['data' => ['id' => $id > 0 ? $id : null], 'message' => 'Solicitud creada correctamente'], 201);
    }

    public function confirmar(int $solicitud, UpdateSolicitudLinesRequest $request, IntercompanySession $session, UpdateSolicitudAction $action): JsonResponse
    {
        return $this->updated($action->execute($session, $solicitud, 'confirmar', $request->validated()), 'Solicitud confirmada');
    }

    public function lotes(int $solicitud, UpdateSolicitudLinesRequest $request, IntercompanySession $session, UpdateSolicitudAction $action): JsonResponse
    {
        return $this->updated($action->execute($session, $solicitud, 'lotes', $request->validated()), 'Lotes reasignados. Puede volver a crear la factura.');
    }

    public function margen(int $solicitud, UpdateSolicitudMargenRequest $request, IntercompanySession $session, UpdateSolicitudMargenAction $action): JsonResponse
    {
        return $this->updated($action->execute($session, $solicitud, $request->validated('details')), 'Margen actualizado');
    }

    public function rechazar(int $solicitud, IntercompanySession $session, UpdateSolicitudAction $action): JsonResponse
    {
        $header = $action->execute($session, $solicitud, 'rechazar', []);

        return $this->updated($header, SolicitudMapper::flag($header['confirmed'] ?? false) ? 'Solicitud cancelada' : 'Solicitud rechazada');
    }

    public function pdf(int $solicitud, IntercompanySession $session, Solicitudes $solicitudes, ReportViewerClient $reports, SolicitudConfig $config): Response
    {
        $header = $solicitudes->header($solicitud, $session);
        $report = $config->pdfReport();
        $bytes = $reports->generatePdf($report['name'], $report['subPath'], [
            'RequestHeaderId' => $solicitud,
            'FromCustomer' => SolicitudMapper::originHasOrders($header['origin'] ?? null),
        ]);

        return response($bytes, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'inline; filename="Solicitud-'.$solicitud.'.pdf"',
            'Cache-Control' => 'private, max-age=0, must-revalidate',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private function updated(array $header, string $message): JsonResponse
    {
        return response()->json(['data' => SolicitudMapper::header($header), 'message' => $message]);
    }
}
