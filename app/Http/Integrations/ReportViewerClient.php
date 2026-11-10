<?php

namespace App\Http\Integrations;

use App\Intercompany\SolicitudException;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;

/**
 * Reportes RDL → PDF (`report_viewer`).
 */
final class ReportViewerClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @param  array<string, mixed>  $parameters
     */
    public function generatePdf(string $reportName, string $subPath, array $parameters): string
    {
        $url = rtrim($this->tenant->api('report_viewer'), '/').'/ReportViewer/GeneratePdf';

        try {
            $response = Http::withHeaders(['Accept' => 'application/pdf, application/json'])
                ->asJson()
                ->timeout(300)
                ->connectTimeout(10)
                ->post($url, ['reportName' => $reportName, 'subPath' => $subPath, 'parameters' => $parameters]);
        } catch (ConnectionException $e) {
            throw SolicitudException::upstream('No fue posible contactar el generador de reportes', $e);
        }

        $bytes = $response->body();
        $isPdf = str_starts_with($bytes, '%PDF') || str_contains(strtolower($response->header('Content-Type')), 'pdf');
        if ($response->successful() && $bytes !== '' && $isPdf) {
            return $bytes;
        }

        $json = $response->json();
        $message = is_array($json) && ! array_is_list($json)
            ? (new IntercompanyResponse($response->status(), $json))->message('No se pudo generar el PDF')
            : 'HTTP '.$response->status().' al generar el PDF';

        throw SolicitudException::upstream($message);
    }
}
