<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class StoreCompanyCodeMappingBulkRequest extends FormRequest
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
            'records' => ['required', 'array', 'min:1'],
            'records.*.mappingId' => ['nullable', 'integer'],
            'records.*.newCompanyId' => ['required', 'string', 'max:100'],
            'records.*.oldCompanyId' => ['required', 'string', 'max:100'],
            'records.*.newCode' => ['required', 'string', 'max:100'],
            'records.*.oldCode' => ['required', 'string', 'max:100'],
            'records.*.newDescription' => ['nullable', 'string', 'max:500'],
            'records.*.oldDescription' => ['nullable', 'string', 'max:500'],
            'records.*.isActive' => ['nullable', 'boolean'],
        ];
    }
}
