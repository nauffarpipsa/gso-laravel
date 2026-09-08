import { api } from '../../../lib/api';
import type {
  PermissionNode,
  PermissionPayload,
  RoleApplication,
  RoleCountry,
  RoleDetail,
  RoleRow,
  RoleSavePayload,
  TypePermission,
} from '../types';

type DataEnvelope<T> = { data: T };

export async function fetchRoles(signal?: AbortSignal): Promise<RoleRow[]> {
  const res = await api.get<DataEnvelope<RoleRow[]>>('/roles', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchApplications(signal?: AbortSignal): Promise<RoleApplication[]> {
  const res = await api.get<DataEnvelope<RoleApplication[]>>('/roles/applications', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchRoleCountries(signal?: AbortSignal): Promise<RoleCountry[]> {
  const res = await api.get<DataEnvelope<RoleCountry[]>>('/roles/countries', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchRole(
  roleId: number,
  countryCode: string,
  signal?: AbortSignal,
): Promise<RoleDetail> {
  const res = await api.get<DataEnvelope<RoleDetail>>(`/roles/${roleId}`, {
    signal,
    params: { countryCode },
  });
  return res.data.data;
}

export async function createRole(payload: RoleSavePayload): Promise<RoleDetail> {
  const res = await api.post<DataEnvelope<RoleDetail>>('/roles', payload);
  return res.data.data;
}

export async function updateRole(payload: RoleSavePayload): Promise<RoleDetail> {
  const res = await api.put<DataEnvelope<RoleDetail>>('/roles', payload);
  return res.data.data;
}

export async function fetchPermissions(
  idApplication: number,
  signal?: AbortSignal,
): Promise<PermissionNode[]> {
  const res = await api.get<DataEnvelope<PermissionNode[]>>('/permissions', {
    signal,
    params: { idApplication },
  });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchTypePermissions(signal?: AbortSignal): Promise<TypePermission[]> {
  const res = await api.get<DataEnvelope<TypePermission[]>>('/permissions/types', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function createPermission(payload: PermissionPayload): Promise<PermissionNode> {
  const res = await api.post<DataEnvelope<PermissionNode>>('/permissions', {
    ...payload,
    permissionId: 0,
  });
  return res.data.data;
}

export async function updatePermission(payload: PermissionPayload): Promise<PermissionNode> {
  const res = await api.put<DataEnvelope<PermissionNode>>('/permissions', payload);
  return res.data.data;
}
