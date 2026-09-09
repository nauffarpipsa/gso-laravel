<?php

namespace App\Http\Controllers\Api;

use App\Auth\CanonicalSession;
use App\Auth\CanonicalSessionStore;
use App\Auth\ScreenGate;
use App\Http\Controllers\Controller;
use App\Http\Integrations\DocumentosClient;
use App\Http\Requests\AuthorizeDocumentoRequest;
use App\Http\Requests\ListDocumentosRequest;
use App\Http\Requests\RefuseDocumentoRequest;
use App\Http\Requests\UploadDocumentoPdfRequest;
use App\Tenancy\Tenant;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;

final class DocumentosController extends Controller
{
    public function __construct(
        private readonly Tenant $tenant,
        private readonly CanonicalSessionStore $store,
        private readonly DocumentosClient $documentos,
    ) {}

    public function index(ListDocumentosRequest $request): JsonResponse
    {
        $this->ensureFeature();
        $session = $this->requireScreen();
        $filters = $request->filters();
        $country = (string) ($session->context['country'] ?? '');
        $company = (string) ($session->context['company'] ?? '');
        $approver = $session->userName;

        if ($country === '' || $company === '' || $approver === '') {
            return response()->json(['data' => []]);
        }

        try {
            $rows = $this->documentos->listByDate([
                'countries' => $country,
                'company' => $company,
                'approver_user' => $approver,
                'requested_date_initial' => $filters['requested_date_initial'],
                'requested_date_end' => $filters['requested_date_end'],
                'all_countries' => $filters['all_countries'],
                'skip' => $filters['skip'],
                'limit' => $filters['limit'],
            ]);
        } catch (ConnectionException|RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        return response()->json(['data' => $rows]);
    }

    public function authorizeDocument(AuthorizeDocumentoRequest $request, string $id): JsonResponse
    {
        $this->ensureFeature();
        $this->requireScreen();
        $payload = $request->validated();

        try {
            $result = $this->documentos->authorize(
                $id,
                (string) $payload['authorization_type'],
                (string) $payload['comment'],
                isset($payload['path_file']) ? (string) $payload['path_file'] : null,
            );
        } catch (ConnectionException|RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        if (! $result['success']) {
            $remote = $result['remote'];
            $message = is_array($remote)
                ? (string) ($remote['message'] ?? $remote['error'] ?? 'Error al autorizar el documento')
                : 'Error al autorizar el documento';

            return response()->json(['message' => $message, 'success' => false], 422);
        }

        return response()->json(['data' => $result, 'success' => true]);
    }

    public function refuse(RefuseDocumentoRequest $request, string $id): JsonResponse
    {
        $this->ensureFeature();
        $this->requireScreen();
        $payload = $request->validated();

        try {
            $result = $this->documentos->refuse(
                $id,
                (string) $payload['authorization_type'],
                (string) $payload['comment'],
            );
        } catch (ConnectionException|RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        if (! $result['success']) {
            return response()->json(['message' => 'Error al rechazar el documento', 'success' => false], 422);
        }

        return response()->json(['data' => $result, 'success' => true]);
    }

    public function uploadPdf(UploadDocumentoPdfRequest $request, string $id): JsonResponse
    {
        $this->ensureFeature();
        $this->requireScreen();
        $file = $request->file('pdf_file');
        if ($file === null) {
            return response()->json(['message' => 'No se recibió ningún archivo'], 422);
        }

        try {
            $result = $this->documentos->uploadPdf($file, (string) $request->validated('document_number'));
        } catch (ConnectionException|RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 502);
        }

        return response()->json(['data' => $result, 'success' => true]);
    }

    public function pdf(Request $request): StreamedResponse|JsonResponse
    {
        $this->ensureFeature();
        $this->requireScreen();
        $path = trim((string) $request->query('path', ''));
        if ($path === '') {
            return response()->json(['message' => 'Ruta de PDF requerida'], 422);
        }

        try {
            return $this->documentos->streamPdf($path);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }
    }

    private function ensureFeature(): void
    {
        if (! $this->tenant->feature('autorizaciones')) {
            abort(404);
        }
    }

    private function requireScreen(): CanonicalSession
    {
        $session = $this->requireSession();
        if (! ScreenGate::allows($session, '/documentos')) {
            abort(403, 'No tiene permiso para esta vista');
        }

        return $session;
    }

    private function requireSession(): CanonicalSession
    {
        $session = $this->store->get();
        if ($session === null) {
            abort(401);
        }

        return $session;
    }
}
