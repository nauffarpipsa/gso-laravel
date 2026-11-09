<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class StoreItemHomologationBulkRequest extends FormRequest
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
            'records.*.id' => ['nullable', 'integer'],
            'records.*.providerCompanyId' => ['required', 'numeric'],
            'records.*.providerItemId' => ['required', 'string', 'max:100'],
            'records.*.buyerCompanyId' => ['required', 'numeric'],
            'records.*.buyerItemId' => ['required', 'string', 'max:100'],
            'records.*.buyerItemDescription' => ['nullable', 'string', 'max:500'],
            'records.*.isActive' => ['nullable', 'boolean'],
        ];
    }
}
