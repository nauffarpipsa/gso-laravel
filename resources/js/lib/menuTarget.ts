import type { MenuNode } from '../types/auth';
import { spaPathByLabel } from './spaRoutes';

export type MenuTarget = { kind: 'spa'; to: string } | { kind: 'external'; href: string } | { kind: 'none' };

function httpUrl(value: string): boolean {
  return value.startsWith('http://') || value.startsWith('https://');
}

/** routerLink de Auth. `/` no es una vista: el label cubre las pantallas que ya existen. */
export function resolveMenuTarget(node: MenuNode): MenuTarget {
  const router = (node.routerLink ?? node.route ?? '').trim();
  if (router !== '' && router !== '/' && router !== '#') {
    if (httpUrl(router)) {
      return { kind: 'external', href: router };
    }
    if (router.startsWith('/')) {
      const path = router.split('?')[0] ?? router;

      return { kind: 'spa', to: path === '' ? '/' : path };
    }
  }

  const byLabel = spaPathByLabel(node.label);
  if (byLabel) {
    return { kind: 'spa', to: byLabel };
  }

  const path = (node.path ?? node.href ?? '').trim();
  if (httpUrl(path)) {
    return { kind: 'external', href: path };
  }

  return { kind: 'none' };
}
