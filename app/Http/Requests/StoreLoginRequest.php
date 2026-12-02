<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\Validator;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Http\Exceptions\HttpResponseException;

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
            'companyId' => ['nullable', 'string', 'max:50'],
            'companyProductId' => ['nullable'],
            'companyNumber' => ['nullable', 'string', 'max:50'],
            'currency' => ['nullable', 'string', 'max:20'],
            'countryName' => ['nullable', 'string', 'max:150'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'user.required' => 'El usuario es obligatorio.',
            'password.required' => 'La contraseña es obligatoria.',
            'company.required' => 'La compañía es obligatoria.',
            'country.required' => 'El país es obligatorio.',
            'applicationId.required' => 'El país no tiene una aplicación válida.',
        ];
    }

    protected function failedValidation(Validator $validator): void
    {
        $errors = $validator->errors()->all();
        $message = $errors[0] ?? 'Revisa los datos del inicio de sesión.';
        $extra = count($errors) - 1;
        if ($extra === 1) {
            $message .= ' (y 1 error más)';
        } elseif ($extra > 1) {
            $message .= " (y {$extra} errores más)";
        }

        throw new HttpResponseException(response()->json([
            'message' => $message,
            'errors' => $validator->errors(),
        ], 422));
    }

    /**
     * @return array{user: string, password: string, company: string, country: string, companyCode: string, applicationId: string, companyId: string, companyProductId: string, companyNumber: string, currency: string, countryName: string}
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
            'companyProductId' => trim((string) ($this->validated('companyProductId') ?? '')),
            'companyNumber' => (string) ($this->validated('companyNumber') ?? ''),
            'currency' => (string) ($this->validated('currency') ?? ''),
            'countryName' => (string) ($this->validated('countryName') ?? ''),
        ];
    }
}
