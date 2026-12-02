# Contratos Auth GSO

El front Laravel usa **un solo** `CanonicalSession` (modelo Pipsa). Pipsa, Pipsa MFG y Nauffar hablan el mismo JSON Auth (`statusResult` + `dataResult`). El tenant se distingue por **`api_code`** en la URL: `PI` (Pipsa), `PIMFG` (Pipsa MFG) o `DW` (Nauffar).

URLs en [`config/gso-apis.php`](../config/gso-apis.php), no en los perfiles de tenant. Branding/features/login siguen en `config/tenants/{id}.php`.

`LOGIN_DOMAIN` y `LOGIN_COMPANY_NUMBER` del `.env` solo se aplican al tenant activo (`APP_TENANT`). Las URLs de API no se overlayan: salen de `config/gso-apis.php`. Cargar `Tenant::fromId('nauffar')` en un deploy Pipsa no hereda ese `.env` (sí usa el mapa compartido + websocket/préstamos de Nauffar).

## Código de ruta (`api_code`)

- Pipsa → `PI` → `http://192.168.10.81:8023/api/PI/...`
- Pipsa MFG (`PIMFG`) → `PIMFG` → `http://192.168.10.81:8023/api/PIMFG/...`
- Nauffar → `DW` → `http://192.168.10.81:8023/api/DW/...`

`Tenant::api('auth')` + `/Country/GetByCompany` produce el catálogo (`/api/PI|DW/...`). `Tenant::api('login')` es `{base}/Auth`.

Las demás URLs **no llevan `{code}`**: si varias claves históricas apuntaban al mismo host, se unen (`api`, `prestamos`, `amortizacion`) y los nombres viejos quedan como alias.

Excepciones de host (sin `{code}`):

- Websocket de sesiones
- Préstamos (`prestamos` = sap + catálogos bancos; `amortizacion` = reportes; `proceso_manual`)

## Contrato Auth (`auth.contract = pipsa`)

- URL: `Tenant::api('login')` (`{base}/Auth`).
- Body: `domain`, `userName`, `password`, `countryCode`, `appId`. `domain` es obligatorio solo para `PI`; DW puede ir vacío.
- Éxito: HTTP 200, `statusResult === true`, `dataResult` con `userName` | `name` | `userId`.
- Extrae: `menu`, `permissions` (`typeId` 1 pantalla / 2 botón + `path` + `fatherId`), `token`.
- `companyNumber` viene de la fila del catálogo (sesión) o `login.company_number` del perfil.

Clase: `App\Auth\Adapters\PipsaAuthAdapter`.

## Endpoints BFF (gso-laravel)

- `GET /api/auth/bootstrap` — tenant activo (branding, features, `apiCode`) + listado de compañías.
- `GET /api/auth/countries?companyId=` — proxy a `{api('auth')}/Country/GetByCompany`.
- `POST /api/auth/login` — Form Request + `LoginAction` + adapter; sesión Laravel. El token Auth **no** se envía al SPA.
- `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/session/ping` — idle 20 min (`gso.idle_seconds`).

## Cómo elegir adaptador

```php
$adapter = AuthAdapterFactory::forTenant($tenant);
$body = $adapter->requestBody($context);
if ($adapter->isSuccess($json)) {
    $session = $adapter->toCanonical($json, $context);
}
```
