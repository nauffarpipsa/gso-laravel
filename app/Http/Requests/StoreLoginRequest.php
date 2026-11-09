<?php

namespace App\Http\Requests;

use App\Tenancy\CompanyDirectory;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

final class StoreLoginRequest extends FormRequest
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
            'user' => ['required', 'string', 'max:150'],
            'password' => ['required', 'string'],
            'company' => ['required', 'string', 'max:150'],
            'country' => ['required', 'string', 'max:10'],
            'companyCode' => ['nullable', 'string', 'max:50'],
            'applicationId' => ['required'],
            'companyId' => ['nullable', 'string', Rule::in(app(CompanyDirectory::class)->ids())],
            'companyNumber' => ['nullable', 'string', 'max:50'],
        ];
    }

    /**
     * @return array{user: string, password: string, company: string, country: string, companyCode: string, applicationId: string, companyId: string, companyNumber: string}
     */
    public function credentials(): array
    {
        return [
            'user' => (string) $this->validated('user'),
            'password' => (string) $this->validated('password'),
            'company' => (string) $this->validated('company'),
            'country' => (string) $this->validated('country'),
            'companyCode' => (string) ($this->validated('companyCode') ?? ''),
            'applicationId' => (string) $this->validated('applicationId'),
            'companyId' => (string) ($this->validated('companyId') ?? ''),
            'companyNumber' => (string) ($this->validated('companyNumber') ?? ''),
        ];
    }
}
