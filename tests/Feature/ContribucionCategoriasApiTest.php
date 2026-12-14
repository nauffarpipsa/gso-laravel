<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ContribucionCategoriasApiTest extends TestCase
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

    private function login(string $companyCode = 'PIP'): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->loginPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => $companyCode,
            'applicationId' => '1',
        ])->assertOk();
    }

    /**
     * @return array<string, mixed>
     */
    private function sampleRecord(int $id = 15): array
    {
        return [
            'idItem' => $id,
            'companySapCode' => 1000,
            'country' => 'PE',
            'categoryCode' => 'CAT-001',
            'categoryCodeName' => 'Categoría ejemplo',
            'categoryContribution' => 12.5,
            'companySapCodeBuyer' => 2000,
        ];
    }

    public function test_index_requires_session(): void
    {
        $this->getJson('/api/contribucion-categorias')->assertUnauthorized();
    }

    public function test_index_proxies_contribution_category(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/ContributionCategory/Get')) {
                $this->assertStringContainsString('companySapCode=PIP', $request->url());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord()],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/contribucion-categorias')
            ->assertOk()
            ->assertJsonPath('data.0.idItem', 15)
            ->assertJsonPath('data.0.categoryCode', 'CAT-001');
    }

    public function test_index_keeps_explicit_provider_filter(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/ContributionCategory/Get')) {
                $this->assertStringContainsString('companySapCode=3200000', $request->url());
                $this->assertStringNotContainsString('companySapCode=PIP', $request->url());
                $this->assertStringContainsString('country=HN', $request->url());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord()],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/contribucion-categorias?companySapCode=3200000&country=HN')->assertOk();
    }

    public function test_index_omits_provider_filter_when_session_has_no_company(): void
    {
        $this->login('');

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/ContributionCategory/Get')) {
                $this->assertStringNotContainsString('companySapCode', $request->url());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/contribucion-categorias')->assertOk();
    }

    public function test_index_connection_error_hides_upstream_url(): void
    {
        $this->login();

        Http::fake(fn () => Http::failedConnection());

        $response = $this->getJson('/api/contribucion-categorias')->assertStatus(503);

        $message = (string) $response->json('message');
        $this->assertStringContainsString('No fue posible contactar el servicio de contribución por categorías', $message);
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
                    'dataResult' => [$this->sampleRecord(20)],
                ], 201);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected'], 500);
        });

        $payload = $this->sampleRecord(0);
        $payload['idItem'] = 0;

        $this->postJson('/api/contribucion-categorias/bulk', [
            'records' => [$payload],
        ])
            ->assertCreated()
            ->assertJsonPath('data.0.idItem', 20);
    }

    public function test_update_bulk_requires_id_item(): void
    {
        $this->login();

        $payload = $this->sampleRecord(0);
        unset($payload['idItem']);

        $this->putJson('/api/contribucion-categorias/bulk', [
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

        $this->deleteJson('/api/contribucion-categorias/bulk', [
            'ids' => [15, 16],
        ])
            ->assertOk()
            ->assertJsonPath('data', true);
    }
}
