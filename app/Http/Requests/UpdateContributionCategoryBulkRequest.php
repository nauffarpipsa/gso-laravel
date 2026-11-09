<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateContributionCategoryBulkRequest extends FormRequest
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
            'records.*.categoryCode' => ['required', 'string', 'max:100'],
            'records.*.categoryCodeName' => ['nullable', 'string', 'max:255'],
            'records.*.categoryContribution' => ['required', 'numeric'],
            'records.*.companySapCodeBuyer' => ['required', 'numeric'],
        ];
    }
}
