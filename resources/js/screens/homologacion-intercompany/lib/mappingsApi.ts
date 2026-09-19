import { api } from '../../../lib/api';
import type { MappingPayload, MappingRow } from '../types';

type DataEnvelope<T> = { data: T; message?: string };

export async function fetchMappings(signal?: AbortSignal): Promise<MappingPayload[]> {
  const res = await api.get<DataEnvelope<MappingPayload[]>>('/homologacion-intercompany', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function createMappingsBulk(records: MappingPayload[]): Promise<MappingPayload[]> {
  const res = await api.post<DataEnvelope<MappingPayload[]>>('/homologacion-intercompany/bulk', { records });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function updateMappingsBulk(records: MappingPayload[]): Promise<MappingPayload[]> {
  const res = await api.put<DataEnvelope<MappingPayload[]>>('/homologacion-intercompany/bulk', { records });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function deleteMappingsBulk(ids: number[]): Promise<void> {
  await api.delete('/homologacion-intercompany/bulk', { data: { ids } });
}

export function toPayload(row: MappingRow): MappingPayload {
  return {
    mappingId: row._isNew ? 0 : row.mappingId,
    newCompanyId: row.newCompanyId.trim(),
    oldCompanyId: row.oldCompanyId.trim(),
    newCode: row.newCode.trim(),
    oldCode: row.oldCode.trim(),
    newDescription: (row.newDescription ?? '').trim(),
    oldDescription: (row.oldDescription ?? '').trim(),
    isActive: Boolean(row.isActive),
  };
}
