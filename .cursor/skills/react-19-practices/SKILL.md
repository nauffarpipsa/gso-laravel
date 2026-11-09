---
name: react-19-practices
description: >
  React 19 + TypeScript + Vite practices for CorporativoPipsa gso-laravel SPA: Keen HTML layout,
  hooks, strict TS, React Router, BFF axios, Zustand, Syncfusion grids, session heartbeat.
  Trigger: Working under gso-laravel/resources/js; React components, TypeScript, Vite, Syncfusion grids,
  React Router, SPA auth; or when the user mentions React 19, TypeScript front, or Syncfusion React.
license: MIT
metadata:
  author: corporativo-pipsa
  version: "1.0"
---

# React 19 Practices (GSO SPA)

Use this skill for the React + TypeScript SPA served by Laravel Vite in `gso-laravel/resources/js/`.
The browser talks **only** to Laravel `/api/*` (BFF), never to internal .NET/SAP hosts.

Read [reference.md](reference.md) for React 19 / TS detail. Read [examples.md](examples.md) for patterns.

## When to Use

- New screens under `resources/js/screens/{nombre}/`
- Layouts, shared hooks, stores under `resources/js`
- Syncfusion React grids/inputs
- Auth UI, permission checks, mixed menu (React route vs `/GSO/...` legacy)
- Session heartbeat / WebSocket client port from legacy GSO

Do **not** use for Laravel PHP (use `laravel-oop-practices`) or Engram (use `engram-persist`).

## Critical Rules

1. **Function components + hooks only** — no class components. Prefer React 19 APIs (`use`, Actions / `useActionState`) when they simplify; do **not** force them where Syncfusion controlled inputs fight the model.
2. **TypeScript strict** — `strict: true`; no `any` unless isolated and commented; shared types in `resources/js/types/`.
3. **Data via BFF** — `axios`/`fetch` to same-origin `/api/...` with Sanctum cookies (`withCredentials` / XSRF). Never embed `192.168.*` or `api_base` URLs in the SPA.
4. **State** — React Context or Zustand for session/menu/permissions; avoid Redux unless complexity demands it.
5. **Routing** — React Router; menu items either SPA paths or full legacy paths under `tenant.legacyBasePath` / `/GSO/...`.
6. **Permissions** — `usePermission(path)` reading canonical session indexes (`typeId` 1 screen / 2 button); hide buttons, do not rely on obscurity.
7. **Keen is the look** — markup and classes from the GSO HTML edition (`app-*`, `menu-link`, `btn`, `ki-duotone`, `data-kt-*`). Do **not** use Tailwind (it resets Bootstrap/Keen). Do **not** use Metronic React.
8. **Keen JS only for the shell** — `KTDrawer` / `KTMenu` / `KTScroll` / `KTToggle` / `KTThemeMode` after paint (`useLayoutEffect` + `initKeenShell`). Keep `AppLayout` around `<Outlet />` so header/sidebar are not remounted. Bundles load in Blade **before** `@vite` (so toggle/theme exist when React mounts).
9. **Syncfusion** — only grids/inputs of migrated modules (`@syncfusion/ej2-react-*` **34.x**). Register license once from `import.meta.env.VITE_SYNCFUSION_LICENSE` (never commit the key); locale `es-ES`.
10. **Effects hygiene** — cleanup timers (idle 20m heartbeat), abort fetches, disconnect WebSockets on unmount; destroy Keen instances if the menu node is replaced.
11. **One stack** — no Vue leftovers; `.tsx` / `.ts` only for new UI.
12. **Arquitectura de pantallas** — each route is a folder under `resources/js/screens/{nombre}/`. The `*Screen.tsx` file is the container. Screen-private `components/`, `hooks/`, `lib/` stay inside that folder. Do not import from another screen. Promote to `components/`, `hooks/` or `lib/` only when a second screen needs it.

## Checklist before finishing a front change

```
[ ] Props and API DTOs typed (no leaking `any`)
[ ] Calls go to /api/* only
[ ] Permission gate on mutating UI
[ ] UI uses Keen/Bootstrap classes, not Tailwind
[ ] Layout shell keeps ids data-kt-* and re-inits KTMenu/KTDrawer after paint
[ ] Syncfusion license from env (grids/inputs only)
[ ] useEffect cleanups for WS/heartbeat/subscriptions
[ ] New UI lives in `screens/{nombre}/` (not a flat file in `pages/`)
[ ] Screen-private code is not imported from other screens
```

## Anti-patterns

| Anti-pattern | Do instead |
|--------------|------------|
| Call Nest/SAP from the browser | Laravel Integration proxy |
| Duplicate business rules only in React | Keep orchestration in BFF |
| Global mutable `window.*` for session | Typed auth store/context |
| Leave Vue SFCs alongside React | Remove Vue deps |
| Syncfusion license in source | `VITE_*` env |
| Tailwind utilities / `@import 'tailwindcss'` | Keen/Bootstrap classes (`d-flex`, `btn`, `menu-link`) |
| Metronic React theme or Keen JS inside Vite | Blade `plugins.bundle.js` + `scripts.bundle.js`; React paints the same HTML |
| Flat `pages/FooPage.tsx` with shared-only dumps | `screens/foo/FooScreen.tsx` + private `components`/`hooks`/`lib` |
| Import internals from another screen | Shared module in `components/` / `hooks/` / `lib/` |

## Resources

- **Reference**: [reference.md](reference.md)
- **Examples**: [examples.md](examples.md)
- **React 19**: [react.dev](https://react.dev)
- **Sibling skill**: `laravel-oop-practices` for the BFF contract
