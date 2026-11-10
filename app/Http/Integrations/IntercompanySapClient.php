<?php

namespace App\Http\Integrations;

use App\Intercompany\SolicitudException;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

/**
 * Pasos SAP de la solicitud (venta directa, OC, entrega entrante, factura proveedor).
 * Devuelve la respuesta sin lanzar en 4xx: el status (409/422) decide el flujo.
 * Payload y respuesta quedan en el log del servidor; el navegador solo recibe el mensaje.
 */
final class IntercompanySapClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     */
    public function directSale(array $payload): IntercompanyResponse
    {
        return $this->send('post', 'intercompany/DirectSales', $payload);
    }

    public function outboundDeliveries(string $directSaleId): IntercompanyResponse
    {
        return $this->send('get', 'intercompany/DirectSales/outbound-deliveries/'.rawurlencode($directSaleId));
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function purchaseOrder(array $payload): IntercompanyResponse
    {
        return $this->send('post', 'intercompany/PurchaseOrders', $payload);
    }

    public function purchaseOrderById(string $ocId): IntercompanyResponse
    {
        return $this->send('get', 'intercompany/PurchaseOrders/'.rawurlencode($ocId));
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function deliveryNotification(array $payload): IntercompanyResponse
    {
        return $this->send('post', 'intercompany/PurchaseOrders/released-delivery-notifications', $payload);
    }

    public function siteLogisticsTasks(string $ocId): IntercompanyResponse
    {
        return $this->send('get', 'intercompany/PurchaseOrders/site-logistics-tasks/'.rawurlencode($ocId));
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function confirmSiteLogisticsTask(array $payload): IntercompanyResponse
    {
        return $this->send('post', 'intercompany/PurchaseOrders/site-logistics-tasks/confirm', $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    public function supplierInvoice(array $payload): IntercompanyResponse
    {
        return $this->send('post', 'Invoice/CreateSupplierInvoice', $payload);
    }

    /**
     * @param  array<string, mixed>  $payload
     */
    private function send(string $method, string $path, array $payload = []): IntercompanyResponse
    {
        $timeout = max(60, (int) config('solicitud.sap_timeout_seconds'));
        set_time_limit($timeout + 60);
        $url = rtrim($this->tenant->api('intercompany'), '/').'/'.ltrim($path, '/');

        try {
            $response = Http::acceptJson()->asJson()->timeout($timeout)->connectTimeout(30)->{$method}($url, $payload);
        } catch (ConnectionException $e) {
            Log::warning('[Intercompany SAP] sin conexión', ['path' => $path, 'payload' => $payload, 'error' => $e->getMessage()]);
            throw SolicitudException::upstream('No fue posible contactar el servicio SAP ('.$path.')', $e);
        }

        $parsed = IntercompanyResponse::from($response);
        Log::info('[Intercompany SAP] '.strtoupper($method).' '.$path, [
            'payload' => $payload,
            'status' => $parsed->statusCode(),
            'response' => $parsed->body,
        ]);

        return $parsed;
    }
}
