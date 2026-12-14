<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateContributionCompanyBulkRequest extends FormRequest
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
            'records.*.idCompany' => ['required', 'integer', 'min:1'],
            'records.*.companySapCode' => ['required', 'numeric'],
            'records.*.companyName' => ['nullable', 'string', 'max:255'],
            'records.*.country' => ['required', 'string', 'max:10'],
            'records.*.companyContribution' => ['required', 'numeric'],
            'records.*.companySapCodeBuyer' => ['required', 'numeric'],
        ];
    }
}
