# gso-laravel

BFF Laravel 13 + SPA React 19 del GSO (Pipsa / Pipsa MFG / Nauffar). Laravel no persiste negocio: hace de proxy HTTP hacia APIs .NET/Nest/SAP. El navegador solo llama `/api/*`.

No es el GSO legado (`CorporativoPipsa/GSO` ni `www/laravel/GSO`). App canónica en esta máquina: `C:\wamp64\www\laravel\gso-laravel`.

## Requisitos

- PHP 8.3+
- Composer
- Node.js 20+ (npm)
- WAMP u otro PHP local con DocumentRoot en `public/`

## Instalación

```bash
git clone <url-del-repo> gso-laravel
cd gso-laravel
composer install
copy .env.example .env
php artisan key:generate
php artisan migrate
npm ci
npm run build
```

Desarrollo del SPA: `composer run dev` (o `php artisan serve` + `npm run dev`). En WAMP, si no corre Vite, usa `npm run build`; el PHP sirve `public/build`.

## Tenant y APIs

Un deploy = un `APP_TENANT` (`pipsa`, `PIMFG` o `nauffar`) en `.env`. El login lista las tres compañías; Auth usa `{code}` `PI`, `PIMFG` o `DW`.

Las URLs de `config/gso-apis.php` son **valores por defecto de LAN** (`192.168.*`). En cada sitio se pueden overlay con `GSO_API_*` en `.env`. `{code}` (`PI` | `PIMFG` | `DW`) solo aplica a Auth/catálogo.

- Idle de sesión: 20 min (`config/gso.php`)
- Licencia Syncfusion: `VITE_SYNCFUSION_LICENSE` en `.env` (nunca en el repo); paquetes `@syncfusion/ej2-*` en **34.x**
- El token del Auth API no se envía al SPA

## Ramas

- `main` — productivo
- `dev` — desarrollo diario; integrar a `main` cuando vaya a producción

## Legado (strangler)

Menú mixto: rutas SPA + enlaces a `GSO_LEGACY_PATH` (por defecto `/CorporativoPipsa/GSO`).

## Tests

```bash
php artisan test
```
