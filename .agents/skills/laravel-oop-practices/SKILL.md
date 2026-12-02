---
name: laravel-oop-practices
description: >
  Laravel 13 OOP and BFF best practices for CorporativoPipsa/gso-laravel: thin controllers,
  DI, Form Requests, Http Integrations, tenant-aware config, Sanctum, Pint, and Http::fake tests.
  Trigger: Writing or reviewing Laravel code in gso-laravel; controllers, middleware, Form Requests,
  Http clients, Sanctum, Feature/Unit tests; or when the user mentions Laravel, BFF, proxy API,
  or buenas prácticas Laravel.
license: MIT
metadata:
  author: corporativo-pipsa
  version: "1.0"
---

# Laravel OOP Practices (BFF GSO)

Apply this skill whenever you write or review PHP in `gso-laravel/`. Laravel is a **BFF**: orchestrate
external APIs (.NET/Nest/SAP). Do **not** invent Eloquent models for business data.

Read [reference.md](reference.md) for layering/naming detail. Read [examples.md](examples.md) for
copy-paste patterns.

## When to Use

- New or changed Controllers, Middleware, Form Requests, Actions, Integrations
- Wiring `Tenant`, Auth adapters, Sanctum, or `/api/*` routes
- Feature/Unit tests that hit HTTP or adapters
- Code review / refactor of fat PHP proxies from legacy GSO

Do **not** use this skill for React/SPA work (use `react-19-practices`) or Engram persistence
(use `engram-persist`).

## Critical Rules

1. **Thin controllers** — validate via Form Request, call one Action/Integration, return JSON/Resource. No cURL, no business branching beyond HTTP status mapping.
2. **Constructor / method injection** — never `new` collaborators in controllers. Bind interfaces in `AppServiceProvider` (same pattern as `Tenant` / `AuthResponseAdapter`).
3. **Integrations own HTTP** — classes under `app/Http/Integrations/` use `Http::` with timeouts; URLs from `tenant()->api(...)` (`config/gso-apis.php`), never hardcode IPs in controllers.
4. **No business Eloquent** — SQLite/local DB only for sessions/cache/jobs. Domain data stays in external APIs.
5. **Auth unificado** — un solo `PipsaAuthAdapter`. URLs desde `config/gso-apis.php` + `tenant()->apiCode()` (`PI`/`PIMFG`/`DW`); never hardcode `/api/PI` in controllers.
6. **Tenancy fail-fast** — required tenant fields (`APP_TENANT`, `api_code`, `auth.contract`, API URLs) throw if missing. No silent default to `pipsa` / `''`. Feature flags may default off.
7. **PSR-12 + Pint + PHP 8.5** — typed properties, `readonly` value objects where useful, return types everywhere. Runtime: 8.5.13 (WAMP `php-8.5.13`) until 8.5 security EOL. Do not move to 8.6 until Laravel 13 lists it.
8. **Tests** — Feature: route + `Http::fake`. Unit: adapters/indexers without bootstrapping HTTP. Mirror [`tests/Unit/AuthAdaptersTest.php`](../../../gso-laravel/tests/Unit/AuthAdaptersTest.php).
9. **Secrets** — only `.env`; license keys and tokens never committed. Persist durable decisions with `engram-persist` (no secrets).

## Checklist before finishing a Laravel change

```
[ ] Controller < 30 lines of logic; no raw Http:: in controller if Integration exists
[ ] Form Request for mutating endpoints
[ ] URLs from tenant/config, not literals
[ ] Interface bound if multiple implementations
[ ] Feature or Unit test covers happy path + one failure
[ ] Pint-clean / PSR-12
[ ] Engram SAVE only if architecture/contract decision (not trivia)
```

## Anti-patterns (reject)

| Anti-pattern | Do instead |
|--------------|------------|
| Fat controller with SAP payload building | Action + Integration |
| `mysqli`/`curl_*` in Laravel | `Http::` Integration |
| Eloquent “por si acaso” for solicitud/préstamos | Proxy API |
| Enlace del menú al GSO PHP | `routerLink` de Auth |
| Parse Auth JSON in a controller | `PipsaAuthAdapter` (contrato único Pipsa) |
| Business rules only in React | Keep orchestration in BFF |
| `config('tenancy.id', 'pipsa')` or invent `/GSO` / empty API URL | `throw` naming the missing `.env` / `config/tenants/{id}.php` / `gso-apis` key |

## Resources

- **Reference**: [reference.md](reference.md)
- **Examples**: [examples.md](examples.md)
- **Official**: [Laravel 13 docs](https://laravel.com/docs/13.x) (HTTP Client, Validation, Sanctum, Routing)
- **Tenancy already in repo**: `gso-laravel/config/tenants/`, `App\Tenancy\Tenant`, `App\Auth\*`
