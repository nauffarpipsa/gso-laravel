import { useEffect, useSyncExternalStore } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router';
import { resolveMenuTarget } from '../lib/menuTarget';
import { rootMenuIcon } from '../lib/menuIcons';
import {
  pushRecentPage,
  readRecentPages,
  recordMenuTarget,
  retainRecentPages,
  subscribeRecentPages,
  type RecentPage,
} from '../lib/recentPages';
import { isRegisteredSpaPath } from '../lib/spaRoutes';
import type { MenuNode } from '../types/auth';
import { KeenIcon } from './KeenIcon';

type KeenMenuProps = {
  items: MenuNode[];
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
  const router = (item.routerLink ?? item.route ?? '').trim();

  return router !== '' && router !== '/' && isRegisteredSpaPath(router);
}

function LeafLink({ item, depth }: { item: MenuNode; depth: number }) {
  const navigate = useNavigate();
  const location = useLocation();
  const target = resolveMenuTarget(item);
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

  if (target.kind === 'external') {
    return (
      <a className="menu-link" href={target.href} onClick={() => recordMenuTarget(item.label, target)}>
        {inner}
      </a>
    );
  }

  return <span className="menu-link">{inner}</span>;
}

function Branch({ item, depth }: { item: MenuNode; depth: number }) {
  if (isMigratedSpaLeaf(item)) {
    return (
      <div className="menu-item">
        <LeafLink item={item} depth={depth} />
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
            <Branch key={`${depth + 1}-${index}-${child.label}`} item={child} depth={depth + 1} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="menu-item">
      <LeafLink item={item} depth={depth} />
    </div>
  );
}

function RecentLink({ page }: { page: RecentPage }) {
  const navigate = useNavigate();
  const location = useLocation();
  const spaActive = location.pathname === page.url || location.pathname.startsWith(`${page.url}/`);
  const inner = (
    <>
      <span className="menu-bullet">
        <span className="bullet bullet-dot"></span>
      </span>
      <span className="menu-title">{page.titulo}</span>
    </>
  );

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

function RecientesSection({ allowed }: { allowed: ReadonlySet<string> | null }) {
  const stored = useSyncExternalStore(subscribeRecentPages, readRecentPages, () => []);
  const pages = allowed == null ? stored : stored.filter((page) => allowed.has(page.url));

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

/** Rutas exactas del menú. Una hija (`/roles/nuevo`) no entra. */
function menuSpaPaths(items: MenuNode[]): Map<string, string> {
  const paths = new Map<string, string>();

  const walk = (nodes: MenuNode[]): void => {
    for (const node of nodes) {
      const target = resolveMenuTarget(node);
      if (target.kind === 'spa' && target.to !== '/') {
        paths.set(target.to, node.label);
      }
      const nested = node.items;
      if (nested != null && nested.length > 0) {
        walk(nested);
      }
    }
  };

  walk(items);

  return paths;
}

/**
 * Paridad DynamicMenu.php: Home → Recientes (Top 5) → heading Opciones → menú sesión.
 */
export function KeenMenu({ items }: KeenMenuProps) {
  const location = useLocation();
  const paths = menuSpaPaths(items);
  if (items.length > 0) {
    paths.set('/', 'Home');
  }
  const allowed = paths.size === 0 ? null : new Set(paths.keys());
  const menuKey = [...paths.entries()].map(([url, titulo]) => `${url}\t${titulo}`).join('\n');

  useEffect(() => {
    if (menuKey === '') {
      return;
    }

    const known = new Map<string, string>();
    for (const row of menuKey.split('\n')) {
      const splitAt = row.indexOf('\t');
      if (splitAt <= 0) {
        continue;
      }
      known.set(row.slice(0, splitAt), row.slice(splitAt + 1));
    }

    retainRecentPages(new Set(known.keys()));

    const titulo = known.get(location.pathname);
    if (titulo == null) {
      return;
    }

    pushRecentPage({ url: location.pathname, titulo, kind: 'spa' });
  }, [location.pathname, menuKey]);

  return (
    <>
      <div className="menu-item">
        <NavLink
          to="/"
          className={({ isActive }) => (isActive ? 'menu-link active' : 'menu-link')}
          end
        >
          <span className="menu-icon">
            <KeenIcon className="ki-duotone ki-home fs-2" paths={2} />
          </span>
          <span className="menu-title">Home</span>
        </NavLink>
      </div>

      <RecientesSection allowed={allowed} />

      <div className="menu-item pt-5">
        <div className="menu-content">
          <span className="menu-heading fw-bold text-uppercase fs-7">Opciones</span>
        </div>
      </div>

      {items.map((item, index) => (
        <Branch key={`0-${index}-${item.label}`} item={item} depth={0} />
      ))}
    </>
  );
}
