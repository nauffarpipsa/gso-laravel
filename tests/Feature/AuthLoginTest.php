<?php

namespace Tests\Feature;

use App\Auth\CanonicalSessionStore;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class AuthLoginTest extends TestCase
{
    private function jwt(int $exp): string
    {
        $header = rtrim(strtr(base64_encode('{"alg":"none"}'), '+/', '-_'), '=');
        $payload = rtrim(strtr(base64_encode((string) json_encode(['exp' => $exp])), '+/', '-_'), '=');

        return $header.'.'.$payload.'.x';
    }

    /**
     * @return array<string, mixed>
     */
    private function pipsaSuccessPayload(): array
    {
        return [
            'statusResult' => true,
            'dataResult' => [
                'userName' => 'jperez',
                'employeeCode' => 'E1',
                'token' => 'secret-token',
                'refreshToken' => 'refresh-1',
                'password' => 'secret',
                'menu' => [
                    ['label' => 'Opciones', 'items' => []],
                    ['label' => 'Import/Export', 'items' => []],
                    ['label' => 'Dashboard', 'items' => []],
                ],
                'permissions' => [
                    [
                        'permissionId' => 10,
                        'typeId' => 1,
                        'path' => '/solicitud',
                        'active' => true,
                    ],
                ],
            ],
        ];
    }

    public function test_bootstrap_returns_pipsa_tenant(): void
    {
        $this->getJson('/api/auth/bootstrap')
            ->assertOk()
            ->assertJsonPath('data.id', 'pipsa')
            ->assertJsonPath('data.authContract', 'pipsa')
            ->assertJsonPath('data.features.solicitud', true)
            ->assertJsonPath('data.companies.0.id', 'pipsa')
            ->assertJsonPath('data.companies.1.id', 'PIMFG')
            ->assertJsonPath('data.companies.2.id', 'nauffar')
            ->assertJsonPath('data.companies.0.apiCode', 'PI')
            ->assertJsonPath('data.companies.1.apiCode', 'PIMFG')
            ->assertJsonPath('data.companies.2.apiCode', 'DW')
            ->assertJsonPath('data.apiCode', 'PI')
            ->assertJsonPath('data.companies.0.name', 'Procesadora Indrustrial de Plasticos')
            ->assertJsonPath('data.companies.1.name', 'Pipsa MFG')
            ->assertJsonPath('data.companies.2.name', 'Nauffar Germany Doors And Windows');
    }

    public function test_login_stores_canonical_session_and_hides_token(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $response = $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'PI',
            'country' => 'HN',
            'companyCode' => '3000000',
            'applicationId' => '55',
            'companyProductId' => '104',
            'currency' => 'HNL',
            'countryName' => 'Honduras',
        ]);

        $response->assertOk()
            ->assertJsonPath('data.session.userName', 'jperez')
            ->assertJsonPath('data.session.company', 'PI')
            ->assertJsonPath('data.session.companyCode', '3000000')
            ->assertJsonPath('data.session.companyNumber', '104')
            ->assertJsonPath('data.session.currency', 'HNL')
            ->assertJsonPath('data.session.menu.0.label', 'Dashboard');

        $this->assertStringNotContainsString('secret-token', $response->getContent());
        $this->assertStringNotContainsString('refresh-1', $response->getContent());

        Http::assertSent(function ($request) {
            return $request['userName'] === 'jperez'
                && $request['domain'] === 'promasa.hn'
                && $request['countryCode'] === 'HN';
        });

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.session.userName', 'jperez')
            ->assertJsonMissingPath('data.session.token');
    }

    public function test_login_stores_catalog_globals_not_type_company(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'PI',
            'country' => 'GT',
            'companyCode' => '20',
            'applicationId' => '55',
            'companyProductId' => 104,
            'currency' => 'GTQ',
            'countryName' => 'Guatemala',
        ])->assertOk()
            ->assertJsonPath('data.session.company', 'PI')
            ->assertJsonPath('data.session.country', 'GT')
            ->assertJsonPath('data.session.companyCode', '20')
            ->assertJsonPath('data.session.companyNumber', '104')
            ->assertJsonPath('data.session.applicationId', '55')
            ->assertJsonPath('data.session.currency', 'GTQ')
            ->assertJsonPath('data.session.countryName', 'Guatemala');
    }

    public function test_login_rejects_invalid_credentials(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response([
                'statusResult' => false,
                'messageResult' => 'Usuario o clave incorrectos',
            ], 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'bad',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertUnauthorized()
            ->assertJsonPath('message', 'Usuario o clave incorrectos');
    }

    public function test_refreshes_access_token_when_it_is_about_to_expire(): void
    {
        $payload = $this->pipsaSuccessPayload();
        $payload['dataResult']['token'] = $this->jwt(time() - 10);
        $payload['dataResult']['refreshToken'] = 'refresh-1';

        Http::fake([
            '*Auth/refresh' => Http::response([
                'statusResult' => true,
                'dataResult' => [
                    'token' => 'new-access',
                    'refreshToken' => 'refresh-1',
                ],
            ], 200),
            '*8023/api/*/Auth' => Http::response($payload, 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonMissingPath('data.session.token')
            ->assertJsonMissingPath('data.session.refreshToken');

        Http::assertSent(function ($request) {
            return str_ends_with($request->url(), '/Auth/refresh')
                && $request['refreshToken'] === 'refresh-1';
        });
    }

    public function test_me_without_session_is_empty(): void
    {
        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.session', null);
    }

    public function test_logout_clears_session(): void
    {
        Http::fake([
            '*Auth/logout' => Http::response(['message' => 'Sesión cerrada exitosamente'], 200),
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->postJson('/api/auth/logout')->assertOk();

        Http::assertSent(function ($request) {
            return str_ends_with($request->url(), '/Auth/logout')
                && $request->hasHeader('Authorization', 'Bearer secret-token');
        });
        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.session', null);
    }

    public function test_ping_reports_session_without_extending_idle(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->travel(600)->seconds();

        $this->postJson('/api/session/ping')
            ->assertOk()
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.time_elapsed', 600);

        $this->travel(601)->seconds();

        $this->postJson('/api/session/ping')
            ->assertUnauthorized()
            ->assertJsonPath('expired', true);
    }

    public function test_ping_with_touch_extends_idle(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->travel(600)->seconds();

        $this->postJson('/api/session/ping', ['touch' => true])
            ->assertOk()
            ->assertJsonPath('data.valid', true)
            ->assertJsonPath('data.time_elapsed', 0);

        $this->travel(601)->seconds();

        $this->postJson('/api/session/ping')
            ->assertOk()
            ->assertJsonPath('data.valid', true);
    }

    public function test_idle_timeout_expires_session(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->travel(1201)->seconds();

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.session', null)
            ->assertJsonPath('expired', true)
            ->assertJsonPath('message', 'Sesión expirada por inactividad');
    }

    public function test_session_timeout_preference_shortens_idle(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->putJson('/api/session/timeout', ['timeout_minutes' => 1])
            ->assertOk()
            ->assertJsonPath('data.idle_seconds', 60);

        $this->postJson('/api/session/ping')
            ->assertOk()
            ->assertJsonPath('data.idle_seconds', 60);

        $this->travel(61)->seconds();

        $this->postJson('/api/session/ping')
            ->assertUnauthorized()
            ->assertJsonPath('expired', true);
    }

    public function test_session_timeout_rejects_out_of_range(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->putJson('/api/session/timeout', ['timeout_minutes' => 61])->assertUnprocessable();
        $this->putJson('/api/session/timeout', ['timeout_minutes' => 0])->assertUnprocessable();
    }

    public function test_session_timeout_preference_survives_logout(): void
    {
        Http::fake([
            '*Auth/logout' => Http::response(['message' => 'Sesión cerrada exitosamente'], 200),
            '*8023/api/*/Auth' => Http::response($this->pipsaSuccessPayload(), 200),
        ]);

        $credentials = [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ];

        $this->postJson('/api/auth/login', $credentials)->assertOk();

        $this->putJson('/api/session/timeout', ['timeout_minutes' => 1])
            ->assertOk()
            ->assertPlainCookie(CanonicalSessionStore::IDLE_COOKIE, '60');

        $this->postJson('/api/auth/logout')->assertOk();

        $this->withCredentials();
        $this->withUnencryptedCookie(CanonicalSessionStore::IDLE_COOKIE, '60');

        $this->postJson('/api/auth/login', $credentials)->assertOk();

        $this->postJson('/api/session/ping')
            ->assertOk()
            ->assertJsonPath('data.idle_seconds', 60);
    }

    public function test_countries_proxies_catalog(): void
    {
        Http::fake([
            '*/Country/GetByCompany' => Http::response([
                'statusResult' => true,
                'dataResult' => [['countryCode' => 'HN', 'company' => 'Pipsa']],
            ], 200),
        ]);

        $this->getJson('/api/auth/countries')
            ->assertOk()
            ->assertJsonPath('statusResult', true)
            ->assertJsonPath('dataResult.0.countryCode', 'HN');
    }

    public function test_companies_proxies_get_companies(): void
    {
        Http::fake([
            '*8023/api/intercompany/Company/GetCompanies' => Http::response([
                'statusResult' => true,
                'dataResult' => [
                    ['companyName' => 'Procesadora Industrial de Plasticos S.A', 'companyGroup' => 'PI'],
                    ['companyName' => 'Procesadora Manufacturing', 'companyGroup' => 'PIMFG'],
                    ['companyName' => 'Nauffar Germany Doors and Windows S.A.', 'companyGroup' => 'DW'],
                ],
            ], 200),
        ]);

        $this->getJson('/api/auth/companies')
            ->assertOk()
            ->assertJsonPath('statusResult', true)
            ->assertJsonPath('data.0.id', 'PI')
            ->assertJsonPath('data.0.companyGroup', 'PI')
            ->assertJsonPath('data.1.id', 'PIMFG')
            ->assertJsonPath('data.2.id', 'DW')
            ->assertJsonPath('data.2.branding.hero_class', 'nauffar');
    }

    public function test_countries_use_company_group_as_path_code(): void
    {
        Http::fake(function ($request) {
            if (str_contains($request->url(), '/api/PI/Country/GetByCompany')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [[
                        'sapCode' => '3000000',
                        'typeCompany' => 'PI',
                        'applicationId' => 55,
                        'companyProductId' => 104,
                        'countryId' => 'HN',
                        'name' => 'HONDURAS',
                        'currency' => 'HNL',
                    ]],
                ], 200);
            }

            return Http::response(['statusResult' => false], 500);
        });

        $this->getJson('/api/auth/countries?companyGroup=PI')
            ->assertOk()
            ->assertJsonPath('statusResult', true)
            ->assertJsonPath('dataResult.0.sapCode', '3000000')
            ->assertJsonPath('dataResult.0.companyProductId', 104)
            ->assertJsonPath('dataResult.0.currency', 'HNL');
    }

    public function test_countries_for_nauffar_uses_shared_dw_catalog(): void
    {
        Http::fake(function ($request) {
            if (str_contains($request->url(), '192.168.10.81:8023') && str_contains($request->url(), '/api/DW/Country/GetByCompany')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [[
                        'sapCode' => 'NAU',
                        'countryId' => 'NI',
                        'typeCompany' => 'DW',
                        'applicationId' => '2',
                        'name' => 'Nicaragua',
                    ]],
                ], 200);
            }

            return Http::response(['statusResult' => false], 500);
        });

        $this->getJson('/api/auth/countries?companyId=nauffar')
            ->assertOk()
            ->assertJsonPath('statusResult', true)
            ->assertJsonPath('dataResult.0.countryId', 'NI');
    }

    public function test_countries_nauffar_accepts_legacy_envelope_without_pipsa_fields(): void
    {
        Http::fake(function ($request) {
            if (str_contains($request->url(), '/api/DW/Country/GetByCompany')) {
                return Http::response([
                    'isCorrect' => true,
                    'data' => [
                        ['countryId' => 'HN', 'name' => 'Honduras'],
                        ['countryId' => 'NI', 'name' => 'Nicaragua'],
                    ],
                ], 200);
            }

            return Http::response(['statusResult' => false], 500);
        });

        $this->getJson('/api/auth/countries?companyId=nauffar')
            ->assertOk()
            ->assertJsonPath('statusResult', true)
            ->assertJsonPath('dataResult.0.countryId', 'HN')
            ->assertJsonPath('dataResult.1.countryId', 'NI');
    }

    public function test_countries_for_pimfg_uses_own_catalog_path(): void
    {
        Http::fake(function ($request) {
            if (str_contains($request->url(), '/api/PIMFG/Country/GetByCompany')) {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [[
                        'sapCode' => 'MFG',
                        'countryId' => 'HN',
                        'typeCompany' => 'PIMFG',
                        'applicationId' => '1',
                        'name' => 'Honduras',
                    ]],
                ], 200);
            }

            return Http::response(['statusResult' => false], 500);
        });

        $this->getJson('/api/auth/countries?companyId=PIMFG')
            ->assertOk()
            ->assertJsonPath('statusResult', true)
            ->assertJsonPath('dataResult.0.countryId', 'HN');
    }

    public function test_login_pimfg_uses_own_auth_url(): void
    {
        Http::fake(function ($request) {
            if (str_contains($request->url(), '/api/PIMFG/Auth') && $request->method() === 'POST') {
                return Http::response($this->pipsaSuccessPayload(), 200);
            }

            return Http::response(['statusResult' => false], 500);
        });

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa MFG',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
            'companyId' => 'PIMFG',
        ])->assertOk()
            ->assertJsonPath('data.session.userName', 'jperez')
            ->assertJsonPath('data.tenant.id', 'PIMFG')
            ->assertJsonPath('data.tenant.apiCode', 'PIMFG');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/api/PIMFG/Auth')
                && $request['userName'] === 'jperez'
                && $request['domain'] === 'promasa.hn';
        });
    }

    public function test_login_nauffar_uses_pipsa_auth_on_dw_url(): void
    {
        Http::fake(function ($request) {
            if (str_contains($request->url(), '/api/DW/Auth') && $request->method() === 'POST') {
                return Http::response([
                    'statusResult' => true,
                    'dataResult' => [
                        'userName' => 'ana',
                        'employeeCode' => 'E9',
                        'token' => 'secret-token',
                        'menu' => [
                            ['label' => 'Prestamos', 'items' => []],
                        ],
                        'permissions' => [
                            [
                                'permissionId' => 5,
                                'typeId' => 1,
                                'path' => '/prestamos',
                                'active' => true,
                            ],
                        ],
                    ],
                ], 200);
            }

            return Http::response(['statusResult' => false], 500);
        });

        $this->postJson('/api/auth/login', [
            'user' => 'ana',
            'password' => 'secret',
            'company' => 'DW',
            'country' => 'NI',
            'companyCode' => 'NAU',
            'applicationId' => '0',
            'companyId' => 'nauffar',
        ])->assertOk()
            ->assertJsonPath('data.session.userName', 'ana')
            ->assertJsonPath('data.session.company', 'DW')
            ->assertJsonPath('data.session.companyNumber', '103')
            ->assertJsonPath('data.tenant.id', 'nauffar')
            ->assertJsonPath('data.tenant.apiCode', 'DW')
            ->assertJsonPath('data.tenant.name', 'Nauffar Germany Doors And Windows');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '/api/DW/Auth')
                && $request['userName'] === 'ana'
                && $request['countryCode'] === 'NI';
        });
    }

    public function test_login_validation_is_in_spanish(): void
    {
        $this->postJson('/api/auth/login', [
            'company' => 'PI',
            'country' => 'HN',
            'applicationId' => '1',
        ])->assertUnprocessable()
            ->assertJsonPath('message', 'El usuario es obligatorio. (y 1 error más)')
            ->assertJsonPath('errors.password.0', 'La contraseña es obligatoria.');
    }

    public function test_spa_shell_is_served(): void
    {
        $this->get('/')->assertOk()->assertSee('id="root"', false);
        $this->get('/login')->assertOk();
    }
}
