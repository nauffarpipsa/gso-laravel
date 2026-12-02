# Laravel OOP — Reference (BFF GSO)

## Mental model

```
Browser (React SPA)
    → routes/api.php + Middleware (auth, idle, can:path)
    → Controller (thin)
    → FormRequest (input)
    → Action / Integration (orchestration + Http)
    → External API (.NET / Nest / SAP)
    → JsonResource or array (output)
```

Laravel owns **session, permissions indexes, tenant config, and proxies**. External services own persistence.

## Directory layout (target)

```
gso-laravel/app/
  Http/
    Controllers/Api/     # *Controller — one module area each
    Middleware/          # Auth session, idle 20m, permission path
    Requests/            # Form Requests
    Resources/           # API Resources (optional)
    Integrations/        # *Client / *Gateway — Http:: wrappers
  Actions/               # Optional single-purpose *Action classes
  Auth/                  # PipsaAuthAdapter, CanonicalSession (exists)
  Tenancy/               # Tenant (exists)
  Providers/AppServiceProvider.php
```

## OOP principles as Laravel uses them

### Single responsibility

- **Controller**: HTTP in/out only.
- **Form Request**: authorize + rules + validated DTO-ish array.
- **Action**: one use-case (`CreateUserAction`).
- **Integration**: one remote system or one `api.php` key (`IntercompanyClient`).
- **Adapter**: Auth JSON → `CanonicalSession` (`PipsaAuthAdapter` only; both tenants).

### Dependency injection

```php
public function __construct(
    private readonly IntercompanyClient $intercompany,
) {}
```

Auth is a single implementation. Bind `PipsaAuthAdapter` (do not add a Nauffar adapter or `match` on `authContract()`):

```php
$this->app->singleton(AuthResponseAdapter::class, PipsaAuthAdapter::class);
```

### Encapsulation

- Keep SAP/XML/JSON mapping private on the Integration or a dedicated Mapper class.
- Expose intent methods: `listHeaders()`, `createPurchaseOrder()`, not `postRaw($url, $body)`.

### Open/closed via contracts

Tenant variants are `api_code` (`PI`/`PIMFG`/`DW`) and feature flags, not a second Auth adapter. Controllers stay closed.

## Naming (Laravel conventions)

| Kind | Pattern | Example |
|------|---------|---------|
| Controller | `{Resource}Controller` | `SolicitudController` |
| Form Request | `{Verb}{Resource}Request` | `StoreSolicitudRequest` |
| Action | `{Verb}{Resource}Action` | `ConfirmSolicitudAction` |
| Integration | `{System}Client` | `PrestamosSapClient` |
| Middleware | descriptive | `EnsureSessionNotIdle` |
| Policy | `{Model}Policy` | only if local Eloquent model |
| Test | `{Subject}Test` | `SolicitudControllerTest` |

Routes: plural nouns REST where possible (`/api/solicitudes`, `/api/users`). Map legacy `?action=` to named methods, not a giant `switch`.

## Config and tenancy

- Active deploy: `APP_TENANT=pipsa|PIMFG|nauffar` → `config/tenancy.php` + `config/tenants/{id}.php` (branding/features/`api_code`).
- Shared API URLs: `config/gso-apis.php`. `{code}` = `PI`|`DW` only on Auth/catalog. Same-host keys are aliases (`api`, `prestamos`, `amortizacion`) without code. Websocket and préstamos stay per-company hosts.
- `.env` overlay (`LOGIN_*`) applies **only** to the active tenant. API URLs live only in `config/gso-apis.php`.
- Feature flags: `tenant()->feature('solicitud')` — hide modules, do not delete code paths blindly.
- Prefer `tenant()->api('intercompany')` at call sites (8021, never 8023; never hardcode IPs).
- Required tenancy values throw (`RuntimeException` / `InvalidArgumentException`) if missing — no silent `pipsa` / `/GSO` / empty URL. Feature flags may default to off.

## Validation and authorization

- **Mutating** endpoints: Form Request always.
- **Reads** with filters: Form Request or dedicated query DTO.
- Screen/button permissions (`typeId` 1/2, `path`): middleware or gate checking session indexes (`permissionPathActive`), same semantics as legacy `PermissionHelper`.
- Do not re-implement Auth login JSON parsing outside `App\Auth\Adapters`.

## HTTP client practices

- Base URL from tenant; path segments as method args.
- Timeouts explicit (match legacy where known, e.g. SAP longer than catalog).
- Map 4xx/5xx to domain exceptions or Json responses with stable `message` keys for the SPA.
- Log remote failures without dumping secrets/tokens.
- `Http::fake()` in tests; assert URL/method/body when the contract matters.

## Sanctum / session

- SPA same-origin cookie auth.
- Idle timeout ~20 minutes (parity with `validar_sesion.php`).
- Logout: invalidate Laravel session **and** legacy GSO bridge / WebSocket close when strangler is active.
- Store canonical session fields: user, menu, permissions, companyNumber, token (see `CanonicalSession`).

## Style

- PHP 8.5+: constructor property promotion, backed enums for closed sets (status codes of *your* API, not SAP enums copied blindly).
- Avoid static god classes; facades OK at controller/Integration edge, inject in deep domain.
- Run Pint before finishing.

## Testing pyramid for this BFF

1. **Unit**: adapters, mappers, PermissionIndexer, Tenant overlay behavior.
2. **Feature**: login, one CRUD proxy per module, permission denied.
3. Avoid hitting real `192.168.x.x` in CI.

## When Laravel docs win

If a habit conflicts with [Laravel 13 documentation](https://laravel.com/docs/13.x), follow the docs (routing, middleware aliases, Form Requests, HTTP client, Sanctum SPA). Project rules above only specialize for BFF + multi-tenant.
