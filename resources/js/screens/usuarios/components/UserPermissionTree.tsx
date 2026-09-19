import { useMemo, useState } from 'react';
import type { PermissionNode } from '../types';
import { childrenByFather } from '../lib/permissions';

type Props = {
  permissions: PermissionNode[];
  selectedIds: Set<number>;
  onChange: (next: Set<number>) => void;
  expandDepth: number;
};

function collectDescendants(id: number, byFather: Map<number, PermissionNode[]>): number[] {
  const kids = byFather.get(id) ?? [];
  const out: number[] = [];
  for (const child of kids) {
    out.push(child.permissionId);
    out.push(...collectDescendants(child.permissionId, byFather));
  }
  return out;
}

function TreeNode({
  node,
  depth,
  byFather,
  selectedIds,
  expandDepth,
  onToggle,
}: {
  node: PermissionNode;
  depth: number;
  byFather: Map<number, PermissionNode[]>;
  selectedIds: Set<number>;
  expandDepth: number;
  onToggle: (id: number, checked: boolean) => void;
}) {
  const children = byFather.get(node.permissionId) ?? [];
  const [open, setOpen] = useState(depth < expandDepth);
  const checked = selectedIds.has(node.permissionId);
  const descendantIds = collectDescendants(node.permissionId, byFather);
  const selectedDesc = descendantIds.filter((id) => selectedIds.has(id)).length;
  const indeterminate = !checked && selectedDesc > 0 && selectedDesc < descendantIds.length;

  return (
    <li className="mb-1">
      <div className="d-flex align-items-center gap-2 py-1">
        {children.length > 0 ? (
          <button
            type="button"
            className="btn btn-icon btn-sm btn-light"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? 'Contraer' : 'Expandir'}
          >
            <i className={`bi ${open ? 'bi-chevron-down' : 'bi-chevron-right'}`} />
          </button>
        ) : (
          <span className="w-30px" />
        )}
        <div className="form-check form-check-custom form-check-solid m-0">
          <input
            className="form-check-input"
            type="checkbox"
            checked={checked || (descendantIds.length > 0 && selectedDesc === descendantIds.length)}
            ref={(el) => {
              if (el) {
                el.indeterminate = indeterminate;
              }
            }}
            onChange={(e) => onToggle(node.permissionId, e.target.checked)}
            id={`user-perm-${node.permissionId}`}
          />
        </div>
        <label
          className="form-check-label flex-grow-1 text-truncate mb-0"
          htmlFor={`user-perm-${node.permissionId}`}
        >
          {node.description || node.path || `Permiso ${node.permissionId}`}
        </label>
      </div>
      {open && children.length > 0 ? (
        <ul className="list-unstyled ms-8 mb-0">
          {children.map((child) => (
            <TreeNode
              key={child.permissionId}
              node={child}
              depth={depth + 1}
              byFather={byFather}
              selectedIds={selectedIds}
              expandDepth={expandDepth}
              onToggle={onToggle}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function UserPermissionTree({ permissions, selectedIds, onChange, expandDepth }: Props) {
  const byFather = useMemo(() => childrenByFather(permissions), [permissions]);
  const roots = byFather.get(0) ?? [];

  function onToggle(id: number, checked: boolean): void {
    const next = new Set(selectedIds);
    const descendants = collectDescendants(id, byFather);
    if (checked) {
      next.add(id);
      descendants.forEach((d) => next.add(d));
    } else {
      next.delete(id);
      descendants.forEach((d) => next.delete(d));
    }
    onChange(next);
  }

  if (roots.length === 0) {
    return <div className="text-muted">Sin permisos para mostrar.</div>;
  }

  return (
    <ul className="list-unstyled mb-0">
      {roots.map((node) => (
        <TreeNode
          key={node.permissionId}
          node={node}
          depth={1}
          byFather={byFather}
          selectedIds={selectedIds}
          expandDepth={expandDepth}
          onToggle={onToggle}
        />
      ))}
    </ul>
  );
}
