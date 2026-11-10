<?php

namespace App\Http\Integrations;

use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Symfony\Component\HttpFoundation\HeaderUtils;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class DocumentosClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @param  array{countries: string, company: string, approver_user: string, requested_date_initial: string, requested_date_end: string, all_countries: bool, skip: int, limit: int}  $query
     * @return list<array<string, mixed>>
     */
    public function listByDate(array $query): array
    {
        $response = $this->http()
            ->get($this->documentUrl('/document/get_by_date_multi'), [
                'countries' => $query['countries'],
                'all_countries' => $query['all_countries'] ? 'true' : 'false',
                'company' => $query['company'],
                'approver_user' => $query['approver_user'],
                'requested_date_initial' => $query['requested_date_initial'],
                'requested_date_end' => $query['requested_date_end'],
                'skip' => $query['skip'],
                'limit' => $query['limit'],
            ]);

        $this->ensureOk($response, 'No fue posible consultar los documentos');

        $rows = $response->json();
        if (! is_array($rows)) {
            return [];
        }

        if (isset($rows['data']) && is_array($rows['data'])) {
            $rows = $rows['data'];
        }

        $formatted = [];
        foreach ($rows as $doc) {
            if (! is_array($doc)) {
                continue;
            }
            $formatted[] = $this->mapDocument($doc);
        }

        return $formatted;
    }

    /**
     * @return array{success: bool, remote: mixed}
     */
    public function authorize(string $id, string $authorizationType, string $comment, ?string $pathFile): array
    {
        $query = [
            'authorization_type' => $authorizationType,
            'comment' => $comment,
        ];
        if ($pathFile !== null && $pathFile !== '') {
            $query['path_file'] = $pathFile;
        }

        $url = $this->documentUrl('/document/update_autorized/'.rawurlencode($id)).'?'.http_build_query($query);
        $response = $this->http()
            ->withHeaders(['Content-Type' => 'application/json'])
            ->put($url);

        $this->ensureOk($response, 'No fue posible autorizar el documento');

        $remote = $this->decodeBody($response->body());

        return [
            'success' => $this->isRemoteSuccess($remote, 'autorized'),
            'remote' => $remote,
        ];
    }

    /**
     * @return array{success: bool, remote: mixed}
     */
    public function refuse(string $id, string $authorizationType, string $comment): array
    {
        $query = [
            'authorization_type' => $authorizationType,
            'comment' => $comment,
        ];
        $url = $this->documentUrl('/document/update_refused/'.rawurlencode($id)).'?'.http_build_query($query);
        $response = $this->http()
            ->withHeaders(['Content-Type' => 'application/json'])
            ->put($url);

        $this->ensureOk($response, 'No fue posible rechazar el documento');

        $remote = $this->decodeBody($response->body());

        return [
            'success' => $this->isRemoteSuccess($remote, 'refused'),
            'remote' => $remote,
        ];
    }

    /**
     * @return array{success: bool, path_file: string, filename: string, message: string}
     */
    public function uploadPdf(UploadedFile $file, string $documentNumber): array
    {
        $filename = 'File_'.$documentNumber.'.pdf';
        $response = $this->http()
            ->attach('file', $file->get(), $filename)
            ->post($this->documentUrl('/document/uploadfile'));

        $this->ensureOk($response, 'No fue posible subir el PDF');

        $remote = $response->json();
        $path = is_array($remote) ? (string) ($remote['path'] ?? '') : '';
        if ($path === '') {
            throw new RuntimeException('Respuesta inesperada al subir el PDF');
        }

        return [
            'success' => true,
            'path_file' => $path,
            'filename' => basename($path),
            'message' => 'PDF enviado exitosamente a la API',
        ];
    }

    public function streamPdf(string $relativePath): StreamedResponse
    {
        $clean = $this->sanitizePdfPath($relativePath);
        $url = rtrim($this->tenant->api('corporativo_odata'), '/').'/'.$this->encodePath($clean);

        try {
            $response = $this->http()->withOptions(['stream' => true])->get($url);
        } catch (ConnectionException $e) {
            throw new RuntimeException('No fue posible obtener el PDF', 0, $e);
        }

        if ($response->failed()) {
            throw new RuntimeException('No fue posible obtener el PDF');
        }

        $body = $response->toPsrResponse()->getBody();
        $head = $body->read(5);
        if ($head !== '%PDF-') {
            throw new RuntimeException('El archivo solicitado no es un PDF válido');
        }

        return response()->stream(function () use ($body, $head): void {
            echo $head;
            while (! $body->eof()) {
                echo $body->read(8192);
            }
        }, 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => HeaderUtils::makeDisposition(HeaderUtils::DISPOSITION_INLINE, basename($clean)),
            'X-Content-Type-Options' => 'nosniff',
            'Cache-Control' => 'private, no-store',
        ]);
    }

    private function http(): PendingRequest
    {
        return Http::acceptJson()
            ->timeout(60)
            ->connectTimeout(10);
    }

    private function documentUrl(string $path): string
    {
        return rtrim($this->tenant->api('documentos'), '/').$path;
    }

    /**
     * @param  array<string, mixed>  $doc
     * @return array<string, mixed>
     */
    private function mapDocument(array $doc): array
    {
        $details = $doc['authorization_detail'] ?? [];
        $details = is_array($details) ? array_values($details) : [];
        $firstAuth = $details[0] ?? null;
        $first = is_array($firstAuth) ? $firstAuth : [];

        return [
            'id' => $doc['id'] ?? null,
            'branch_country' => $doc['branch_country'] ?? '',
            'requested_date' => $doc['requested_date'] ?? '',
            'number' => $doc['number'] ?? '',
            'client_code' => $doc['client_code'] ?? '',
            'client_name' => $doc['client_name'] ?? '',
            'petitioner' => $doc['petitioner'] ?? '',
            'authorization_detail' => $details,
            'total_amount' => $doc['total_amount'] ?? 0,
            'total_contribution' => $doc['total_contribution'] ?? 0,
            'total_freight' => $doc['total_freight'] ?? 0,
            'total_isv' => $doc['total_isv'] ?? 0,
            'path_file' => is_string($doc['path_file'] ?? null) ? $doc['path_file'] : '',
            'authorization_type' => $first['authorization_type'] ?? null,
            'authorization_description' => $first['authorization_description'] ?? null,
            'autorized' => $first['autorized'] ?? false,
            'refused' => $first['refused'] ?? false,
            'approver_comment' => $first['approver_comment'] ?? null,
        ];
    }

    private function ensureOk(Response $response, string $message): void
    {
        if ($response->successful()) {
            return;
        }

        throw new RuntimeException($message);
    }

    private function decodeBody(string $raw): mixed
    {
        $json = json_decode($raw, true);
        if (json_last_error() === JSON_ERROR_NONE) {
            return $json;
        }

        return trim($raw);
    }

    private function isRemoteSuccess(mixed $remote, string $plain): bool
    {
        if ($remote === $plain) {
            return true;
        }
        if (is_array($remote) && (($remote['success'] ?? false) === true)) {
            return true;
        }

        return false;
    }

    /**
     * Solo rutas relativas ASCII que terminan en .pdf; sin `..`, `%`, `?` ni `#`.
     */
    private function sanitizePdfPath(string $path): string
    {
        $clean = str_replace('\\', '/', trim($path));
        $clean = preg_replace('#^\./#', '', $clean) ?? $clean;
        $clean = ltrim($clean, '/');

        $valid = preg_match('#^[A-Za-z0-9_\-./ ()]+\.pdf$#i', $clean) === 1
            && ! str_contains($clean, '..')
            && ! str_contains($clean, '//');
        if (! $valid) {
            throw new RuntimeException('Ruta de PDF inválida');
        }

        return $clean;
    }

    private function encodePath(string $path): string
    {
        return implode('/', array_map('rawurlencode', explode('/', $path)));
    }
}
