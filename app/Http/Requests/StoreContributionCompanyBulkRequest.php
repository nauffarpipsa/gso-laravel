<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class StoreContributionCompanyBulkRequest extends FormRequest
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
            'records.*.idCompany' => ['nullable', 'integer'],
            'records.*.companySapCode' => ['required', 'numeric'],
            'records.*.companyName' => ['nullable', 'string', 'max:255'],
            'records.*.country' => ['required', 'string', 'max:10'],
            'records.*.companyContribution' => ['required', 'numeric'],
            'records.*.companySapCodeBuyer' => ['required', 'numeric'],
        ];
    }
}
