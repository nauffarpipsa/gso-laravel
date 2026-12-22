<?php

namespace App\Http\Requests\Intercompany;

use Illuminate\Foundation\Http\FormRequest;

final class CreatePedidoCompraRequest extends FormRequest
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
            'currency' => ['required', 'string', 'size:3', 'regex:/^[A-Z]{3}$/'],
            'freightUsd' => ['nullable', 'numeric', 'min:0'],
            'exchangeRate' => ['nullable', 'numeric', 'gt:0'],
            'usdExchangeRate' => ['nullable', 'numeric', 'gt:0'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if (is_string($this->currency)) {
            $this->merge(['currency' => strtoupper(trim($this->currency))]);
        }
    }
}
