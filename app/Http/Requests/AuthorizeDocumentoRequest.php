<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class AuthorizeDocumentoRequest extends FormRequest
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
            'authorization_type' => ['required', 'string', 'max:50'],
            'comment' => ['required', 'string', 'max:2000'],
            'path_file' => ['nullable', 'string', 'max:500'],
        ];
    }
}
