import { useMemo, useState } from 'react';
import type { PermissionNode } from '../types';
import { childrenByFather } from '../lib/permissions';

type Props = {
  permissions: PermissionNode[];
  selectedIds: Set<number>;
  onChange: (next: Set<number>) => void;
  onEdit: (permissionId: number) => void;
  onAddChild: (fatherId: number) => void;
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
  onEdit,
  onAddChild,
}: {
  node: PermissionNode;
  depth: number;
  byFather: Map<number, PermissionNode[]>;
  selectedIds: Set<number>;
  expandDepth: number;
  onToggle: (id: number, checked: boolean) => void;
  onEdit: (permissionId: number) => void;
  onAddChild: (fatherId: number) => void;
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
            id={`perm-${node.permissionId}`}
          />
        </div>
        <label className="form-check-label flex-grow-1 text-truncate mb-0" htmlFor={`perm-${node.permissionId}`}>
          {node.description || node.path || `Permiso ${node.permissionId}`}
        </label>
        <div className="btn-group btn-group-sm flex-shrink-0">
          <button
            type="button"
            className="btn btn-light-primary"
            title="Agregar hijo"
            onClick={() => onAddChild(node.permissionId)}
          >
            <i className="bi bi-node-plus" />
          </button>
          <button type="button" className="btn btn-light" title="Editar permiso" onClick={() => onEdit(node.permissionId)}>
            <i className="bi bi-pencil" />
          </button>
        </div>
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
              onEdit={onEdit}
              onAddChild={onAddChild}
            />
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function PermissionTree({
  permissions,
  selectedIds,
  onChange,
  onEdit,
  onAddChild,
  expandDepth,
}: Props) {
  const byFather = useMemo(() => childrenByFather(permissions), [permissions]);
  const roots = byFather.get(0) ?? [];

  function toggle(id: number, checked: boolean): void {
    const next = new Set(selectedIds);
    const descendants = collectDescendants(id, byFather);
    const affected = [id, ...descendants];

    if (checked) {
      for (const pid of affected) {
        next.add(pid);
      }
      let current = permissions.find((p) => p.permissionId === id);
      while (current && Number(current.fatherId ?? 0) > 0) {
        next.add(Number(current.fatherId));
        current = permissions.find((p) => p.permissionId === Number(current?.fatherId));
      }
    } else {
      for (const pid of affected) {
        next.delete(pid);
      }
    }

    onChange(next);
  }

  if (roots.length === 0) {
    return <p className="text-muted mb-0 text-center py-8">No hay permisos para esta compañía.</p>;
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
          onToggle={toggle}
          onEdit={onEdit}
          onAddChild={onAddChild}
        />
      ))}
    </ul>
  );
}
