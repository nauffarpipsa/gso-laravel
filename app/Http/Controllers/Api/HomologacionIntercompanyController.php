<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Integrations\CompanyCodeMappingClient;
use App\Http\Requests\DeleteCompanyCodeMappingBulkRequest;
use App\Http\Requests\StoreCompanyCodeMappingBulkRequest;
use App\Http\Requests\UpdateCompanyCodeMappingBulkRequest;
use App\Intercompany\ProviderListFilter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

final class HomologacionIntercompanyController extends Controller
{
    public function __construct(
        private readonly CompanyCodeMappingClient $client,
        private readonly ProviderListFilter $providers,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $this->providers->filters(
            $request,
            ['newCompanyId', 'oldCompanyId', 'newCode', 'oldCode'],
            'newCompanyId',
        );

        try {
            $data = $this->client->list($filters);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function storeBulk(StoreCompanyCodeMappingBulkRequest $request): JsonResponse
    {
        $records = $this->normalizeRecords($request->validated()['records'], creating: true);

        try {
            $data = $this->client->createBulk($records);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data], 201);
    }

    public function updateBulk(UpdateCompanyCodeMappingBulkRequest $request): JsonResponse
    {
        $records = $this->normalizeRecords($request->validated()['records'], creating: false);

        try {
            $data = $this->client->updateBulk($records);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function destroyBulk(DeleteCompanyCodeMappingBulkRequest $request): JsonResponse
    {
        /** @var list<int> $ids */
        $ids = array_map('intval', $request->validated()['ids']);

        try {
            $this->client->deleteBulk($ids);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => true]);
    }

    /**
     * @param  list<array<string, mixed>>  $records
     * @return list<array<string, mixed>>
     */
    private function normalizeRecords(array $records, bool $creating): array
    {
        $out = [];
        foreach ($records as $row) {
            $out[] = [
                'mappingId' => $creating ? 0 : (int) $row['mappingId'],
                'newCompanyId' => (string) $row['newCompanyId'],
                'oldCompanyId' => (string) $row['oldCompanyId'],
                'newCode' => (string) $row['newCode'],
                'oldCode' => (string) $row['oldCode'],
                'newDescription' => (string) ($row['newDescription'] ?? ''),
                'oldDescription' => (string) ($row['oldDescription'] ?? ''),
                'isActive' => (bool) ($row['isActive'] ?? true),
            ];
        }

        return $out;
    }

    private function upstreamError(RuntimeException $e): JsonResponse
    {
        $status = $e->getCode();
        if (! is_int($status) || $status < 400 || $status > 599) {
            $status = str_contains($e->getMessage(), 'contactar') ? 503 : 502;
        }

        return response()->json(['message' => $e->getMessage()], $status);
    }
}
