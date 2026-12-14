import type { ContributionCompanyFieldKey, ContributionCompanyPayload, ContributionCompanyRow } from '../types';
import { CONTRIBUTION_COMPANY_FIELDS } from '../types';

let newRowCounter = 0;

export function toNumber(value: unknown): number {
  if (value === '' || value === null || value === undefined) {
    return 0;
  }
  const n = Number(String(value).replace(',', '.'));
  return Number.isNaN(n) ? 0 : n;
}

/** 0.2 guardado en API se muestra como 20%. El valor persistido no cambia. */
export function formatContributionPercent(value: unknown): string {
  const percent = Math.round(toNumber(value) * 10000) / 100;
  const text = Number.isInteger(percent) ? String(percent) : percent.toFixed(2).replace(/0+$/, '').replace(/\.$/, '');

  return `${text}%`;
}

export function toModel(record: Partial<ContributionCompanyPayload>, isNew: boolean): ContributionCompanyRow {
  const rowId = isNew ? `new-${++newRowCounter}` : String(record.idCompany ?? 0);
  return {
    _rowId: rowId,
    _isNew: isNew,
    idCompany: isNew ? 0 : Number(record.idCompany ?? 0),
    companySapCode: toNumber(record.companySapCode),
    companyName: String(record.companyName ?? ''),
    country: String(record.country ?? ''),
    companyContribution: toNumber(record.companyContribution),
    companySapCodeBuyer: toNumber(record.companySapCodeBuyer),
    companyNameBuyer: String(record.companyNameBuyer ?? ''),
  };
}

export function snapshot(row: ContributionCompanyRow): Record<ContributionCompanyFieldKey, string | number> {
  const snap = {} as Record<ContributionCompanyFieldKey, string | number>;
  for (const field of CONTRIBUTION_COMPANY_FIELDS) {
    snap[field.key] = row[field.key];
  }
  return snap;
}

export function isRowModified(
  row: ContributionCompanyRow,
  original: Record<ContributionCompanyFieldKey, string | number> | undefined,
): boolean {
  if (row._isNew) {
    return true;
  }
  if (!original) {
    return true;
  }
  return CONTRIBUTION_COMPANY_FIELDS.some((field) => {
    if (field.number) {
      return toNumber(row[field.key]) !== toNumber(original[field.key]);
    }
    return String(row[field.key] ?? '').trim() !== String(original[field.key] ?? '').trim();
  });
}

export function validateRow(row: ContributionCompanyRow): ContributionCompanyFieldKey[] {
  const invalid: ContributionCompanyFieldKey[] = [];
  if (toNumber(row.companySapCode) === 0) {
    invalid.push('companySapCode');
  }
  if (String(row.country ?? '').trim() === '') {
    invalid.push('country');
  }
  if (Number.isNaN(Number(row.companyContribution))) {
    invalid.push('companyContribution');
  }
  if (toNumber(row.companySapCodeBuyer) === 0) {
    invalid.push('companySapCodeBuyer');
  }
  return invalid;
}
