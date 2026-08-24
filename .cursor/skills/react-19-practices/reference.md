# React 19 + TypeScript — Reference (GSO SPA)

## Target layout

```
gso-laravel/resources/js/
  main.tsx
  App.tsx                 # rutas; importa screens
  layouts/AppLayout.tsx   # Keen light-sidebar + Outlet (no es una pantalla)
  screens/                # arquitectura de pantallas (una carpeta = una ruta)
    login/
      LoginScreen.tsx
      lib/                # catálogo países (privado de login)
    home/
      HomeScreen.tsx
  components/             # KeenMenu, KeenIcon, … (compartido)
  hooks/                  # usePermission, useSessionHeartbeat, useKeenBody
  stores/                 # auth/session (Zustand)
  lib/
    api.ts
    keen.ts
    legacyHref.ts
    menuIcons.ts
    syncfusion.ts
  types/
    auth.ts
    menu.ts
    api.ts
```

### Arquitectura de pantallas

Una pantalla no es un archivo suelto: es una **carpeta**. El `*Screen.tsx` orquesta (estado, fetch al BFF, composición). Lo que solo usa esa ruta vive dentro de la carpeta (`components/`, `hooks/`, `lib/`). Lo que usan dos o más pantallas sube a `components/`, `hooks/` o `lib/` compartidos. Las pantallas **no** se importan entre sí. `App.tsx` solo declara rutas. No crear carpetas vacías «por si acaso».

Vite entry via Laravel plugin; TypeScript with `strict`, `jsx: react-jsx`, path alias `@/*` → `resources/js/*`.

## React 19 — what to adopt

| Feature | Use when | Avoid when |
|---------|----------|------------|
| `use()` for promises/context | Reading a promise from a cache/loader | Syncfusion cell templates that expect sync render |
| Form Actions / `useActionState` | Simple login or small forms posting to BFF | Heavy multi-step wizards already driven by Syncfusion |
| Concurrent / transitions | Non-urgent list refresh | Blocking SAP confirmations (keep awaited) |
| Strict Mode | Always in dev | — |

Default to classic hooks (`useState`, `useEffect`, `useMemo` only when needed). Do not add `useMemo`/`useCallback` by habit.

## TypeScript

- Model API responses as interfaces matching Laravel JSON (`data`, `message`).
- Session shape mirrors `CanonicalSession` (user, menu, permissions, companyNumber, permissionPathActive).
- Discriminated unions for menu nodes: `{ label, items?, href?, route? }`.
- Exhaustive `switch` on feature flags from `/api/tenant` or bootstrap payload.

## Auth and session

1. Login form → `POST /api/login` (BFF) → store canonical session in memory + cookie session.
2. Bootstrap on load: `GET /api/me` or equivalent; redirect to login if 401.
3. Heartbeat: ping idle endpoint / activity listener; on 401 redirect (parity with 20 min legacy).
4. Logout: `POST /api/logout` then clear store; legacy bridge handled server-side.

## Permissions

```
typeId 1 → screen
typeId 2 → button under fatherId
path → stable key (e.g. btn_add_user)
```

`usePermission('btn_add_user')` → boolean from `permissionPathActive` (case-insensitive path).

## Data fetching

- Prefer simple `axios` + local state or a light cache; React Query optional if list caching proliferates.
- All baseURL = `/` or empty (same origin).
- Include CSRF: Laravel Sanctum SPA (`/sanctum/csrf-cookie` then credentials).

## Routing and strangler menu

- SPA routes for migrated modules (`/solicitudes`, `/users`).
- Legacy: `<a href={legacyBase + '/apps/...'}>` or `window.location` — full page to GSO PHP.
- Filter menu by `tenant.features` (e.g. hide solicitud when `nauffar`).

## Syncfusion React

- Import only needed packages (`ej2-react-grids`, etc.).
- Theme CSS once in layout; culture `es-ES`.
- Grid: typed `dataSource`, explicit `columns` with `field`/`headerText`; handle `actionComplete` for CRUD via BFF.
- Do not put license key in repo; `registerLicense(import.meta.env.VITE_SYNCFUSION_LICENSE)`.

## WebSockets / reservas

- Port protocol from `GSO/assets/js/websocket-client.js`.
- Connect only when feature enabled and page needs it.
- Always disconnect and remove listeners in `useEffect` cleanup.

## Accessibility and UX

- Buttons disabled while pending; surface BFF `message` on errors.
- Visual system is Keen HTML (Bootstrap 5 + `kt_*` / `app-*`), not Tailwind and not Metronic React.
- Login: corporate layout (`app-blank`, hero from `branding.hero_class` / `logo_asset`).
- App shell: `data-kt-app-layout="light-sidebar"`, `#kt_app_sidebar` drawer, accordion menu from session.
- After React paints the shell, call `KTMenu.createInstances()` / `KTDrawer.createInstances()` (see `lib/keen.ts`). If the menu re-renders, `destroy()` the previous instance first.
