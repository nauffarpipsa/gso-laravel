<?php

namespace App\Http\Requests\Intercompany;

use Illuminate\Foundation\Http\FormRequest;

final class ReserveLotRequest extends FormRequest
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
            'articulo' => ['required', 'string', 'max:60'],
            'lote' => ['nullable', 'string', 'max:80'],
            'cantidad' => ['required', 'integer', 'min:1'],
            'disponible' => ['required', 'integer', 'min:0'],
        ];
    }
}
