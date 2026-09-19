import type { PermissionNode, UserPermissionRecord } from '../types';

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
    const row = item as PermissionNode & { detail?: unknown; child?: unknown };
    if (row.permissionId) {
      ids.add(Number(row.permissionId));
    }
    if (Array.isArray(row.children)) {
      extractPermissionIds(row.children, ids);
    }
    if (Array.isArray(row.child)) {
      extractPermissionIds(row.child, ids);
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

type TreeNode = {
  id: number;
  child: TreeNode[];
};

function buildHierarchy(permissions: PermissionNode[]): TreeNode[] {
  const byFather = childrenByFather(permissions);
  const toNode = (p: PermissionNode): TreeNode => ({
    id: p.permissionId,
    child: (byFather.get(p.permissionId) ?? []).map(toNode),
  });
  return (byFather.get(0) ?? []).map(toNode);
}

/** Exclusiones (permisos desmarcados) para PUT /UserPermission — paridad legado. */
export function permissionExclusions(permissions: PermissionNode[], checkedIds: Set<number>): number[] {
  const tree = buildHierarchy(permissions);

  type Acc = { id: number; full: boolean; list: number[] };

  const findUnselected = (nodes: TreeNode[]): Acc[] => {
    const results: Acc[] = [];
    for (const node of nodes) {
      const isChecked = checkedIds.has(node.id);
      const children = node.child;
      if (children.length === 0) {
        if (!isChecked) {
          results.push({ id: node.id, full: true, list: [node.id] });
        }
        continue;
      }
      const childRes = findUnselected(children);
      const allChildrenUnselected =
        childRes.length === children.length && childRes.every((r) => r.full);
      if (!isChecked && allChildrenUnselected) {
        const fullList = [node.id];
        childRes.forEach((r) => fullList.push(...r.list));
        results.push({ id: node.id, full: true, list: fullList });
      } else {
        const fragmented: number[] = [];
        childRes.forEach((r) => fragmented.push(...r.list));
        results.push({ id: node.id, full: false, list: fragmented });
      }
    }
    return results;
  };

  return [...new Set(findUnselected(tree).flatMap((r) => r.list))];
}

export function buildUserPermissionPayload(
  permissions: PermissionNode[],
  selectedIds: Set<number>,
  countryCode: string,
): UserPermissionRecord[] {
  const exclusions = permissionExclusions(permissions, selectedIds);
  if (exclusions.length === 0) {
    return [{ permissionId: 0, contryCode: countryCode, active: true }];
  }
  return exclusions.map((id) => ({
    permissionId: id,
    contryCode: countryCode,
    active: true,
  }));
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

export function resolveIdApplication(user: {
  idApplication?: number;
  IdApplication?: number;
  companyGroup?: string;
  roleId?: number;
  userRoles?: Array<{ appId: number; roleId: number; appName?: string; active?: boolean }>;
}, applications: Array<{ id?: number; description?: string; name?: string }>): number | null {
  const direct = user.idApplication ?? user.IdApplication;
  if (direct != null && Number(direct) > 0) {
    return Number(direct);
  }
  const roles = (user.userRoles ?? []).filter((r) => r.active !== false);
  if (user.roleId != null) {
    const byRole = roles.find((r) => Number(r.roleId) === Number(user.roleId));
    if (byRole) {
      return Number(byRole.appId);
    }
  }
  if (roles[0]) {
    return Number(roles[0].appId);
  }
  if (user.companyGroup) {
    const hit = applications.find(
      (a) =>
        String(a.description ?? a.name ?? '')
          .trim()
          .toLowerCase() === String(user.companyGroup).trim().toLowerCase(),
    );
    if (hit) {
      return applicationIdOf(hit);
    }
  }
  return null;
}
