<?php

namespace App\Actions\Intercompany;

use App\Http\Integrations\IntercompanyResponse;
use App\Http\Integrations\IntercompanySapClient;
use App\Intercompany\IntercompanySession;
use App\Intercompany\SapDocument;
use App\Intercompany\Solicitudes;
use App\Intercompany\SolicitudException;
use App\Intercompany\SolicitudMapper;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Support\Sleep;

/**
 * Paso 3 SAP: entrega entrante en tres llamadas con persistencia parcial.
 * 1) released-delivery-notifications → ndeliveryInId (se omite si ya existe: reanudación)
 * 2) site-logistics-tasks/{ocId} (SAP tarda en crear la tarea: hasta 5 intentos)
 * 3) site-logistics-tasks/confirm (acepta éxito con advertencias) → deliveryInId
 */
final class CreateEntregaEntranteAction
{
    private const TASK_ATTEMPTS = 5;

    private const TASK_WAIT_SECONDS = 2;

    public function __construct(
        private readonly IntercompanySapClient $sap,
        private readonly Solicitudes $solicitudes,
    ) {}

    /**
     * @return array{header: array<string, mixed>, message: string}
     */
    public function execute(IntercompanySession $session, int $id): array
    {
        $header = $this->solicitudes->confirmedHeader($id, $session);
        self::assertCanCreate($header);
        $ocId = SolicitudMapper::text($header['ocId'] ?? '')
            ?: throw new SolicitudException('La solicitud no tiene ocId (pedido de compra) para la entrega entrante');
        $details = $this->solicitudes->details($id);

        $notificationId = SolicitudMapper::text($header['ndeliveryInId'] ?? '');
        if ($notificationId === '') {
            $notificationId = $this->notify($header, $details, $ocId);
            $this->solicitudes->updateAfterSap($id, ['ndeliveryInId' => $notificationId], $session);
        }

        try {
            $confirm = $this->sap->confirmSiteLogisticsTask(self::confirmPayload($header, $details, $this->task($ocId)));
            $taskId = self::confirmedTaskId($confirm);
            if ($taskId === null) {
                throw SolicitudException::upstream('Error en SAP (confirmación entrega): '.$confirm->message('SAP no devolvió taskId al confirmar la tarea logística'));
            }
            $updated = $this->solicitudes->updateAfterSap($id, ['deliveryInId' => SapDocument::stripLeadingZeros($taskId)], $session);
        } catch (SolicitudException $e) {
            throw new SolicitudException(
                $e->getMessage()." (La notificación ya quedó registrada: ndeliveryInId={$notificationId}. Puede reintentar para continuar desde la tarea/confirmación.)",
                $e->status,
                $e->extra,
                $e,
            );
        }

        $warning = $confirm->ok() ? '' : self::warning($confirm);

        return [
            'header' => $updated,
            'message' => $confirm->message('Entrega entrante creada correctamente en SAP').($warning !== '' ? " (con advertencias: {$warning})" : ''),
        ];
    }

    /**
     * @param  array<string, mixed>  $header
     */
    private static function assertCanCreate(array $header): void
    {
        if (SapDocument::isInconsistent($header)) {
            throw new SolicitudException('La solicitud está marcada como inconsistente. No se puede continuar con la entrega entrante; revise en SAP o con soporte.');
        }
        if (! SapDocument::allowsPurchaseOrder($header)) {
            throw new SolicitudException('Esta solicitud no admite entrega entrante (purchaseOrderPossible = false)');
        }
        if (! SapDocument::hasPurchaseOrder($header)) {
            throw new SolicitudException('Debe crear el pedido de compra antes de la entrega entrante');
        }
        if (SapDocument::hasInboundDelivery($header)) {
            throw new SolicitudException('La entrega entrante ya fue creada para esta solicitud');
        }
    }

    /**
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $details
     */
    private function notify(array $header, array $details, string $ocId): string
    {
        $buyer = (int) ($header['customerCompanyId'] ?? 0);
        $seller = (int) ($header['supplierCompanyId'] ?? 0);
        if ($buyer <= 0 || $seller <= 0) {
            throw new SolicitudException('La solicitud no tiene customerCompanyId / supplierCompanyId para la notificación de entrega');
        }
        $headSapcode = SolicitudMapper::scalar($header['headSapcode'] ?? null)
            ?? throw new SolicitudException('La solicitud no tiene headSapcode (shipToLocationId) para la notificación de entrega');
        $now = (new DateTimeImmutable('now', new DateTimeZone('UTC')))->format('Y-m-d\TH:i:s.u').'0Z';

        $items = [];
        foreach ($details as $line) {
            $quantity = SolicitudMapper::number($line['quantityConfirmed'] ?? 0);
            $productId = SapDocument::buyerProduct($line)['productId'];
            if ($quantity <= 0 || $productId === '') {
                continue;
            }
            $lineNumber = (int) ($line['lineNumberSap'] ?? 0);
            if ($lineNumber <= 0) {
                throw new SolicitudException("La línea {$productId} no tiene lineNumberSap; no se puede armar la notificación de entrega");
            }
            $items[] = [
                'lineItemId' => (string) $lineNumber,
                'typeCode' => '14',
                'processingTypeCode' => 'INST',
                'deliveryQuantity' => $quantity,
                'deliveryQuantityUnitCode' => 'EA',
                'sellerPartyId' => (string) $seller,
                'buyerPartyId' => (string) $buyer,
                'productId' => $productId,
                'purchaseOrderId' => $ocId,
                'purchaseOrderTypeCode' => '001',
                'purchaseOrderItemId' => (string) $lineNumber,
            ];
        }
        if ($items === []) {
            throw new SolicitudException('No hay líneas confirmadas con cantidad para la notificación de entrega');
        }

        $response = $this->sap->deliveryNotification([
            'deliveryNotificationId' => $ocId,
            'processingTypeCode' => 'SD',
            'deliveryStartDateTime' => $now,
            'deliveryEndDateTime' => $now,
            'deliveryTimeZoneCode' => 'UTC',
            'shipToLocationId' => $headSapcode,
            'productRecipientId' => (string) $buyer,
            'vendorId' => (string) $seller,
            'items' => $items,
            'texts' => [[
                'typeCode' => '10011',
                'creationDateTime' => $now,
                'contentText' => 'Notificacion de Entrega Entrante desde GSO',
                'languageCode' => 'ES',
            ]],
        ]);
        if (! $response->ok()) {
            throw SolicitudException::upstream('Error en SAP (released-delivery-notifications): '.$response->message());
        }

        $raw = SapDocument::dataValue($response, ['deliveryNotificationId'])
            ?? throw SolicitudException::upstream('SAP no devolvió deliveryNotificationId en la notificación de entrega');

        return SapDocument::stripLeadingZeros($raw);
    }

    /**
     * @return array<string, mixed>
     */
    private function task(string $ocId): array
    {
        for ($attempt = 1; $attempt <= self::TASK_ATTEMPTS; $attempt++) {
            $response = $this->sap->siteLogisticsTasks($ocId);
            if (! $response->ok()) {
                throw SolicitudException::upstream('Error en SAP (site-logistics-tasks): '.$response->message());
            }
            $task = self::firstTask($response->data() ?? $response->body);
            if ($task !== null) {
                return $task;
            }
            if ($attempt < self::TASK_ATTEMPTS) {
                Sleep::for(self::TASK_WAIT_SECONDS)->seconds();
            }
        }

        throw SolicitudException::upstream("No se obtuvo la tarea logística del pedido {$ocId} tras crear la notificación (".self::TASK_ATTEMPTS.' intentos)');
    }

    /**
     * @return array<string, mixed>|null
     */
    private static function firstTask(mixed $data): ?array
    {
        if (! is_array($data) || $data === []) {
            return null;
        }
        if (array_is_list($data)) {
            return is_array($data[0]) ? $data[0] : null;
        }
        if (isset($data['siteLogisticsTaskId']) || isset($data['siteLogisticTaskId'])) {
            return $data;
        }
        foreach (['tasks', 'items', 'siteLogisticsTasks'] as $key) {
            if (is_array($data[$key] ?? null) && array_is_list($data[$key]) && is_array($data[$key][0] ?? null)) {
                return $data[$key][0];
            }
        }

        return null;
    }

    /**
     * Ingreso: identifiedStockId = código del lado comprador; área = areaLogistic de la solicitud.
     *
     * @param  array<string, mixed>  $header
     * @param  list<array<string, mixed>>  $details
     * @param  array<string, mixed>  $task
     * @return array<string, mixed>
     */
    private static function confirmPayload(array $header, array $details, array $task): array
    {
        $taskId = SolicitudMapper::text($task['siteLogisticsTaskId'] ?? $task['siteLogisticTaskId'] ?? '');
        $taskUuid = SolicitudMapper::text($task['siteLogisticsTaskUuid'] ?? $task['siteLogisticTaskUuid'] ?? '');
        $referenced = is_array($task['referencedObject'] ?? null) ? $task['referencedObject'] : [];
        $referenceUuid = SolicitudMapper::text($referenced['referencedObjectUuid'] ?? '');
        $activity = is_array($referenced['siteLogisticsLotOperationActivity'] ?? null) ? $referenced['siteLogisticsLotOperationActivity'] : [];
        $activityUuid = SolicitudMapper::text($activity['siteLogisticsLotOperationActivityUuid'] ?? '');

        if ($taskId === '' || $taskUuid === '') {
            throw new SolicitudException('La tarea logística no trae siteLogisticsTaskId / siteLogisticsTaskUuid');
        }
        if ($referenceUuid === '') {
            throw new SolicitudException('La tarea logística no trae referencedObjectUuid');
        }
        if ($activityUuid === '') {
            throw new SolicitudException('La tarea logística no trae siteLogisticsLotOperationActivityUuid');
        }
        $area = SolicitudMapper::text($header['areaLogistic'] ?? $header['areaLogistics'] ?? $header['AreaLogistic'] ?? '')
            ?: throw new SolicitudException('La solicitud no tiene areaLogistic; es requerido para confirmar la entrega entrante');

        $outputsByProduct = [];
        foreach (is_array($activity['materialOutputs'] ?? null) ? $activity['materialOutputs'] : [] as $output) {
            $productId = is_array($output) ? SolicitudMapper::text($output['productId'] ?? '') : '';
            if ($productId !== '') {
                $outputsByProduct[$productId] ??= $output;
            }
        }
        if ($outputsByProduct === []) {
            throw new SolicitudException('La tarea logística no trae materialOutputs para confirmar');
        }

        $outputs = [];
        foreach ($details as $line) {
            $productId = SapDocument::buyerProduct($line)['productId'];
            $quantity = SolicitudMapper::number($line['quantityConfirmed'] ?? 0);
            if ($productId === '' || $quantity <= 0) {
                continue;
            }
            $output = $outputsByProduct[$productId]
                ?? $outputsByProduct[SolicitudMapper::text($line['itemCode'] ?? '')]
                ?? throw new SolicitudException("No hay materialOutput en la tarea logística para el producto {$productId}");
            $outputUuid = SolicitudMapper::text($output['siteLogisticsLotMaterialOutputUuid'] ?? $output['materialOutputUuid'] ?? '')
                ?: throw new SolicitudException("materialOutput sin siteLogisticsLotMaterialOutputUuid para {$productId}");

            $outputs[] = [
                'materialOutputUuid' => $outputUuid,
                'identifiedStockId' => $productId,
                'productId' => $productId,
                'targetLogisticsAreaId' => $area,
                'actualQuantity' => $quantity,
                'actualQuantityUnitCode' => 'EA',
            ];
        }
        if ($outputs === []) {
            throw new SolicitudException('No se pudieron armar materialOutputs con lotes para la confirmación');
        }

        return [
            'siteLogisticTaskId' => $taskId,
            'siteLogisticTaskUuid' => $taskUuid,
            'referenceObjectUuid' => $referenceUuid,
            'operationActivityUuid' => $activityUuid,
            'materialOutputs' => $outputs,
        ];
    }

    /**
     * taskId del confirm. SAP puede responder no-OK con el documento creado ("éxito blando"):
     * taskId presente, o el id embebido en la nota "000...280413Saved Successfully".
     */
    private static function confirmedTaskId(IntercompanyResponse $response): ?string
    {
        $taskId = SapDocument::dataValue($response, ['taskId', 'siteLogisticsTaskId', 'siteLogisticTaskId']);
        if ($taskId !== null) {
            return $taskId;
        }
        $data = $response->data();
        $note = is_array($data) ? SolicitudMapper::text($data['siteLogisticsTaskNote'] ?? '') : '';

        return preg_match('/(\d{5,})/', $note, $m) === 1 ? $m[1] : null;
    }

    private static function warning(IntercompanyResponse $response): string
    {
        $data = $response->data();
        if (is_array($data) && ! array_is_list($data)) {
            $note = SolicitudMapper::text($data['siteLogisticsTaskNote'] ?? $data['note'] ?? '');
            if ($note !== '' || strtoupper(SolicitudMapper::text($data['siteLogisticsTaskSeverityCode'] ?? '')) === 'W') {
                return $note !== '' ? $note : 'Warning SAP en confirmación';
            }
        }
        $notes = $response->texts();

        return implode(' | ', $notes);
    }
}
