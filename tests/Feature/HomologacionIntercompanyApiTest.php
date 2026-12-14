<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class HomologacionIntercompanyApiTest extends TestCase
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
            'mappingId' => $id,
            'newCompanyId' => 'COMP-NEW-001',
            'oldCompanyId' => 'COMP-OLD-001',
            'newCode' => 'NEW-001',
            'oldCode' => 'OLD-001',
            'newDescription' => 'Desc nueva',
            'oldDescription' => 'Desc anterior',
            'isActive' => true,
        ];
    }

    public function test_index_requires_session(): void
    {
        $this->getJson('/api/homologacion-intercompany')->assertUnauthorized();
    }

    public function test_index_proxies_company_code_mapping(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/CompanyCodeMapping/Get')) {
                $this->assertStringContainsString('newCompanyId=PIP', $request->url());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord()],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/homologacion-intercompany')
            ->assertOk()
            ->assertJsonPath('data.0.mappingId', 1)
            ->assertJsonPath('data.0.newCode', 'NEW-001');
    }

    public function test_index_connection_error_hides_upstream_url(): void
    {
        $this->login();

        Http::fake(fn () => Http::failedConnection());

        $response = $this->getJson('/api/homologacion-intercompany')->assertStatus(503);

        $message = (string) $response->json('message');
        $this->assertStringContainsString('No fue posible contactar el servicio de homologación intercompany', $message);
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
        $payload['mappingId'] = 0;

        $this->postJson('/api/homologacion-intercompany/bulk', [
            'records' => [$payload],
        ])
            ->assertCreated()
            ->assertJsonPath('data.0.mappingId', 9);
    }

    public function test_update_bulk_requires_mapping_id(): void
    {
        $this->login();

        $payload = $this->sampleRecord(0);
        unset($payload['mappingId']);

        $this->putJson('/api/homologacion-intercompany/bulk', [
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

        $this->deleteJson('/api/homologacion-intercompany/bulk', [
            'ids' => [1, 2],
        ])
            ->assertOk()
            ->assertJsonPath('data', true);
    }
}
