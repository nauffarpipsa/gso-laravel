/** Rutas SPA migradas: fuente única para router y menú (strangler). */
export type SpaRoute = {
  path: string;
  labels: string[];
  legacyPaths: string[];
};

export const SPA_ROUTES: SpaRoute[] = [
  {
    path: '/documentos',
    labels: ['documentos'],
    legacyPaths: ['apps/autorizaciones/documentos/documentos.php'],
  },
  {
    path: '/roles',
    labels: ['roles', 'roles y permisos', 'listado de roles'],
    legacyPaths: [
      'apps/configuraciones/roles/role.php',
      'apps/configuraciones/roles/roles.php',
    ],
  },
  {
    path: '/usuarios',
    labels: ['lista de usuarios', 'usuarios'],
    legacyPaths: ['apps/configuraciones/users/usuario.php'],
  },
  {
    path: '/homologacion-intercompany',
    labels: ['homologacion intercompany', 'homologación intercompany'],
    legacyPaths: ['apps/import_export/intercompany_homologation/index.php'],
  },
  {
    path: '/contribucion-producto',
    labels: ['contribucion por producto', 'contribución por producto'],
    legacyPaths: ['apps/import_export/contribution_product/index.php'],
  },
  {
    path: '/contribucion-categorias',
    labels: ['contribucion por categorias', 'contribución por categorías', 'contribucion por categorías'],
    legacyPaths: ['apps/import_export/contribution_category/index.php'],
  },
  {
    path: '/homologacion-afiliadas',
    labels: ['homologacion de afiliadas', 'homologación de afiliadas'],
    legacyPaths: ['apps/import_export/affiliate_homologation/index.php'],
  },
];

function normalizeLabel(label: string): string {
  return label.trim().toLowerCase();
}

function normalizeLegacyPath(value: string): string {
  return value.replace(/\\/g, '/').replace(/^\/+/, '').split('?')[0] ?? '';
}

export function spaPathByLabel(label: string): string | null {
  const key = normalizeLabel(label);
  for (const route of SPA_ROUTES) {
    if (route.labels.includes(key)) {
      return route.path;
    }
  }

  return null;
}

export function spaPathByLegacy(value: string): string | null {
  const key = normalizeLegacyPath(value);
  for (const route of SPA_ROUTES) {
    if (route.legacyPaths.includes(key)) {
      return route.path;
    }
  }

  return null;
}

export function isRegisteredSpaPath(value: string): boolean {
  const path = value.startsWith('/') ? value : `/${value}`;
  return SPA_ROUTES.some((route) => route.path === path || path.startsWith(`${route.path}/`));
}
