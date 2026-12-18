<?php

namespace App\Http\Requests\Intercompany;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateSolicitudMargenRequest extends FormRequest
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
            'details' => ['required', 'array', 'min:1'],
            'details.*.id' => ['required', 'integer', 'min:1', 'distinct'],
            'details.*.price' => ['required', 'numeric', 'min:0'],
            'details.*.pricePorcentage' => ['required', 'numeric', 'min:0'],
            'details.*.comentario' => ['required', 'string', 'max:500'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'details.*.comentario.required' => 'El comentario es obligatorio en cada línea editada',
        ];
    }
}
