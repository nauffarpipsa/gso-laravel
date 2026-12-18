import { api } from '../../../lib/api';
import type {
  BranchRow,
  PermissionNode,
  UserCompanyLink,
  UserPermissionRecord,
  UserRow,
  UserSavePayload,
} from '../types';

type DataEnvelope<T> = { data: T };

export async function fetchUsers(signal?: AbortSignal): Promise<UserRow[]> {
  const res = await api.get<DataEnvelope<UserRow[]>>('/usuarios', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchUser(userId: number, signal?: AbortSignal): Promise<UserRow> {
  const res = await api.get<DataEnvelope<UserRow>>(`/usuarios/${userId}`, { signal });
  return res.data.data;
}

export async function createUser(payload: UserSavePayload): Promise<UserRow> {
  const res = await api.post<DataEnvelope<UserRow>>('/usuarios', payload);
  return res.data.data;
}

export async function updateUser(userId: number, payload: UserSavePayload): Promise<UserRow> {
  const res = await api.put<DataEnvelope<UserRow>>(`/usuarios/${userId}`, payload);
  return res.data.data;
}

export async function updateUserStatus(
  userId: number,
  payload: {
    status: boolean;
    idApplication: number;
    roleId: number;
    roleName?: string;
    firstName: string;
    lastName: string;
    phone: string;
    email: string;
    buyerCode: string;
    supplierCode: string;
  },
): Promise<UserRow> {
  const res = await api.put<DataEnvelope<UserRow>>(`/usuarios/${userId}/status`, payload);
  return res.data.data;
}

export async function fetchUserSucursales(userId: number, signal?: AbortSignal): Promise<UserCompanyLink[]> {
  const res = await api.get<DataEnvelope<UserCompanyLink[]>>(`/usuarios/${userId}/sucursales`, { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchUserPermissions(
  userId: number,
  signal?: AbortSignal,
): Promise<UserPermissionRecord[]> {
  const res = await api.get<DataEnvelope<UserPermissionRecord[]>>(`/usuarios/${userId}/permissions`, {
    signal,
  });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchSedes(signal?: AbortSignal): Promise<BranchRow[]> {
  const res = await api.get<DataEnvelope<BranchRow[]>>('/sedes', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchApplications(signal?: AbortSignal): Promise<unknown[]> {
  const res = await api.get<DataEnvelope<unknown[]>>('/roles/applications', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchRoles(signal?: AbortSignal): Promise<unknown[]> {
  const res = await api.get<DataEnvelope<unknown[]>>('/roles', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchCountries(signal?: AbortSignal): Promise<unknown[]> {
  const res = await api.get<DataEnvelope<unknown[]>>('/roles/countries', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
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

export async function fetchRoleDetail(
  roleId: number,
  countryCode: string,
  signal?: AbortSignal,
): Promise<{ detail?: unknown }> {
  const res = await api.get<DataEnvelope<{ detail?: unknown }>>(`/roles/${roleId}`, {
    signal,
    params: { countryCode },
  });
  return res.data.data;
}
