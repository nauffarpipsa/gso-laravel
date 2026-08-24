# Laravel OOP — Examples (BFF)

Illustrative patterns for `gso-laravel`. Names may not exist yet; match folder conventions from [reference.md](reference.md).

## 1. Thin controller + Form Request + Integration

```php
<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Integrations\IntercompanyClient;
use App\Http\Requests\StoreSolicitudRequest;
use Illuminate\Http\JsonResponse;

final class SolicitudController extends Controller
{
    public function __construct(
        private readonly IntercompanyClient $intercompany,
    ) {}

    public function store(StoreSolicitudRequest $request): JsonResponse
    {
        $result = $this->intercompany->createRequestHeader(
            $request->validated(),
            companyNumber: (string) $request->session()->get('companyNumber'),
        );

        return response()->json(['data' => $result], 201);
    }
}
```

```php
<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

final class StoreSolicitudRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // or check permission path
    }

    /** @return array<string, mixed> */
    public function rules(): array
    {
        return [
            'customerId' => ['required', 'string'],
            'supplierId' => ['required', 'string'],
        ];
    }
}
```

## 2. Integration with tenant URL (no hardcoded IP)

```php
<?php

namespace App\Http\Integrations;

use App\Tenancy\Tenant;
use Illuminate\Http\Client\RequestException;
use Illuminate\Support\Facades\Http;

final class IntercompanyClient
{
    public function __construct(
        private readonly Tenant $tenant,
    ) {}

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, mixed>
     */
    public function createRequestHeader(array $payload, string $companyNumber): array
    {
        $base = $this->tenant->api('intercompany');
        if ($base === '') {
            throw new \RuntimeException('intercompany API no configurada para este tenant');
        }

        $response = Http::baseUrl($base)
            ->acceptJson()
            ->timeout(30)
            ->post('/RequestHeader/Create', [
                ...$payload,
                'companyNumber' => $companyNumber,
            ])
            ->throw();

        /** @var array<string, mixed> */
        return $response->json();
    }
}
```

Bind in `AppServiceProvider` only if you need an interface; otherwise Laravel can auto-resolve the concrete.

## 3. Auth adapter (already in repo)

Both companies use the Pipsa contract (`statusResult` + `dataResult`). `api_code` (`PI`|`DW`) only affects the URL. Inject `PipsaAuthAdapter`; do not add a Nauffar/`isCorrect` adapter.

```php
$body = $adapter->requestBody($context);

if ($adapter->isSuccess($json)) {
    $session = $adapter->toCanonical($json, $context);
}
```

Never parse Auth JSON in the controller.

## 4. Feature test with Http::fake

```php
<?php

namespace Tests\Feature;

use App\Tenancy\Tenant;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

final class SolicitudProxyTest extends TestCase
{
    public function test_store_proxies_to_intercompany(): void
    {
        Http::fake([
            '*/RequestHeader/Create' => Http::response(['id' => 1], 200),
        ]);

        $response = $this->postJson('/api/solicitudes', [
            'customerId' => 'C1',
            'supplierId' => 'S1',
        ]);

        $response->assertCreated();
        Http::assertSent(function ($request) {
            return str_contains($request->url(), 'RequestHeader/Create')
                && $request['customerId'] === 'C1';
        });
    }
}
```

## 5. Unit test for tenant features (no HTTP)

```php
$tenant = Tenant::fromId('nauffar');
$this->assertFalse($tenant->feature('solicitud'));
$this->assertSame('pipsa', $tenant->authContract());
$this->assertSame('DW', $tenant->apiCode());
```

## 6. What NOT to do

```php
// BAD: fat controller
public function store(Request $request)
{
    $ch = curl_init('http://192.168.10.81:8021/api/...');
    // ...
}

// BAD: Eloquent for SAP document
Solicitud::create($request->all());

// BAD: parse Auth JSON in the controller
if (($json['statusResult'] ?? false) === true) { /* ... */ }
```
