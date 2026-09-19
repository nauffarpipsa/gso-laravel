import { api } from '../../../lib/api';
import type { ContributionCategoryPayload, ContributionCategoryRow } from '../types';

type DataEnvelope<T> = { data: T; message?: string };

export async function fetchCategories(signal?: AbortSignal): Promise<ContributionCategoryPayload[]> {
  const res = await api.get<DataEnvelope<ContributionCategoryPayload[]>>('/contribucion-categorias', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function createCategoriesBulk(
  records: ContributionCategoryPayload[],
): Promise<ContributionCategoryPayload[]> {
  const res = await api.post<DataEnvelope<ContributionCategoryPayload[]>>('/contribucion-categorias/bulk', {
    records,
  });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function updateCategoriesBulk(
  records: ContributionCategoryPayload[],
): Promise<ContributionCategoryPayload[]> {
  const res = await api.put<DataEnvelope<ContributionCategoryPayload[]>>('/contribucion-categorias/bulk', {
    records,
  });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function deleteCategoriesBulk(ids: number[]): Promise<void> {
  await api.delete('/contribucion-categorias/bulk', { data: { ids } });
}

export function toPayload(row: ContributionCategoryRow): ContributionCategoryPayload {
  return {
    idItem: row._isNew ? 0 : row.idItem,
    companySapCode: Number(row.companySapCode) || 0,
    country: String(row.country ?? '').trim(),
    categoryCode: String(row.categoryCode ?? '').trim(),
    categoryCodeName: String(row.categoryCodeName ?? '').trim(),
    categoryContribution: Number(row.categoryContribution) || 0,
    companySapCodeBuyer: Number(row.companySapCodeBuyer) || 0,
  };
}
