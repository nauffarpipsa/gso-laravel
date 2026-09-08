import type { PermissionNode, RoleDetailItem } from '../types';

export function normalizePermissions(input: unknown): PermissionNode[] {
  if (!Array.isArray(input)) {
    return [];
  }

  const out: PermissionNode[] = [];

  const walk = (nodes: unknown[]): void => {
    for (const raw of nodes) {
      if (!raw || typeof raw !== 'object') {
        continue;
      }
      const node = raw as PermissionNode;
      const permissionId = Number(node.permissionId ?? 0);
      if (permissionId <= 0) {
        continue;
      }
      out.push({
        permissionId,
        path: node.path ?? node.data ?? node.key ?? '',
        description: node.description ?? node.label ?? '',
        icon: node.icon ?? 'X',
        fatherId: Number(node.fatherId ?? 0),
        typeId: Number(node.typeId ?? 0),
        active: node.active !== false,
        position: Number(node.position ?? 0),
      });
      if (Array.isArray(node.children) && node.children.length > 0) {
        walk(node.children);
      }
    }
  };

  walk(input);

  return out;
}

export function extractPermissionIds(detail: unknown, ids: Set<number>): void {
  if (!Array.isArray(detail)) {
    return;
  }

  for (const item of detail) {
    if (typeof item === 'number') {
      ids.add(item);
      continue;
    }
    if (!item || typeof item !== 'object') {
      continue;
    }
    const row = item as PermissionNode & { detail?: unknown };
    if (row.permissionId) {
      ids.add(Number(row.permissionId));
    }
    if (Array.isArray(row.children)) {
      extractPermissionIds(row.children, ids);
    }
    if (Array.isArray(row.detail)) {
      extractPermissionIds(row.detail, ids);
    }
  }
}

export function leafPermissionIds(permissions: PermissionNode[], assignedIds: number[]): number[] {
  const parents = new Set<number>();
  for (const p of permissions) {
    const father = Number(p.fatherId ?? 0);
    if (father > 0) {
      parents.add(father);
    }
  }

  return assignedIds.filter((id) => !parents.has(id));
}

export function withAncestors(permissions: PermissionNode[], selected: Set<number>): Set<number> {
  const byId = new Map(permissions.map((p) => [p.permissionId, p]));
  const next = new Set(selected);

  const climb = (id: number): void => {
    const node = byId.get(id);
    const father = Number(node?.fatherId ?? 0);
    if (father > 0 && !next.has(father)) {
      next.add(father);
      climb(father);
    }
  };

  for (const id of Array.from(selected)) {
    climb(id);
  }

  return next;
}

export function buildDetailPayload(
  permissions: PermissionNode[],
  selectedIds: number[],
  roleId: number,
  countryCode: string,
): RoleDetailItem[] {
  return selectedIds.map((id) => {
    const perm = permissions.find((p) => p.permissionId === id);
    const path = perm?.path ?? perm?.data ?? perm?.key ?? '';

    return {
      permissionId: id,
      key: path,
      data: path,
      label: perm?.description ?? perm?.label ?? '',
      icon: perm?.icon ?? 'X',
      expanded: true,
      fatherId: Number(perm?.fatherId ?? 0),
      typeId: Number(perm?.typeId ?? 0),
      active: perm?.active !== false,
      roleId,
      positionId: Number(perm?.position ?? 0),
      contryCode: countryCode,
      children: [],
    };
  });
}

export function childrenByFather(permissions: PermissionNode[]): Map<number, PermissionNode[]> {
  const map = new Map<number, PermissionNode[]>();
  for (const p of permissions) {
    const father = Number(p.fatherId ?? 0);
    const list = map.get(father) ?? [];
    list.push(p);
    map.set(father, list);
  }
  for (const [, list] of map) {
    list.sort((a, b) => Number(a.position ?? 0) - Number(b.position ?? 0));
  }

  return map;
}

export function applicationIdOf(app: {
  id?: number;
  IdApplication?: number;
  idApplication?: number;
}): number | null {
  const raw = app.id ?? app.IdApplication ?? app.idApplication;
  if (raw === undefined || raw === null || Number(raw) <= 0) {
    return null;
  }

  return Number(raw);
}
