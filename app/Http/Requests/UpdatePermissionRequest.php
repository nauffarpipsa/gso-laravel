<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UpdatePermissionRequest extends FormRequest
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
            'permissionId' => ['required', 'integer', 'min:1'],
            'path' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:255'],
            'icon' => ['nullable', 'string', 'max:100'],
            'fatherId' => ['nullable', 'integer', 'min:0'],
            'typeId' => ['required', 'integer', 'min:1'],
            'active' => ['required', 'boolean'],
            'position' => ['nullable', 'integer', 'min:0'],
            'contryCode' => ['nullable', 'string', 'max:10'],
        ];
    }
}
