<?php

namespace Tests\Feature;

use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class CompanyCurrencyTest extends TestCase
{
    private function login(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response([
                'statusResult' => true,
                'dataResult' => [
                    'userName' => 'jperez',
                    'token' => 'secret-token',
                    'menu' => [],
                    'permissions' => [],
                ],
            ], 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'PI',
            'country' => 'HN',
            'companyCode' => '104',
            'applicationId' => '1',
        ])->assertOk();
    }

    public function test_session_company_currencies_come_from_company_get(): void
    {
        $this->login();
        Http::fake([
            '*/intercompany/Company/Get*' => Http::response([
                'statusResult' => true,
                'dataResult' => [
                    [
                        'companyId' => 104,
                        'status' => true,
                        'companyGroup' => 'PI',
                        'listCurrencies' => [
                            ['currencyCode' => 'HNL', 'currencyName' => 'Lempira', 'symbol' => 'L', 'isDefault' => true],
                            ['currencyCode' => 'USD', 'currencyName' => 'Dólar', 'symbol' => '$', 'isDefault' => false],
                        ],
                    ],
                    [
                        'companyId' => 105,
                        'status' => true,
                        'companyGroup' => 'PI',
                        'listCurrencies' => [
                            ['currencyCode' => 'GTQ', 'currencyName' => 'Quetzal', 'symbol' => 'Q', 'isDefault' => true],
                        ],
                    ],
                ],
            ], 200),
        ]);

        $this->getJson('/api/catalog/currencies')
            ->assertOk()
            ->assertJsonPath('data.0.currencyCode', 'HNL')
            ->assertJsonPath('data.0.isDefault', true)
            ->assertJsonPath('data.1.currencyCode', 'USD');

        $this->getJson('/api/catalog/currencies?companyId=105')
            ->assertOk()
            ->assertJsonPath('data.0.currencyCode', 'GTQ');
    }

    public function test_currencies_require_a_session(): void
    {
        $this->getJson('/api/catalog/currencies')->assertUnauthorized();
    }
}
