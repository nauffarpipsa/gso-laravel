# gso-laravel — Agent instructions

BFF Laravel 13 + SPA React 19 del GSO. App canónica: `C:\wamp64\www\laravel\gso-laravel`.
No confundir con `www\laravel\GSO` ni con la copia `CorporativoPipsa\gso-laravel`.

## Engram

Después de cambios importantes, sigue `engram-persist`. `project`: `gso-laravel`.
Memorias de arquitectura/auth del legado viven también en Engram `CorporativoPipsa`.

## Skills

| Skill | Cuándo |
|-------|--------|
| `laravel-oop-practices` | PHP BFF (controllers, integrations, tenants, Sanctum) |
| `react-19-practices` | SPA en `resources/js` |
| `github-publish` | Publicar a GitHub (solo si el usuario lo pide) |
| `engram-persist` | Decisiones, contratos, bugs no obvios |

## Stack

- Un deploy = `APP_TENANT` (`pipsa` \| `PIMFG` \| `nauffar`). Auth unificado a `CanonicalSession` (contrato Pipsa). Login elige compañía; `{code}` de Auth es `PI`, `PIMFG` o `DW`.
- URLs en `config/gso-apis.php`. `{code}` (`PI` \| `DW`) solo en Auth/catálogo. El resto es host sin code; alias si la URL es la misma.
- Websocket de sesiones y módulo de préstamos siguen con host distinto.
- Laravel no persiste negocio: proxy HTTP a APIs .NET/Nest/SAP.
- El navegador solo llama `/api/*`. El token del Auth API no se envía al SPA.
- Idle 20 min (`config/gso.php`), paridad con `validar_sesion.php`.
- Menú mixto: rutas SPA + enlaces a `tenant.legacyBasePath`.
- Migración **un módulo por sesión** (rama `dev`): ver `docs/migration.md`. No saturar un chat con el backlog.
- SPA React: **arquitectura de pantallas** (`resources/js/screens/{nombre}/`). Una carpeta por pantalla; lo privado no se comparte.
- No publicar a GitHub hasta que lo pidan.

## Auth API (BFF)

- `GET /api/auth/bootstrap` — branding/features del tenant
- `GET /api/auth/countries` — catálogo `Country/GetByCompany`
- `POST /api/auth/login` — adapter Pipsa + sesión
- `GET /api/auth/me` · `POST /api/auth/logout` · `POST /api/session/ping`
