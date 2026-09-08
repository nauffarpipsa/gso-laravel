import { NavLink } from 'react-router';
import { resolveMenuTarget } from '../lib/legacyHref';
import { rootMenuIcon } from '../lib/menuIcons';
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

function LeafLink({
  item,
  depth,
  legacyBase,
}: {
  item: MenuNode;
  depth: number;
  legacyBase: string;
}) {
  const target = resolveMenuTarget(item, legacyBase);
  const inner = (
    <>
      <MenuGlyph depth={depth} label={item.label} />
      <span className="menu-title">{item.label}</span>
    </>
  );

  if (target.kind === 'spa') {
    return (
      <NavLink
        to={target.to}
        className={({ isActive }) => (isActive ? 'menu-link active' : 'menu-link')}
        end={target.to === '/'}
      >
        {inner}
      </NavLink>
    );
  }

  if (target.kind === 'legacy' || target.kind === 'external') {
    return (
      <a className="menu-link" href={target.href}>
        {inner}
      </a>
    );
  }

  return <span className="menu-link">{inner}</span>;
}

function Branch({ item, depth, legacyBase }: { item: MenuNode; depth: number; legacyBase: string }) {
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
            <Branch key={`${depth + 1}-${index}-${child.label}`} item={child} depth={depth + 1} legacyBase={legacyBase} />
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

export function KeenMenu({ items, legacyBase }: KeenMenuProps) {
  return (
    <>
      <div className="menu-item">
        <NavLink to="/" className={({ isActive }) => (isActive ? 'menu-link active' : 'menu-link')} end>
          <span className="menu-icon">
            <KeenIcon className="ki-duotone ki-home fs-2" paths={2} />
          </span>
          <span className="menu-title">Home</span>
        </NavLink>
      </div>
      {items.map((item, index) => (
        <Branch key={`0-${index}-${item.label}`} item={item} depth={0} legacyBase={legacyBase} />
      ))}
    </>
  );
}
