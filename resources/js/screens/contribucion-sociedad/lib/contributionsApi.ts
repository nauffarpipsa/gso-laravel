import { api } from '../../../lib/api';
import type { ContributionCompanyPayload, ContributionCompanyRow } from '../types';

type DataEnvelope<T> = { data: T; message?: string };

export async function fetchContributions(signal?: AbortSignal): Promise<ContributionCompanyPayload[]> {
  const res = await api.get<DataEnvelope<ContributionCompanyPayload[]>>('/contribucion-sociedad', { signal });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function createContributionsBulk(
  records: ContributionCompanyPayload[],
): Promise<ContributionCompanyPayload[]> {
  const res = await api.post<DataEnvelope<ContributionCompanyPayload[]>>('/contribucion-sociedad/bulk', {
    records: records.map(toWriteRecord),
  });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function updateContributionsBulk(
  records: ContributionCompanyPayload[],
): Promise<ContributionCompanyPayload[]> {
  const res = await api.put<DataEnvelope<ContributionCompanyPayload[]>>('/contribucion-sociedad/bulk', {
    records: records.map(toWriteRecord),
  });
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function deleteContributionsBulk(ids: number[]): Promise<void> {
  await api.delete('/contribucion-sociedad/bulk', { data: { ids } });
}

export function toPayload(row: ContributionCompanyRow): ContributionCompanyPayload {
  return {
    idCompany: row._isNew ? 0 : row.idCompany,
    companySapCode: Number(row.companySapCode) || 0,
    companyName: String(row.companyName ?? '').trim(),
    country: String(row.country ?? '').trim(),
    companyContribution: Number(row.companyContribution) || 0,
    companySapCodeBuyer: Number(row.companySapCodeBuyer) || 0,
    companyNameBuyer: String(row.companyNameBuyer ?? '').trim(),
  };
}

function toWriteRecord(record: ContributionCompanyPayload): Omit<ContributionCompanyPayload, 'companyNameBuyer'> {
  return {
    idCompany: record.idCompany,
    companySapCode: record.companySapCode,
    companyName: record.companyName,
    country: record.country,
    companyContribution: record.companyContribution,
    companySapCodeBuyer: record.companySapCodeBuyer,
  };
}
