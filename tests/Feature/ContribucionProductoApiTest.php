<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ContribucionProductoApiTest extends TestCase
{
    /**
     * @return array<string, mixed>
     */
    private function loginPayload(): array
    {
        return [
            'statusResult' => true,
            'dataResult' => [
                'userName' => 'jperez',
                'employeeCode' => 'E1',
                'token' => 'secret-token',
                'menu' => [],
                'permissions' => [],
            ],
        ];
    }

    private function login(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->loginPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();
    }

    /**
     * @return array<string, mixed>
     */
    private function sampleRecord(int $id = 30): array
    {
        return [
            'idItem' => $id,
            'companySapCode' => 1000,
            'country' => 'PE',
            'productCode' => 'PROD-001',
            'productCodeName' => 'Producto ejemplo',
            'productContribution' => 10,
            'companySapCodeBuyer' => 2000,
        ];
    }

    public function test_index_requires_session(): void
    {
        $this->getJson('/api/contribucion-producto')->assertUnauthorized();
    }

    public function test_index_proxies_contribution_product(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/ContributionProduct/Get')) {
                $this->assertStringContainsString('companySapCode=PIP', $request->url());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord()],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/contribucion-producto')
            ->assertOk()
            ->assertJsonPath('data.0.idItem', 30)
            ->assertJsonPath('data.0.productCode', 'PROD-001');
    }

    public function test_index_connection_error_hides_upstream_url(): void
    {
        $this->login();

        Http::fake(fn () => Http::failedConnection());

        $response = $this->getJson('/api/contribucion-producto')->assertStatus(503);

        $message = (string) $response->json('message');
        $this->assertStringContainsString('No fue posible contactar el servicio de contribución por producto', $message);
        $this->assertStringNotContainsString('http://', $message);
        $this->assertStringNotContainsString('192.168', $message);
    }

    public function test_store_bulk_proxies_create(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'POST' && str_contains($request->url(), '/CreateBulk')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord(40)],
                ], 201);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected'], 500);
        });

        $payload = $this->sampleRecord(0);
        $payload['idItem'] = 0;

        $this->postJson('/api/contribucion-producto/bulk', [
            'records' => [$payload],
        ])
            ->assertCreated()
            ->assertJsonPath('data.0.idItem', 40);
    }

    public function test_update_bulk_requires_id_item(): void
    {
        $this->login();

        $payload = $this->sampleRecord(0);
        unset($payload['idItem']);

        $this->putJson('/api/contribucion-producto/bulk', [
            'records' => [$payload],
        ])->assertStatus(422);
    }

    public function test_delete_bulk_proxies_ids(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'DELETE' && str_contains($request->url(), '/DeleteBulk')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => null,
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected'], 500);
        });

        $this->deleteJson('/api/contribucion-producto/bulk', [
            'ids' => [30, 31],
        ])
            ->assertOk()
            ->assertJsonPath('data', true);
    }
}
