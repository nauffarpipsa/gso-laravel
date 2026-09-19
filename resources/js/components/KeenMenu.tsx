import { useEffect, useSyncExternalStore } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { resolveMenuTarget } from '../lib/legacyHref';
import { rootMenuIcon } from '../lib/menuIcons';
import {
  pushRecentPage,
  readRecentPages,
  recordMenuTarget,
  subscribeRecentPages,
  type RecentPage,
} from '../lib/recentPages';
import { isRegisteredSpaPath, spaPathByLabel } from '../lib/spaRoutes';
import type { MenuNode } from '../types/auth';
import { KeenIcon } from './KeenIcon';

type KeenMenuProps = {
  items: MenuNode[];
  legacyBase: string;
};

function MenuGlyph({ depth, label }: { depth: number; label: string }) {
  if (depth > 0) {
    return (
      <span className="menu-bullet">
        <span className="bullet bullet-dot"></span>
      </span>
    );
  }

  const spec = rootMenuIcon(label);

  return (
    <span className="menu-icon">
      <KeenIcon className={spec.className} paths={spec.paths} />
    </span>
  );
}

function isMigratedSpaLeaf(item: MenuNode): boolean {
  if (spaPathByLabel(item.label) != null) {
    return true;
  }

  const router = (item.routerLink ?? item.route ?? '').trim();
  return router !== '' && isRegisteredSpaPath(router);
}

function LeafLink({
  item,
  depth,
  legacyBase,
}: {
  item: MenuNode;
  depth: number;
  legacyBase: string;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const target = resolveMenuTarget(item, legacyBase);
  const spaActive =
    target.kind === 'spa' &&
    (location.pathname === target.to || location.pathname.startsWith(`${target.to}/`));
  const inner = (
    <>
      <MenuGlyph depth={depth} label={item.label} />
      <span className="menu-title">{item.label}</span>
    </>
  );

  if (target.kind === 'spa') {
    return (
      <a
        className={spaActive ? 'menu-link active' : 'menu-link'}
        href={target.to}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          recordMenuTarget(item.label, target);
          void navigate(target.to);
        }}
      >
        {inner}
      </a>
    );
  }

  if (target.kind === 'legacy' || target.kind === 'external') {
    return (
      <a
        className="menu-link"
        href={target.href}
        onClick={() => recordMenuTarget(item.label, target)}
      >
        {inner}
      </a>
    );
  }

  return <span className="menu-link">{inner}</span>;
}

function Branch({ item, depth, legacyBase }: { item: MenuNode; depth: number; legacyBase: string }) {
  // Módulos migrados: siempre hoja SPA, aunque IAM mande `items`.
  if (isMigratedSpaLeaf(item)) {
    return (
      <div className="menu-item">
        <LeafLink item={item} depth={depth} legacyBase={legacyBase} />
      </div>
    );
  }

  const children = item.items ?? [];
  if (children.length > 0) {
    return (
      <div data-kt-menu-trigger="click" className="menu-item menu-accordion">
        <span className="menu-link">
          <MenuGlyph depth={depth} label={item.label} />
          <span className="menu-title">{item.label}</span>
          <span className="menu-arrow"></span>
        </span>
        <div className="menu-sub menu-sub-accordion">
          {children.map((child, index) => (
            <Branch
              key={`${depth + 1}-${index}-${child.label}`}
              item={child}
              depth={depth + 1}
              legacyBase={legacyBase}
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="menu-item">
      <LeafLink item={item} depth={depth} legacyBase={legacyBase} />
    </div>
  );
}

function RecentLink({ page }: { page: RecentPage }) {
  const navigate = useNavigate();
  const location = useLocation();
  const spaActive =
    page.kind === 'spa' &&
    (location.pathname === page.url || location.pathname.startsWith(`${page.url}/`));
  const inner = (
    <>
      <span className="menu-bullet">
        <span className="bullet bullet-dot"></span>
      </span>
      <span className="menu-title">{page.titulo}</span>
    </>
  );

  if (page.kind === 'spa') {
    return (
      <a
        className={spaActive ? 'menu-link active' : 'menu-link'}
        href={page.url}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          void navigate(page.url);
        }}
      >
        {inner}
      </a>
    );
  }

  return (
    <a className="menu-link" href={page.url}>
      {inner}
    </a>
  );
}

function RecientesSection() {
  const pages = useSyncExternalStore(subscribeRecentPages, readRecentPages, () => []);

  return (
    <div data-kt-menu-trigger="click" className="menu-item here show menu-accordion">
      <span className="menu-link">
        <span className="menu-icon">
          <KeenIcon className="ki-duotone ki-clock fs-2" paths={2} />
        </span>
        <span className="menu-title">Recientes</span>
        <span className="menu-arrow"></span>
      </span>
      <div className="menu-sub menu-sub-accordion show" id="recientes-menu">
        {pages.length === 0 ? (
          <div className="menu-item">
            <div className="menu-content">
              <span className="menu-title text-muted">No hay páginas recientes</span>
            </div>
          </div>
        ) : (
          pages.map((page) => (
            <div className="menu-item" key={`${page.kind}:${page.url}`}>
              <RecentLink page={page} />
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function findLabelForSpaPath(items: MenuNode[], path: string): string | null {
  for (const item of items) {
    const target = resolveMenuTarget(item, '');
    if (target.kind === 'spa' && target.to === path) {
      return item.label;
    }
    const nested = item.items;
    if (nested != null && nested.length > 0) {
      const found = findLabelForSpaPath(nested, path);
      if (found != null) {
        return found;
      }
    }
  }

  return null;
}

/**
 * Paridad DynamicMenu.php: Home → Recientes (Top 5) → heading Opciones → menú sesión.
 */
export function KeenMenu({ items, legacyBase }: KeenMenuProps) {
  const location = useLocation();

  useEffect(() => {
    const path = location.pathname;
    if (path === '/login') {
      return;
    }

    const titulo = path === '/' ? 'Home' : (findLabelForSpaPath(items, path) ?? path);
    pushRecentPage({ url: path, titulo, kind: 'spa' });
    // Solo al cambiar de ruta SPA; `items` se lee del render actual.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- evitar reescritura si el array menú cambia de referencia
  }, [location.pathname]);

  return (
    <>
      <div className="menu-item">
        <NavLink
          to="/"
          className={({ isActive }) => (isActive ? 'menu-link active' : 'menu-link')}
          end
          onClick={() => pushRecentPage({ url: '/', titulo: 'Home', kind: 'spa' })}
        >
          <span className="menu-icon">
            <KeenIcon className="ki-duotone ki-home fs-2" paths={2} />
          </span>
          <span className="menu-title">Home</span>
        </NavLink>
      </div>

      <RecientesSection />

      <div className="menu-item pt-5">
        <div className="menu-content">
          <span className="menu-heading fw-bold text-uppercase fs-7">Opciones</span>
        </div>
      </div>

      {items.map((item, index) => (
        <Branch key={`0-${index}-${item.label}`} item={item} depth={0} legacyBase={legacyBase} />
      ))}
    </>
  );
}
