# gso-laravel

BFF Laravel 13 + SPA React 19 del GSO (Pipsa / Pipsa MFG / Nauffar). Laravel no persiste negocio: hace de proxy HTTP hacia APIs .NET/Nest/SAP. El navegador solo llama `/api/*`.

No es el GSO legado (`CorporativoPipsa/GSO` ni `www/laravel/GSO`). App canónica en esta máquina: `C:\wamp64\www\laravel\gso-laravel`.

## Requisitos

- PHP 8.5.13+ y menor que 8.6 (WAMP local: `php-8.5.13`; correcciones de la rama 8.5 hasta dic 2027, seguridad hasta dic 2029)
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

## Docker / Portainer (Ubuntu)

Un contenedor: Nginx + PHP-FPM **8.5.13** (`serversideup/php:8.5.13-fpm-nginx`). El código se monta desde el server.

1. Copiar este repo a `/home/administrator/projects/gso/test` (prod irá en `gso/prod`; tener `apiauthorization/uploads`).
2. Completar `.env` **en el server**. Compilar el SPA (`public/build`) y `vendor`.
3. Portainer → **Stacks** → **Add stack** → Web editor → pegar `docker-compose.yml` → **Deploy**.

El document root es `public/`. El host publica el **3005** (`3005:80`).

## Tenant y APIs

Un deploy = un `APP_TENANT` (`pipsa`, `PIMFG` o `nauffar`) en `.env`. El login lista las tres compañías; Auth usa `{code}` `PI`, `PIMFG` o `DW`.

Las URLs viven solo en `config/gso-apis.php` (LAN `192.168.*`). `{code}` (`PI` | `PIMFG` | `DW`) solo aplica a Auth/catálogo.

- Idle de sesión: 20 min (`config/gso.php`)
- Licencia Syncfusion: `VITE_SYNCFUSION_LICENSE` en `.env` (nunca en el repo); paquetes `@syncfusion/ej2-*` en **34.x**
- El token del Auth API no se envía al SPA

## Ramas

- `main` — productivo
- `dev` — desarrollo diario; integrar a `main` cuando vaya a producción

## Tests

```bash
php artisan test
```
