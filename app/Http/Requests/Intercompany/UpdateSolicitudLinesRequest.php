<?php

namespace App\Http\Requests\Intercompany;

use Illuminate\Foundation\Http\FormRequest;

/**
 * Confirmar (`...confirmar`, exige invSapcode y cantidades) o reasignar lotes (`...lotes`).
 */
final class UpdateSolicitudLinesRequest extends FormRequest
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
        $confirming = $this->routeIs('intercompany.solicitudes.confirmar');

        return [
            'invSapcode' => [$confirming ? 'required' : 'prohibited', 'string', 'max:30'],
            'details' => ['required', 'array', 'min:1'],
            'details.*.id' => ['required', 'integer', 'min:1'],
            'details.*.quantityConfirmed' => [$confirming ? 'required' : 'nullable', 'numeric', 'min:0'],
            'details.*.lotes' => ['present', 'array'],
            'details.*.lotes.*.id' => ['nullable', 'integer', 'min:0'],
            'details.*.lotes.*.lote' => ['nullable', 'string', 'max:80'],
            'details.*.lotes.*.quantity' => ['required', 'numeric', 'gt:0'],
        ];
    }
}
