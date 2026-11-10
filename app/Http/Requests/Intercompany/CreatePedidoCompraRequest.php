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
            'currency' => ['required', 'in:HNL,USD'],
            'freightUsd' => ['required_if:currency,USD', 'nullable', 'numeric', 'min:0'],
        ];
    }
}
