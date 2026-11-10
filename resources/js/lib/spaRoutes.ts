import { useAuthStore } from '../stores/auth';

/** Rutas SPA ya construidas. Auth manda el routerLink; el label cubre las que aún llegan como `/`. */
export type SpaRoute = {
  path: string;
  labels: string[];
  /** Feature del tenant; apagado = no se abre esta pantalla. */
  feature?: string;
};

export const SPA_ROUTES: SpaRoute[] = [
  {
    path: '/documentos',
    labels: ['documentos'],
  },
  {
    path: '/roles',
    labels: ['roles', 'roles y permisos', 'listado de roles'],
  },
  {
    path: '/intercompany',
    labels: ['solicitud intercompany'],
    feature: 'solicitud',
  },
  {
    path: '/usuarios',
    labels: ['lista de usuarios', 'usuarios'],
  },
  {
    path: '/homologacion-intercompany',
    labels: ['homologacion intercompany', 'homologación intercompany'],
  },
  {
    path: '/contribucion-producto',
    labels: ['contribucion por producto', 'contribución por producto'],
  },
  {
    path: '/contribucion-categorias',
    labels: ['contribucion por categorias', 'contribución por categorías', 'contribucion por categorías'],
  },
  {
    path: '/homologacion-afiliadas',
    labels: ['homologacion de afiliadas', 'homologación de afiliadas'],
  },
];

function enabledRoutes(): SpaRoute[] {
  const features = useAuthStore.getState().tenant?.features ?? {};

  return SPA_ROUTES.filter((route) => route.feature == null || features[route.feature] === true);
}

function normalizeLabel(label: string): string {
  return label.trim().toLowerCase();
}

export function spaPathByLabel(label: string): string | null {
  const key = normalizeLabel(label);
  for (const route of enabledRoutes()) {
    if (route.labels.includes(key)) {
      return route.path;
    }
  }

  return null;
}

export function isRegisteredSpaPath(value: string): boolean {
  const path = value.startsWith('/') ? value : `/${value}`;

  return enabledRoutes().some((route) => route.path === path || path.startsWith(`${route.path}/`));
}
