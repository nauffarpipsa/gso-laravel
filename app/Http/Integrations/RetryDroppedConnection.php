<?php

namespace App\Http\Integrations;

use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Middleware;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;
use Throwable;

/**
 * Cada request de PHP abre una conexión nueva hacia Auth. A veces el enlace
 * no llega a abrirse; el siguiente intento suele conectar en milisegundos.
 * Un reintento aquí evita que el navegador espere el corte de 10 s y reciba un 503.
 */
final class RetryDroppedConnection
{
    public static function middleware(): callable
    {
        return Middleware::retry(
            static function (int $retries, RequestInterface $request, ?ResponseInterface $response, mixed $exception): bool {
                return self::shouldRetry($retries, $exception instanceof Throwable ? $exception : null);
            },
            static function (): int {
                return 200;
            },
        );
    }

    public static function shouldRetry(int $retries, ?Throwable $exception): bool
    {
        return $retries < 1 && $exception instanceof ConnectException;
    }
}
