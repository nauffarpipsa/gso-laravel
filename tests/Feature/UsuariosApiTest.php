<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class UsuariosApiTest extends TestCase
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
    private function sampleUser(int $id = 10): array
    {
        return [
            'userId' => $id,
            'roleId' => 2,
            'firstName' => 'Juan',
            'lastName' => 'Perez',
            'phone' => '99999999',
            'email' => 'juan@example.com',
            'buyerCode' => 'B1',
            'supplierCode' => 'S1',
            'status' => true,
            'idApplication' => 1,
            'userRoles' => [
                ['appId' => 1, 'roleId' => 2, 'appName' => 'Pipsa', 'active' => true],
            ],
        ];
    }

    public function test_index_requires_session(): void
    {
        $this->getJson('/api/usuarios')->assertUnauthorized();
    }

    public function test_index_proxies_user_get(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/User/Get') && ! preg_match('#/User/Get/\d+#', $request->url())) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [$this->sampleUser()],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/usuarios')
            ->assertOk()
            ->assertJsonPath('data.0.userId', 10)
            ->assertJsonPath('data.0.email', 'juan@example.com');
    }

    public function test_index_connection_error_hides_upstream_url(): void
    {
        $this->login();

        Http::fake(fn () => Http::failedConnection());

        $response = $this->getJson('/api/usuarios')->assertStatus(503);
        $message = (string) $response->json('message');
        $this->assertStringContainsString('No fue posible contactar el servicio de usuarios', $message);
        $this->assertStringNotContainsString('http://', $message);
        $this->assertStringNotContainsString('192.168', $message);
    }

    public function test_store_proxies_add_and_sucursales(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'POST' && str_contains($request->url(), '/User/Add')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => $this->sampleUser(55),
                ], 201);
            }
            if ($request->method() === 'DELETE' && str_contains($request->url(), '/UsersByCompany/Delete/')) {
                return Http::response(['statusResult' => true, 'dataResult' => null], 200);
            }
            if ($request->method() === 'POST' && str_contains($request->url(), '/UsersByCompany/Create')) {
                return Http::response(['statusResult' => true, 'dataResult' => ['id' => 1]], 201);
            }
            if ($request->method() === 'PUT' && str_contains($request->url(), '/UserPermission')) {
                return Http::response(['statusResult' => true, 'dataResult' => null], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->postJson('/api/usuarios', [
            'roleId' => 2,
            'firstName' => 'Juan',
            'lastName' => 'Perez',
            'phone' => '999',
            'email' => 'juan@example.com',
            'buyerCode' => 'B1',
            'supplierCode' => 'S1',
            'status' => true,
            'idApplication' => 1,
            'companyIds' => [100, 200],
            'permissions' => [
                ['permissionId' => 0, 'contryCode' => 'HN', 'active' => true],
            ],
        ])
            ->assertCreated()
            ->assertJsonPath('data.userId', 55);
    }

    public function test_update_status_requires_id_application(): void
    {
        $this->login();

        $this->putJson('/api/usuarios/10/status', [
            'status' => false,
            'roleId' => 2,
            'firstName' => 'Juan',
            'lastName' => 'Perez',
        ])->assertStatus(422);
    }

    public function test_update_status_proxies_update(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'PUT' && str_contains($request->url(), '/User/Update')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => array_merge($this->sampleUser(10), ['status' => false]),
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected'], 500);
        });

        $this->putJson('/api/usuarios/10/status', [
            'status' => false,
            'idApplication' => 1,
            'roleId' => 2,
            'firstName' => 'Juan',
            'lastName' => 'Perez',
            'phone' => '',
            'email' => 'juan@example.com',
            'buyerCode' => '',
            'supplierCode' => '',
        ])
            ->assertOk()
            ->assertJsonPath('data.status', false);
    }
}
