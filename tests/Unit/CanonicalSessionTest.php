<?php

namespace Tests\Unit;

use App\Auth\CanonicalSession;
use PHPUnit\Framework\TestCase;

class CanonicalSessionTest extends TestCase
{
    public function test_client_array_omits_token(): void
    {
        $session = new CanonicalSession(
            user: ['userName' => 'jperez', 'token' => 'secret-token', 'password' => 'secret', 'refreshToken' => 'refresh-1'],
            menu: [],
            permissions: [],
            userName: 'jperez',
            employeeCode: null,
            department: null,
            email: null,
            token: 'secret-token',
            context: ['companyNumber' => '104'],
            refreshToken: 'refresh-1',
        );

        $client = $session->toClientArray();
        $this->assertArrayNotHasKey('token', $client);
        $this->assertArrayNotHasKey('refreshToken', $client);
        $this->assertArrayNotHasKey('token', $client['user']);
        $this->assertArrayNotHasKey('password', $client['user']);
        $this->assertArrayNotHasKey('refreshToken', $client['user']);
        $this->assertSame('secret-token', $session->toArray()['token']);
        $this->assertSame('refresh-1', $session->toArray()['refreshToken']);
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
