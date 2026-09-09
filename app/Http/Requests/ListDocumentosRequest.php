<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class ListDocumentosRequest extends FormRequest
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
            'requested_date_initial' => ['nullable', 'date'],
            'requested_date_end' => ['nullable', 'date'],
            'all_countries' => ['sometimes', 'boolean'],
            'skip' => ['sometimes', 'integer', 'min:0'],
            'limit' => ['sometimes', 'integer', 'min:1', 'max:2000'],
        ];
    }

    protected function prepareForValidation(): void
    {
        if ($this->has('all_countries')) {
            $this->merge([
                'all_countries' => filter_var($this->query('all_countries'), FILTER_VALIDATE_BOOLEAN),
            ]);
        }
    }

    /**
     * @return array{requested_date_initial: string, requested_date_end: string, all_countries: bool, skip: int, limit: int}
     */
    public function filters(): array
    {
        $validated = $this->validated();

        return [
            'requested_date_initial' => (string) ($validated['requested_date_initial'] ?? ''),
            'requested_date_end' => (string) ($validated['requested_date_end'] ?? ''),
            'all_countries' => (bool) ($validated['all_countries'] ?? false),
            'skip' => (int) ($validated['skip'] ?? 0),
            'limit' => (int) ($validated['limit'] ?? 10),
        ];
    }
}
