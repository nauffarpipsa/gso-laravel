# Migración por módulo

El cascarón ya está (login, sesión Sanctum, shell Keen, menú mixto). **Una sesión de chat = un módulo.** No retomes esta conversación para el siguiente.

Rama de trabajo: `dev`. Productivo: `main`.

## Prompt para un chat nuevo

```
Continúa la migración GSO en gso-laravel (rama dev).
Módulo de esta sesión: {nombre}

Sigue docs/migration.md. Skills: laravel-oop-practices + react-19-practices.
No toques otros módulos. Al terminar: tests del módulo, menú SPA si aplica, y espera a que pida commit.
```

Referencia PHP: `C:\wamp64\www\CorporativoPipsa\GSO` (Pipsa) o el path de Nauffar. App canónica: `C:\wamp64\www\laravel\gso-laravel`.

## Receta (siempre)

1. Partir de `dev` actualizado.
2. Localizar la pantalla PHP y las llamadas HTTP (nunca el navegador a `192.168.*`).
3. BFF: Integration + Action + ruta `/api/...` + `Http::fake` en Feature test.
4. SPA: `resources/js/screens/{nombre}/` (carpeta propia; no importar otra pantalla).
5. Registrar la ruta en `App.tsx`. El ítem de menú deja de ser legado cuando `resolveMenuTarget` resuelve `kind: 'spa'` (quitar el mapeo en `legacyHref.ts` `LABEL_HREF` si ya no hace falta).
6. Respetar `tenant()->feature(...)`. El token Auth no sale al SPA.
7. Verificar en el navegador el flujo real (no solo screenshot).
8. Commit/push a `dev` solo si lo piden.

## Hecho (no reabrir)

- Auth unificado (Pipsa / PIMFG / Nauffar), bootstrap, catálogo, idle 20 min
- Shell Keen, tema, recientes, login con slice de compañía
- Tenancy fail-fast; `{code}` Auth: `PI` | `PIMFG` | `DW`
- Menú mixto: SPA `/` + Documentos `/documentos` + Roles `/roles` + Usuarios `/usuarios` + Homologación Intercompany `/homologacion-intercompany`; el resto aún apunta a `legacyBasePath`

## Pendiente (una fila por sesión)

Estado: **legado** = enlace PHP. **spa** = ruta React + BFF.

| Módulo | Flag | PHP / nota | Estado |
|--------|------|------------|--------|
| Solicitud intercompany | `solicitud` | `apps/import_export/solicitud/` | legado |
| Contribución categorías | `contributions` | `apps/import_export/contribution_category/` | spa `/contribucion-categorias` |
| Contribución producto | `contributions` | `apps/import_export/contribution_product/` | spa `/contribucion-producto` |
| Combinaciones | `operaciones` | `apps/Operaciones/Combinaciones/` | legado |
| Movimientos inventario | `operaciones` | `apps/Operaciones/movimientos_inventario/` | legado |
| Préstamos (maestro + reportes) | `prestamos` | host distinto (`gso-apis` préstamos) | legado |
| Créditos / estados de cuenta | `creditos` | `apps/Creditos/` | legado |
| Impresiones (etiquetas, reimpresión) | `impresiones` | `apps/Impresiones/` | legado |
| Autorizaciones / documentos | `autorizaciones` | `apps/autorizaciones/` | spa `/documentos` |
| Homologación Intercompany | — | `apps/import_export/intercompany_homologation/` (CompanyCodeMapping) | spa `/homologacion-intercompany` |
| Homologación de Afiliadas | — | `apps/import_export/affiliate_homologation/` (ItemHomologation) | spa `/homologacion-afiliadas` |
| OData | `odata` | `apps/OData/` | legado |
| Configuraciones | `configuraciones` | `apps/configuraciones/` — Usuarios spa `/usuarios`; Roles spa `/roles`; resto legado | parcial |
| Usuarios | `configuraciones` | `apps/configuraciones/users/` | spa `/usuarios` |
| Sesiones activas / anuncios | `admin_sesiones` | `admin/` + websocket propio | legado |
| Cotizaciones y ventas | — | varios; varios van a `maintenance.html` | legado |
| Requisas | `requisas` | off en Pipsa | no aplica aún |

Orden sugerido si no hay preferencia: **Solicitud** → contribuciones → combinaciones. Préstamos y sesiones al final (host/websocket distintos).

Al cerrar un módulo, marca la fila `spa` y deja en Engram (`project: gso-laravel`) contrato SAP/API no obvio.
