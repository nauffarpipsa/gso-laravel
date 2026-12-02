<?php

namespace Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class DocumentosControllerTest extends TestCase
{
    /**
     * @return array<string, mixed>
     */
    private function loginPayload(): array
    {
        return [
            'statusResult' => true,
            'dataResult' => [
                'userName' => 'jperez',
                'employeeCode' => 'E1',
                'token' => 'secret-token',
                'menu' => [
                    [
                        'label' => 'Aprobador',
                        'items' => [
                            ['label' => 'Documentos', 'routerLink' => '/documentos'],
                        ],
                    ],
                ],
                'permissions' => [
                    [
                        'permissionId' => 20,
                        'typeId' => 1,
                        'path' => '/documentos',
                        'active' => true,
                    ],
                ],
            ],
        ];
    }

    private function login(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response($this->loginPayload(), 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();
    }

    public function test_login_menu_includes_documentos_spa_view(): void
    {
        $this->login();

        $this->getJson('/api/auth/me')
            ->assertOk()
            ->assertJsonPath('data.session.menu.0.items.0.label', 'Documentos')
            ->assertJsonPath('data.session.menu.0.items.0.routerLink', '/documentos');
    }

    public function test_index_proxies_documentos_api(): void
    {
        $this->login();
        Http::fake([
            '*8002/document/get_by_date_multi*' => Http::response([
                [
                    'id' => '99',
                    'branch_country' => 'HN/SPS',
                    'requested_date' => '2026-09-07',
                    'number' => 'DOC-1',
                    'client_code' => 'C1',
                    'client_name' => 'Cliente',
                    'petitioner' => 'Ana',
                    'authorization_detail' => [
                        [
                            'authorization_type' => 1,
                            'authorization_description' => 'Precio',
                            'autorized' => false,
                            'refused' => false,
                            'products_detail' => [],
                        ],
                    ],
                    'total_amount' => 10,
                    'path_file' => '',
                ],
            ], 200),
        ]);

        $this->getJson('/api/documentos?requested_date_initial=2026-09-07&requested_date_end=2026-09-07&limit=1000')
            ->assertOk()
            ->assertJsonPath('data.0.number', 'DOC-1')
            ->assertJsonPath('data.0.authorization_description', 'Precio');

        Http::assertSent(function ($request) {
            return str_contains($request->url(), '8002/document/get_by_date_multi')
                && $request['countries'] === 'HN'
                && $request['company'] === 'PI'
                && $request['approver_user'] === 'jperez'
                && $request['all_countries'] === 'false';
        });
    }

    public function test_authorize_proxies_put(): void
    {
        $this->login();
        Http::fake([
            '*8002/document/update_autorized/*' => Http::response('autorized', 200),
        ]);

        $this->putJson('/api/documentos/99/authorize', [
            'authorization_type' => '1',
            'comment' => 'Autorizado por GSO',
        ])->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_refuse_requires_comment(): void
    {
        $this->login();

        $this->putJson('/api/documentos/99/refuse', [
            'authorization_type' => '1',
        ])->assertUnprocessable();
    }

    public function test_upload_pdf_proxies_multipart(): void
    {
        $this->login();
        Http::fake([
            '*8002/document/uploadfile' => Http::response(['path' => './files/File_DOC-1.pdf'], 200),
        ]);

        $file = UploadedFile::fake()->create('doc.pdf', 120, 'application/pdf');

        $this->post('/api/documentos/99/pdf', [
            'pdf_file' => $file,
            'auth_type' => '4',
            'document_number' => 'DOC-1',
        ], ['Accept' => 'application/json'])
            ->assertOk()
            ->assertJsonPath('data.path_file', './files/File_DOC-1.pdf')
            ->assertJsonPath('success', true);
    }

    public function test_pdf_streams_with_forced_pdf_headers(): void
    {
        $this->login();
        Http::fake([
            '*3002/Corporativo/files/File_DOC-1.pdf' => Http::response('%PDF-1.7 contenido', 200, ['Content-Type' => 'text/html']),
        ]);

        $response = $this->get('/api/documentos/pdf?path='.urlencode('./files/File_DOC-1.pdf'));

        $response->assertOk()
            ->assertHeader('Content-Type', 'application/pdf')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
        $this->assertStringContainsString('inline', (string) $response->headers->get('Content-Disposition'));
        $this->assertSame('%PDF-1.7 contenido', $response->streamedContent());
    }

    public function test_pdf_rejects_non_pdf_body(): void
    {
        $this->login();
        Http::fake([
            '*3002/Corporativo/files/File_DOC-1.pdf' => Http::response('<html><script>alert(1)</script>', 200),
        ]);

        $this->getJson('/api/documentos/pdf?path='.urlencode('files/File_DOC-1.pdf'))
            ->assertUnprocessable();
    }

    /**
     * @return array<string, array{string}>
     */
    public static function invalidPdfPaths(): array
    {
        return [
            'traversal' => ['../secret.pdf'],
            'traversal embebido' => ['files/../../secret.pdf'],
            'doble codificado' => ['files/%2e%2e/secret.pdf'],
            'no pdf' => ['files/config.php'],
            'query' => ['files/a.pdf?x=1'],
            'fragmento' => ['files/a.pdf#x'],
            'doble barra' => ['files//a.pdf'],
        ];
    }

    #[DataProvider('invalidPdfPaths')]
    public function test_pdf_rejects_invalid_paths(string $path): void
    {
        $this->login();
        Http::fake();

        $this->getJson('/api/documentos/pdf?path='.urlencode($path))->assertUnprocessable();

        Http::assertNothingSent();
    }

    public function test_upload_pdf_rejects_unsafe_document_number(): void
    {
        $this->login();
        Http::fake();

        $this->post('/api/documentos/99/pdf', [
            'pdf_file' => UploadedFile::fake()->create('doc.pdf', 120, 'application/pdf'),
            'auth_type' => '4',
            'document_number' => '../../x',
        ], ['Accept' => 'application/json'])->assertUnprocessable();
    }

    public function test_index_requires_session(): void
    {
        $this->getJson('/api/documentos')->assertUnauthorized();
    }

    public function test_index_forbidden_without_documentos_view(): void
    {
        Http::fake([
            '*8023/api/*/Auth' => Http::response([
                'statusResult' => true,
                'dataResult' => [
                    'userName' => 'jperez',
                    'employeeCode' => 'E1',
                    'token' => 'secret-token',
                    'menu' => [
                        ['label' => 'Prestamos', 'items' => []],
                    ],
                    'permissions' => [
                        [
                            'permissionId' => 5,
                            'typeId' => 1,
                            'path' => '/prestamos',
                            'active' => true,
                        ],
                    ],
                ],
            ], 200),
        ]);

        $this->postJson('/api/auth/login', [
            'user' => 'jperez',
            'password' => 'secret',
            'company' => 'Pipsa',
            'country' => 'HN',
            'companyCode' => 'PIP',
            'applicationId' => '1',
        ])->assertOk();

        $this->getJson('/api/documentos')->assertForbidden();
    }
}
