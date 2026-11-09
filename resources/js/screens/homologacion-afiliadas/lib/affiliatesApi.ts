import { api } from '../../../lib/api';
import type { AffiliatePayload, AffiliateRow } from '../types';

type DataEnvelope<T> = { data: T; message?: string };

export async function fetchAffiliates(signal?: AbortSignal): Promise<AffiliatePayload[]> {
  const res = await api.get<DataEnvelope<AffiliatePayload[]>>('/homologacion-afiliadas', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function createAffiliatesBulk(records: AffiliatePayload[]): Promise<AffiliatePayload[]> {
  const res = await api.post<DataEnvelope<AffiliatePayload[]>>('/homologacion-afiliadas/bulk', { records });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function updateAffiliatesBulk(records: AffiliatePayload[]): Promise<AffiliatePayload[]> {
  const res = await api.put<DataEnvelope<AffiliatePayload[]>>('/homologacion-afiliadas/bulk', { records });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function deleteAffiliatesBulk(ids: number[]): Promise<void> {
  await api.delete('/homologacion-afiliadas/bulk', { data: { ids } });
}

export function toPayload(row: AffiliateRow): AffiliatePayload {
  return {
    id: row._isNew ? 0 : row.id,
    providerCompanyId: Number(row.providerCompanyId) || 0,
    providerItemId: String(row.providerItemId ?? '').trim(),
    buyerCompanyId: Number(row.buyerCompanyId) || 0,
    buyerItemId: String(row.buyerItemId ?? '').trim(),
    buyerItemDescription: String(row.buyerItemDescription ?? '').trim(),
    isActive: Boolean(row.isActive),
  };
}
