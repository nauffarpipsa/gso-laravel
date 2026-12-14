<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class ContribucionSociedadApiTest extends TestCase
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
    private function sampleRecord(int $id = 12): array
    {
        return [
            'idCompany' => $id,
            'companySapCode' => 1000,
            'companyName' => 'Compañía ejemplo 001',
            'country' => 'PE',
            'companyContribution' => 10,
            'companySapCodeBuyer' => 2000,
            'companyNameBuyer' => 'Compradora ejemplo',
        ];
    }

    public function test_index_requires_session(): void
    {
        $this->getJson('/api/contribucion-sociedad')->assertUnauthorized();
    }

    public function test_index_proxies_contribution_company(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/ContributionCompany/Get')) {
                $this->assertStringContainsString('companySapCode=PIP', $request->url());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord()],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/contribucion-sociedad')
            ->assertOk()
            ->assertJsonPath('data.0.idCompany', 12)
            ->assertJsonPath('data.0.companyName', 'Compañía ejemplo 001')
            ->assertJsonPath('data.0.companyContribution', 10)
            ->assertJsonPath('data.0.companyNameBuyer', 'Compradora ejemplo');
    }

    public function test_index_connection_error_hides_upstream_url(): void
    {
        $this->login();

        Http::fake(fn () => Http::failedConnection());

        $response = $this->getJson('/api/contribucion-sociedad')->assertStatus(503);

        $message = (string) $response->json('message');
        $this->assertStringContainsString('No fue posible contactar el servicio de contribución por sociedad', $message);
        $this->assertStringNotContainsString('http://', $message);
        $this->assertStringNotContainsString('192.168', $message);
    }

    public function test_store_bulk_proxies_create(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'POST' && str_contains($request->url(), '/ContributionCompany/CreateBulk')) {
                $body = $request->data();
                $this->assertSame(0, $body[0]['idCompany'] ?? null);
                $this->assertArrayNotHasKey('companyNameBuyer', $body[0]);

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleRecord(40)],
                ], 201);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected'], 500);
        });

        $payload = $this->sampleRecord(0);

        $this->postJson('/api/contribucion-sociedad/bulk', [
            'records' => [$payload],
        ])
            ->assertCreated()
            ->assertJsonPath('data.0.idCompany', 40);
    }

    public function test_update_bulk_requires_id_company(): void
    {
        $this->login();

        $payload = $this->sampleRecord(0);
        unset($payload['idCompany']);

        $this->putJson('/api/contribucion-sociedad/bulk', [
            'records' => [$payload],
        ])->assertStatus(422);
    }

    public function test_delete_bulk_proxies_ids(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'DELETE' && str_contains($request->url(), '/ContributionCompany/DeleteBulk')) {
                $this->assertSame([12, 13], $request->data());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => null,
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected'], 500);
        });

        $this->deleteJson('/api/contribucion-sociedad/bulk', [
            'ids' => [12, 13],
        ])
            ->assertOk()
            ->assertJsonPath('data', true);
    }
}
