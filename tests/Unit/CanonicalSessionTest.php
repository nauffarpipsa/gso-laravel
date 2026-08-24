<?php

namespace Tests\Unit;

use App\Auth\CanonicalSession;
use PHPUnit\Framework\TestCase;

class CanonicalSessionTest extends TestCase
{
    public function test_client_array_omits_token(): void
    {
        $session = new CanonicalSession(
            user: ['userName' => 'jperez', 'token' => 'secret-token'],
            menu: [],
            permissions: [],
            userName: 'jperez',
            employeeCode: null,
            department: null,
            email: null,
            token: 'secret-token',
            context: ['companyNumber' => '104'],
        );

        $client = $session->toClientArray();
        $this->assertArrayNotHasKey('token', $client);
        $this->assertArrayNotHasKey('token', $client['user']);
        $this->assertSame('secret-token', $session->toArray()['token']);
    }

    public function test_from_array_roundtrip(): void
    {
        $original = new CanonicalSession(
            user: ['userName' => 'jperez'],
            menu: [['label' => 'A', 'items' => []]],
            permissions: [],
            userName: 'jperez',
            employeeCode: 'E1',
            department: null,
            email: null,
            token: 'tok',
            context: ['companyNumber' => '104', 'company' => 'Pipsa', 'country' => 'HN', 'companyCode' => 'PIP', 'applicationId' => '1'],
        );

        $restored = CanonicalSession::fromArray($original->toArray());
        $this->assertSame('jperez', $restored->userName);
        $this->assertSame('104', $restored->context['companyNumber']);
        $this->assertSame('tok', $restored->token);
    }
}
