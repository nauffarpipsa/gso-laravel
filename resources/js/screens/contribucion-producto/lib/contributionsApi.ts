import { api } from '../../../lib/api';
import type { ContributionPayload, ContributionRow } from '../types';

type DataEnvelope<T> = { data: T; message?: string };

export async function fetchContributions(signal?: AbortSignal): Promise<ContributionPayload[]> {
  const res = await api.get<DataEnvelope<ContributionPayload[]>>('/contribucion-producto', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function createContributionsBulk(records: ContributionPayload[]): Promise<ContributionPayload[]> {
  const res = await api.post<DataEnvelope<ContributionPayload[]>>('/contribucion-producto/bulk', { records });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function updateContributionsBulk(records: ContributionPayload[]): Promise<ContributionPayload[]> {
  const res = await api.put<DataEnvelope<ContributionPayload[]>>('/contribucion-producto/bulk', { records });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function deleteContributionsBulk(ids: number[]): Promise<void> {
  await api.delete('/contribucion-producto/bulk', { data: { ids } });
}

export function toPayload(row: ContributionRow): ContributionPayload {
  return {
    idItem: row._isNew ? 0 : row.idItem,
    companySapCode: Number(row.companySapCode) || 0,
    country: String(row.country ?? '').trim(),
    productCode: String(row.productCode ?? '').trim(),
    productCodeName: String(row.productCodeName ?? '').trim(),
    productContribution: Number(row.productContribution) || 0,
    companySapCodeBuyer: Number(row.companySapCodeBuyer) || 0,
  };
}
