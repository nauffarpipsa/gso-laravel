<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdateRoleRequest extends FormRequest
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
            'description' => ['required', 'string', 'max:100'],
            'active' => ['required', 'boolean'],
            'idApplication' => ['required', 'integer', 'min:1'],
            'companyGroup' => ['nullable', 'string', 'max:150'],
            'detail' => ['required', 'array', 'min:1'],
            'detail.*.permissionId' => ['required', 'integer', 'min:1'],
            'detail.*.key' => ['nullable', 'string'],
            'detail.*.data' => ['nullable', 'string'],
            'detail.*.label' => ['nullable', 'string'],
            'detail.*.icon' => ['nullable', 'string'],
            'detail.*.fatherId' => ['nullable', 'integer'],
            'detail.*.typeId' => ['nullable', 'integer'],
            'detail.*.active' => ['nullable', 'boolean'],
            'detail.*.roleId' => ['nullable', 'integer'],
            'detail.*.positionId' => ['nullable', 'integer'],
            'detail.*.contryCode' => ['nullable', 'string', 'max:10'],
            'detail.*.children' => ['nullable', 'array'],
        ];
    }
}
