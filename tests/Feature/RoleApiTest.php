<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class RoleApiTest extends TestCase
{
    /**
     * @return array<string, mixed>
     */
    private function loginPayload(string $screen = 'Roles'): array
    {
        return [
            'statusResult' => true,
            'dataResult' => [
                'userName' => 'jperez',
                'employeeCode' => 'E1',
                'token' => 'secret-token',
                'menu' => [['label' => 'Configuraciones', 'items' => [['label' => $screen]]]],
                'permissions' => [],
            ],
        ];
    }

    private function login(string $screen = 'Roles'): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->loginPayload($screen), 200),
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

    public function test_roles_index_requires_session(): void
    {
        $this->getJson('/api/roles')->assertUnauthorized();
    }

    public function test_roles_and_permissions_deny_user_without_roles_screen(): void
    {
        $this->login('Documentos');

        $this->getJson('/api/roles')->assertForbidden();
        $this->postJson('/api/roles', [])->assertForbidden();
        $this->putJson('/api/roles', [])->assertForbidden();
        $this->getJson('/api/permissions?idApplication=1')->assertForbidden();
        $this->postJson('/api/permissions', [])->assertForbidden();
        $this->putJson('/api/permissions', [])->assertForbidden();
    }

    public function test_roles_index_proxies_auth_api(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if (str_contains($request->url(), '/Role') && ! str_contains($request->url(), '/Role/')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [
                        ['roleId' => 1, 'description' => 'Admin', 'active' => true, 'companyGroup' => 'Pipsa'],
                    ],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'message' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/roles')
            ->assertOk()
            ->assertJsonPath('data.0.roleId', 1)
            ->assertJsonPath('data.0.description', 'Admin');
    }

    public function test_store_role_requires_detail(): void
    {
        $this->login();

        $this->postJson('/api/roles', [
            'description' => 'Nuevo',
            'active' => true,
            'idApplication' => 1,
            'detail' => [],
        ])->assertStatus(422);
    }

    public function test_store_role_proxies_create(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if ($request->method() === 'POST' && str_contains($request->url(), '/Role')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => ['roleId' => 9, 'description' => 'Operador'],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'message' => 'unexpected'], 500);
        });

        $this->postJson('/api/roles', [
            'description' => 'Operador',
            'active' => true,
            'idApplication' => 3,
            'companyGroup' => 'Pipsa',
            'detail' => [
                [
                    'permissionId' => 10,
                    'key' => '/home',
                    'data' => '/home',
                    'label' => 'Home',
                    'icon' => 'X',
                    'fatherId' => 0,
                    'typeId' => 1,
                    'active' => true,
                    'roleId' => 0,
                    'positionId' => 1,
                    'contryCode' => 'HN',
                    'children' => [],
                ],
            ],
        ])
            ->assertCreated()
            ->assertJsonPath('data.roleId', 9);

        Http::assertSent(function ($request) {
            return $request->method() === 'POST'
                && str_contains($request->url(), '/api/PI/Role')
                && str_contains($request->url(), 'idApplication=3')
                && $request['description'] === 'Operador';
        });
    }

    public function test_permissions_require_id_application(): void
    {
        $this->login();

        $this->getJson('/api/permissions')->assertStatus(422);
    }

    public function test_permissions_index_proxies_auth_api(): void
    {
        $this->login();

        Http::fake(function ($request) {
            if (str_contains($request->url(), '/Permission') && str_contains($request->url(), 'idApplication=2')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [
                        ['permissionId' => 1, 'description' => 'Menú', 'fatherId' => 0, 'path' => '/'],
                    ],
                ], 200);
            }

            return Http::response(['statusResult' => false, 'message' => 'unexpected '.$request->url()], 500);
        });

        $this->getJson('/api/permissions?idApplication=2')
            ->assertOk()
            ->assertJsonPath('data.0.permissionId', 1);
    }
}
