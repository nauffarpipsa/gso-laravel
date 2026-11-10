<?php

namespace App\Intercompany;

use Illuminate\Http\JsonResponse;
use RuntimeException;
use Throwable;

/**
 * Error de negocio o de upstream del módulo; Laravel lo renderiza como JSON con su status.
 */
final class SolicitudException extends RuntimeException
{
    /**
     * @param  array<string, mixed>  $extra
     */
    public function __construct(
        string $message,
        public readonly int $status = 422,
        public readonly array $extra = [],
        ?Throwable $previous = null,
    ) {
        parent::__construct($message, 0, $previous);
    }

    public static function upstream(string $message, ?Throwable $previous = null): self
    {
        return new self($message, 502, [], $previous);
    }

    public static function notFound(string $message = 'No se encontró la solicitud indicada'): self
    {
        return new self($message, 404);
    }

    public function render(): JsonResponse
    {
        return response()->json(['message' => $this->getMessage(), ...$this->extra], $this->status);
    }
}
