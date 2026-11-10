<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class UploadDocumentoPdfRequest extends FormRequest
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
            'pdf_file' => ['required', 'file', 'mimes:pdf', 'max:10240'],
            'auth_type' => ['required', 'string', 'max:50'],
            'document_number' => ['required', 'string', 'max:80', 'regex:/^[A-Za-z0-9._-]+$/'],
        ];
    }
}
