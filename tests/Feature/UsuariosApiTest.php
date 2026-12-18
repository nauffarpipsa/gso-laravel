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
            'roleName' => 'Administrador',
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
            ->assertJsonPath('data.0.email', 'juan@example.com')
            ->assertJsonPath('data.0.roleName', 'Administrador');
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
                $this->assertArrayHasKey('roleName', $request->data());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => $this->sampleUser(55),
                ], 201);
            }
            if ($request->method() === 'GET' && str_contains($request->url(), '/UsersByCompany/Get') && ! str_contains($request->url(), '/UsersByCompany/Get/')) {
                return Http::response(['statusResult' => true, 'dataResult' => []], 200);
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
                $this->assertArrayHasKey('roleName', $request->data());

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

    public function test_update_replaces_branch_links_by_user_company_id(): void
    {
        $this->login();

        $deleted = [];

        Http::fake(function ($request) use (&$deleted) {
            $url = $request->url();

            if ($request->method() === 'PUT' && str_contains($url, '/User/Update')) {
                $this->assertArrayHasKey('roleName', $request->data());

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => $this->sampleUser(10),
                ], 200);
            }

            if ($request->method() === 'GET' && str_contains($url, '/UsersByCompany/Get') && ! str_contains($url, '/UsersByCompany/Get/')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [
                        ['userCompanyId' => 77, 'userId' => 10, 'companyId' => 100, 'status' => true],
                        ['userCompanyId' => 88, 'userId' => 99, 'companyId' => 300, 'status' => true],
                    ],
                ], 200);
            }

            if ($request->method() === 'DELETE' && str_contains($url, '/UsersByCompany/Delete/')) {
                $deleted[] = $url;

                return Http::response(['statusResult' => true, 'dataResult' => null], 200);
            }

            if ($request->method() === 'POST' && str_contains($url, '/UsersByCompany/Create')) {
                return Http::response(['statusResult' => true, 'dataResult' => ['userCompanyId' => 90]], 201);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$url], 500);
        });

        $this->putJson('/api/usuarios/10', [
            'roleId' => 2,
            'firstName' => 'Juan',
            'lastName' => 'Perez',
            'phone' => '999',
            'email' => 'juan@example.com',
            'buyerCode' => 'B1',
            'supplierCode' => 'S1',
            'status' => true,
            'idApplication' => 1,
            'companyIds' => [200],
        ])->assertOk();

        $this->assertSame(['http://192.168.10.81:8023/api/PI/UsersByCompany/Delete/77'], $deleted);
    }

    public function test_sedes_proxies_brach_get(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/Brach/Get')) {
                $this->assertSame('Bearer secret-token', $request->header('Authorization')[0] ?? null);

                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [
                        ['branchId' => 1, 'name' => 'Sede Central'],
                    ],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/sedes')
            ->assertOk()
            ->assertJsonPath('data.0.branchId', 1)
            ->assertJsonPath('data.0.name', 'Sede Central');
    }

    public function test_sedes_upstream_error_returns_json_status(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'GET' && str_contains($request->url(), '/Brach/Get')) {
                return Http::response([
                    'statusResult' => false,
                    'messageResult' => 'Token ausente o inválido.',
                ], 401);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/sedes')
            ->assertUnauthorized()
            ->assertJsonPath('message', 'Token ausente o inválido.');
    }

    public function test_update_reports_upstream_failure_instead_of_generic_server_error(): void
    {
        $this->login();

        Http::fake(function ($request) {
            $url = $request->url();

            if ($request->method() === 'PUT' && str_contains($url, '/User/Update')) {
                return Http::response([
                    'statusResult' => false,
                    'messageResult' => 'El rol no pertenece a la aplicación.',
                ], 500);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$url], 500);
        });

        $this->putJson('/api/usuarios/10', [
            'roleId' => 2,
            'firstName' => 'Juan',
            'lastName' => 'Perez',
            'phone' => '999',
            'email' => 'juan@example.com',
            'buyerCode' => 'B1',
            'supplierCode' => 'S1',
            'status' => true,
            'idApplication' => 1,
            'companyIds' => [200],
        ])
            ->assertStatus(500)
            ->assertJsonPath('message', 'El rol no pertenece a la aplicación.');
    }

    public function test_update_hides_aspnet_validation_details(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'PUT' && str_contains($request->url(), '/User/Update')) {
                return Http::response([
                    'errors' => ['RoleName' => ['The RoleName field is required.']],
                    'title' => 'One or more validation errors occurred.',
                    'status' => 400,
                ], 400);
            }

            return Http::response(['statusResult' => false, 'messageResult' => 'unexpected '.$request->url()], 500);
        });

        $response = $this->putJson('/api/usuarios/10', [
            'roleId' => 2,
            'firstName' => 'Juan',
            'lastName' => 'Perez',
            'phone' => '999',
            'email' => 'juan@example.com',
            'buyerCode' => 'B1',
            'supplierCode' => 'S1',
            'status' => true,
            'idApplication' => 1,
            'companyIds' => [200],
        ])
            ->assertStatus(400)
            ->assertJsonPath('message', 'Error en Auth API');

        $this->assertStringNotContainsString('RoleName', (string) $response->json('message'));
        $this->assertStringNotContainsString('validation errors', (string) $response->json('message'));
    }
}
