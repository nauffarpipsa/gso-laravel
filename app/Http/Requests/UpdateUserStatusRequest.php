<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateUserStatusRequest extends FormRequest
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
            'status' => ['required', 'boolean'],
            'idApplication' => ['required', 'integer', 'min:1'],
            'roleId' => ['required', 'integer', 'min:0'],
            'roleName' => ['nullable', 'string', 'max:150'],
            'firstName' => ['required', 'string', 'max:150'],
            'lastName' => ['required', 'string', 'max:150'],
            'phone' => ['nullable', 'string', 'max:50'],
            'email' => ['nullable', 'string', 'max:255'],
            'buyerCode' => ['nullable', 'string', 'max:100'],
            'supplierCode' => ['nullable', 'string', 'max:100'],
        ];
    }
}
