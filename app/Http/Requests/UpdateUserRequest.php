<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateUserRequest extends FormRequest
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
            'roleId' => ['required', 'integer', 'min:1'],
            'roleName' => ['nullable', 'string', 'max:150'],
            'firstName' => ['required', 'string', 'max:150'],
            'lastName' => ['required', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['required', 'email', 'max:255'],
            'buyerCode' => ['nullable', 'string', 'max:100'],
            'supplierCode' => ['nullable', 'string', 'max:100'],
            'status' => ['required', 'boolean'],
            'idApplication' => ['required', 'integer', 'min:1'],
            'companyIds' => ['required', 'array', 'min:1'],
            'companyIds.*' => ['integer', 'min:1'],
            'permissions' => ['nullable', 'array'],
            'permissions.*.permissionId' => ['required', 'integer', 'min:0'],
            'permissions.*.contryCode' => ['required', 'string', 'max:10'],
            'permissions.*.active' => ['nullable', 'boolean'],
        ];
    }
}
