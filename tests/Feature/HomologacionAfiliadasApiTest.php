<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class HomologacionAfiliadasApiTest extends TestCase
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
    private function sampleRecord(int $id = 1): array
    {
        return [
            'id' => $id,
            'providerItemId' => 'DW-ITEM-001',
            'providerCompanyId' => 1000,
            'buyerItemId' => 'PI-ITEM-001',
            'buyerItemDescription' => 'Descripción del ítem comprador',
            'buyerCompanyId' => 2000,
            'isActive' => true,
        ];
    }

    public function test_index_requires_session(): void
    {
        $this->getJson('/api/homologacion-afiliadas')->assertUnauthorized();
    }

    public function test_index_proxies_item_homologation(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/ItemHomologation/Get')) {
                $this->assertStringContainsString('providerCompanyId=PIP', $request->url());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord()],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/homologacion-afiliadas')
            ->assertOk()
            ->assertJsonPath('data.0.id', 1)
            ->assertJsonPath('data.0.providerItemId', 'DW-ITEM-001');
    }

    public function test_index_connection_error_hides_upstream_url(): void
    {
        $this->login();

        Http::fake(fn () => Http::failedConnection());

        $response = $this->getJson('/api/homologacion-afiliadas')->assertStatus(503);

        $message = (string) $response->json('message');
        $this->assertStringContainsString('No fue posible contactar el servicio de homologación de afiliadas', $message);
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
                    'dataResult' => [$this->sampleRecord(9)],
                ], 201);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected'], 500);
        });

        $payload = $this->sampleRecord(0);
        $payload['id'] = 0;

        $this->postJson('/api/homologacion-afiliadas/bulk', [
            'records' => [$payload],
        ])
            ->assertCreated()
            ->assertJsonPath('data.0.id', 9);
    }

    public function test_update_bulk_requires_id(): void
    {
        $this->login();

        $payload = $this->sampleRecord(0);
        unset($payload['id']);

        $this->putJson('/api/homologacion-afiliadas/bulk', [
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

        $this->deleteJson('/api/homologacion-afiliadas/bulk', [
            'ids' => [1, 2],
        ])
            ->assertOk()
            ->assertJsonPath('data', true);
    }
}
