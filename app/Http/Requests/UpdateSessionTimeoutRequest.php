<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateSessionTimeoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'timeout_minutes' => ['required', 'integer', 'min:1', 'max:60'],
        ];
    }

    public function timeoutSeconds(): int
    {
        return (int) $this->validated('timeout_minutes') * 60;
    }
}
