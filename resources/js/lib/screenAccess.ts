import { resolveMenuTarget } from './menuTarget';
import type { CanonicalSession, MenuNode } from '../types/auth';

const PATH_ALIASES: Record<string, string[]> = {
  '/documentos': ['/documentos', 'apps/autorizaciones/documentos/documentos.php'],
  '/usuarios': ['/usuarios', 'apps/configuraciones/users/usuario.php'],
  '/homologacion-intercompany': [
    '/homologacion-intercompany',
    'apps/import_export/intercompany_homologation/index.php',
  ],
  '/contribucion-producto': [
    '/contribucion-producto',
    'apps/import_export/contribution_product/index.php',
  ],
  '/contribucion-sociedad': [
    '/contribucion-sociedad',
    'apps/import_export/contribution_company/index.php',
  ],
  '/contribucion-categorias': [
    '/contribucion-categorias',
    'apps/import_export/contribution_category/index.php',
  ],
  '/homologacion-afiliadas': [
    '/homologacion-afiliadas',
    'apps/import_export/affiliate_homologation/index.php',
  ],
  '/intercompany': ['/intercompany', 'apps/import_export/solicitud/index.php'],
};

function menuHasSpaRoute(items: MenuNode[], screen: string): boolean {
  for (const item of items) {
    const target = resolveMenuTarget(item);
    if (target.kind === 'spa' && target.to === screen) {
      return true;
    }
    const nested = item.items;
    if (nested != null && nested.length > 0 && menuHasSpaRoute(nested, screen)) {
      return true;
    }
  }

  return false;
}

export function canAccessScreen(session: CanonicalSession, screen: string): boolean {
  const aliases = PATH_ALIASES[screen] ?? [screen];
  const active = session.permissionPathActive;

  for (const path of aliases) {
    if (active[path.toLowerCase()] === true) {
      return true;
    }
  }

  return menuHasSpaRoute(session.menu, screen);
}
