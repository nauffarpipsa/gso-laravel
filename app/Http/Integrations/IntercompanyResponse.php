<?php

namespace App\Http\Integrations;

use App\Intercompany\SolicitudException;
use Illuminate\Http\Client\Response;

/**
 * Sobre de la API .NET: {statusCode, statusResult, dataResult, messageResult}.
 * ProductCost usa {isCorrect, data}. SAP devuelve 4xx con cuerpo útil, por eso no se lanza en el cliente.
 */
final readonly class IntercompanyResponse
{
    /**
     * @param  array<string, mixed>  $body
     */
    public function __construct(
        public int $httpStatus,
        public array $body,
    ) {}

    public static function from(Response $response): self
    {
        $json = $response->json();
        if (is_array($json) && ! array_is_list($json)) {
            return new self($response->status(), $json);
        }
        if (is_array($json)) {
            return new self($response->status(), ['dataResult' => $json]);
        }

        $text = trim($response->body());

        return new self($response->status(), ['messageResult' => $text !== '' ? mb_substr($text, 0, 300) : 'HTTP '.$response->status()]);
    }

    public function ok(): bool
    {
        foreach (['statusResult', 'StatusResult', 'isCorrect'] as $flag) {
            if (array_key_exists($flag, $this->body)) {
                return (bool) $this->body[$flag];
            }
        }

        $code = $this->statusCode();

        return $code >= 200 && $code < 300;
    }

    public function statusCode(): int
    {
        return (int) ($this->body['statusCode'] ?? $this->body['StatusCode'] ?? $this->httpStatus);
    }

    public function data(): mixed
    {
        return $this->body['dataResult'] ?? $this->body['DataResult'] ?? $this->body['data'] ?? null;
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function rows(): array
    {
        $data = $this->data();
        if (! is_array($data) || $data === []) {
            return [];
        }
        if (! array_is_list($data)) {
            return [$data];
        }

        return array_values(array_filter($data, 'is_array'));
    }

    /**
     * @return array<string, mixed>|null
     */
    public function record(): ?array
    {
        $data = $this->data();
        if (! is_array($data) || $data === []) {
            return null;
        }
        if (array_is_list($data)) {
            return is_array($data[0]) ? $data[0] : null;
        }

        return $data;
    }

    public function message(string $fallback = 'Error desconocido'): string
    {
        foreach (['messageResult', 'MessageResult', 'message', 'Message'] as $key) {
            $text = trim((string) (is_scalar($this->body[$key] ?? null) ? $this->body[$key] : ''));
            if ($text !== '') {
                return $text;
            }
        }

        $errors = $this->body['errors'] ?? $this->body['Errors'] ?? null;
        if (is_array($errors)) {
            $parts = [];
            foreach ($errors as $field => $messages) {
                foreach ((array) $messages as $msg) {
                    $text = trim((string) $msg);
                    if ($text !== '') {
                        $parts[] = is_string($field) && $field !== '' ? "{$field}: {$text}" : $text;
                    }
                }
            }
            if ($parts !== []) {
                return implode(' ', $parts);
            }
        }

        $title = trim((string) ($this->body['title'] ?? $this->body['Title'] ?? ''));

        return $title !== '' ? $title : $fallback;
    }

    /**
     * Textos de mensaje y notas (SAP devuelve listas de logs con `note`).
     *
     * @return list<string>
     */
    public function texts(): array
    {
        $texts = [];
        foreach (['messageResult', 'MessageResult', 'message', 'Message'] as $key) {
            $value = $this->body[$key] ?? null;
            if (is_string($value) && trim($value) !== '') {
                $texts[] = trim($value);
            }
        }

        $data = $this->data();
        if (is_string($data) && trim($data) !== '') {
            $texts[] = trim($data);
        } elseif (is_array($data) && array_is_list($data)) {
            foreach ($data as $row) {
                if (is_string($row) && trim($row) !== '') {
                    $texts[] = trim($row);

                    continue;
                }
                foreach (['note', 'Note', 'message', 'Message', 'text'] as $key) {
                    $note = is_array($row) ? trim((string) ($row[$key] ?? '')) : '';
                    if ($note !== '') {
                        $texts[] = $note;
                    }
                }
            }
        } elseif (is_array($data)) {
            $texts[] = (string) json_encode($data, JSON_UNESCAPED_UNICODE);
        }

        return $texts;
    }

    public function orFail(string $context): self
    {
        if (! $this->ok()) {
            throw SolicitudException::upstream($context.': '.$this->message());
        }

        return $this;
    }
}
