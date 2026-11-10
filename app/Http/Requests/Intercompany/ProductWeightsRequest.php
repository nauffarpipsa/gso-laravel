<?php

namespace App\Http\Requests\Intercompany;

use Illuminate\Foundation\Http\FormRequest;

final class ProductWeightsRequest extends FormRequest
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
            'proveedor' => ['required', 'integer', 'min:1'],
            'productIds' => ['required', 'array', 'min:1', 'max:300'],
            'productIds.*' => ['required', 'string', 'max:60', 'distinct'],
        ];
    }
}
