<?php

namespace Tests\Unit;

use App\Auth\Adapters\PipsaAuthAdapter;
use App\Auth\AuthAdapterFactory;
use App\Auth\LoginContext;
use App\Tenancy\Tenant;
use PHPUnit\Framework\TestCase;

class AuthAdaptersTest extends TestCase
{
    public function test_pipsa_success_and_canonical_session(): void
    {
        $adapter = new PipsaAuthAdapter;
        $ctx = new LoginContext(
            user: 'jperez',
            password: 'x',
            countryCode: 'HN',
            company: 'Pipsa',
            companyCode: 'PIP',
            applicationId: '1',
            domain: 'promasa.hn',
            companyNumber: '104',
        );

        $json = [
            'statusResult' => true,
            'dataResult' => [
                'userName' => 'jperez',
                'employeeCode' => 'E1',
                'token' => 'tok',
                'menu' => [['label' => 'Import/Export', 'items' => []]],
                'permissions' => [
                    [
                        'permissionId' => 10,
                        'typeId' => 1,
                        'path' => '/solicitud',
                        'active' => true,
                    ],
                    [
                        'permissionId' => 11,
                        'typeId' => 2,
                        'fatherId' => 10,
                        'path' => 'btn_add',
                        'active' => true,
                    ],
                ],
            ],
        ];

        $this->assertTrue($adapter->isSuccess($json));
        $this->assertSame('domain', array_key_first($adapter->requestBody($ctx)));
        $session = $adapter->toCanonical($json, $ctx);
        $this->assertSame('jperez', $session->userName);
        $this->assertSame('104', $session->context['companyNumber']);
        $this->assertTrue($session->permissionPathActive['/solicitud']);
        $this->assertCount(1, $session->permissionButtonsByFatherId['10']);
    }

    public function test_pipsa_rejects_legacy_payload(): void
    {
        $adapter = new PipsaAuthAdapter;
        $this->assertFalse($adapter->isSuccess([
            'isCorrect' => true,
            'data' => ['user' => ['userName' => 'a']],
        ]));
    }

    public function test_factory_uses_pipsa_adapter_for_both_companies(): void
    {
        $pipsa = new Tenant('pipsa', ['auth' => ['contract' => 'pipsa']]);
        $nauffar = new Tenant('nauffar', ['auth' => ['contract' => 'pipsa']]);

        $this->assertInstanceOf(PipsaAuthAdapter::class, AuthAdapterFactory::forTenant($pipsa));
        $this->assertInstanceOf(PipsaAuthAdapter::class, AuthAdapterFactory::forTenant($nauffar));

        $pimfg = new Tenant('PIMFG', ['auth' => ['contract' => 'pipsa']]);
        $this->assertInstanceOf(PipsaAuthAdapter::class, AuthAdapterFactory::forTenant($pimfg));
    }
}
