<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateContributionProductBulkRequest extends FormRequest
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
            'records.*.idItem' => ['required', 'integer', 'min:1'],
            'records.*.companySapCode' => ['required', 'numeric'],
            'records.*.country' => ['required', 'string', 'max:10'],
            'records.*.productCode' => ['required', 'string', 'max:100'],
            'records.*.productCodeName' => ['nullable', 'string', 'max:255'],
            'records.*.productContribution' => ['required', 'numeric'],
            'records.*.companySapCodeBuyer' => ['required', 'numeric'],
        ];
    }
}
