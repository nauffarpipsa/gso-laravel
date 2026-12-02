<?php

namespace Tests\Unit;

use App\Http\Integrations\RetryDroppedConnection;
use GuzzleHttp\Client;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Promise\Create;
use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use RuntimeException;
use Tests\TestCase;

class RetryDroppedConnectionTest extends TestCase
{
    public function test_retries_once_when_the_connection_never_opens(): void
    {
        $calls = 0;
        $client = $this->client(function () use (&$calls) {
            $calls++;
            if ($calls === 1) {
                return Create::rejectionFor(new ConnectException(
                    'cURL error 28: Connection timed out',
                    new Request('GET', 'http://192.168.10.81/api/companies'),
                ));
            }

            return Create::promiseFor(new Response(200, [], 'ok'));
        });

        $response = $client->get('http://192.168.10.81/api/companies');

        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $calls);
    }

    public function test_does_not_retry_a_response_that_already_arrived(): void
    {
        $calls = 0;
        $client = $this->client(function () use (&$calls) {
            $calls++;

            return Create::promiseFor(new Response(503, [], 'no'));
        });

        $response = $client->get('http://192.168.10.81/api/companies');

        $this->assertSame(503, $response->getStatusCode());
        $this->assertSame(1, $calls);
    }

    public function test_gives_up_when_the_second_connection_also_fails(): void
    {
        $calls = 0;
        $client = $this->client(function () use (&$calls) {
            $calls++;

            return Create::rejectionFor(new ConnectException(
                'cURL error 28: Connection timed out',
                new Request('GET', 'http://192.168.10.81/api/companies'),
            ));
        });

        try {
            $client->get('http://192.168.10.81/api/companies');
            $this->fail('La segunda caída debía propagarse.');
        } catch (ConnectException) {
            $this->assertSame(2, $calls);
        }
    }

    public function test_does_not_retry_other_failures(): void
    {
        $this->assertFalse(RetryDroppedConnection::shouldRetry(0, new RuntimeException('timeout')));
        $this->assertFalse(RetryDroppedConnection::shouldRetry(1, new ConnectException(
            'cURL error 28',
            new Request('GET', 'http://192.168.10.81/api/companies'),
        )));
    }

    private function client(callable $handler): Client
    {
        $stack = HandlerStack::create($handler);
        $stack->push(RetryDroppedConnection::middleware());

        return new Client(['handler' => $stack, 'http_errors' => false]);
    }
}
