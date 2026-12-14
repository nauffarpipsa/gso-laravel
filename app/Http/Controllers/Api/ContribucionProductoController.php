<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Integrations\ContributionProductClient;
use App\Http\Requests\DeleteContributionProductBulkRequest;
use App\Http\Requests\StoreContributionProductBulkRequest;
use App\Http\Requests\UpdateContributionProductBulkRequest;
use App\Intercompany\ProviderListFilter;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;

final class ContribucionProductoController extends Controller
{
    public function __construct(
        private readonly ContributionProductClient $client,
        private readonly ProviderListFilter $providers,
    ) {}

    public function index(Request $request): JsonResponse
    {
        $filters = $this->providers->filters(
            $request,
            ['companySapCode', 'companySapCodeBuyer', 'country'],
            'companySapCode',
        );

        try {
            $data = $this->client->list($filters);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function storeBulk(StoreContributionProductBulkRequest $request): JsonResponse
    {
        $records = $this->normalizeRecords($request->validated()['records'], creating: true);

        try {
            $data = $this->client->createBulk($records);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data], 201);
    }

    public function updateBulk(UpdateContributionProductBulkRequest $request): JsonResponse
    {
        $records = $this->normalizeRecords($request->validated()['records'], creating: false);

        try {
            $data = $this->client->updateBulk($records);
        } catch (RuntimeException $e) {
            return $this->upstreamError($e);
        }

        return response()->json(['data' => $data]);
    }

    public function destroyBulk(DeleteContributionProductBulkRequest $request): JsonResponse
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
                'idItem' => $creating ? 0 : (int) $row['idItem'],
                'companySapCode' => (int) $row['companySapCode'],
                'country' => (string) $row['country'],
                'productCode' => (string) $row['productCode'],
                'productCodeName' => (string) ($row['productCodeName'] ?? ''),
                'productContribution' => (float) $row['productContribution'],
                'companySapCodeBuyer' => (int) $row['companySapCodeBuyer'],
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
