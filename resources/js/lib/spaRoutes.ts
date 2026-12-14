import { useAuthStore } from '../stores/auth';

/** Rutas SPA ya construidas. El menú solo entra si Auth manda ese routerLink. */
export type SpaRoute = {
  path: string;
  /** Feature del tenant; apagado = no se abre esta pantalla. */
  feature?: string;
};

export const SPA_ROUTES: SpaRoute[] = [
  { path: '/documentos' },
  { path: '/roles' },
  { path: '/intercompany', feature: 'solicitud' },
  { path: '/usuarios' },
  { path: '/homologacion-intercompany' },
  { path: '/contribucion-producto' },
  { path: '/contribucion-sociedad' },
  { path: '/contribucion-categorias' },
  { path: '/homologacion-afiliadas' },
];

function enabledRoutes(): SpaRoute[] {
  const features = useAuthStore.getState().tenant?.features ?? {};

  return SPA_ROUTES.filter((route) => route.feature == null || features[route.feature] === true);
}

export function isRegisteredSpaPath(value: string): boolean {
  const path = value.startsWith('/') ? value : `/${value}`;

  return enabledRoutes().some((route) => route.path === path || path.startsWith(`${route.path}/`));
}
