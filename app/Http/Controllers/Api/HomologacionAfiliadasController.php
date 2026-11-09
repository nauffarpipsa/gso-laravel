<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Integrations\ItemHomologationClient;
use App\Http\Requests\DeleteItemHomologationBulkRequest;
use App\Http\Requests\StoreItemHomologationBulkRequest;
use App\Http\Requests\UpdateItemHomologationBulkRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

final class HomologacionAfiliadasController extends Controller
{
    public function __construct(
        private readonly ItemHomologationClient $client,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = [
            'buyerCompanyId' => $request->query('buyerCompanyId'),
            'buyerItemId' => $request->query('buyerItemId'),
            'providerCompanyId' => $request->query('providerCompanyId'),
            'providerItemId' => $request->query('providerItemId'),
        ];

        try {
            $data = $this->client->list($filters);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function storeBulk(StoreItemHomologationBulkRequest $request): JsonResponse
    {
        $records = $this->normalizeRecords($request->validated()['records'], creating: true);

        try {
            $data = $this->client->createBulk($records);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data], 201);
    }

    public function updateBulk(UpdateItemHomologationBulkRequest $request): JsonResponse
    {
        $records = $this->normalizeRecords($request->validated()['records'], creating: false);

        try {
            $data = $this->client->updateBulk($records);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function destroyBulk(DeleteItemHomologationBulkRequest $request): JsonResponse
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
                'id' => $creating ? 0 : (int) $row['id'],
                'providerCompanyId' => (int) $row['providerCompanyId'],
                'providerItemId' => (string) $row['providerItemId'],
                'buyerCompanyId' => (int) $row['buyerCompanyId'],
                'buyerItemId' => (string) $row['buyerItemId'],
                'buyerItemDescription' => (string) ($row['buyerItemDescription'] ?? ''),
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
