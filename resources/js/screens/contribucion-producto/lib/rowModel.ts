import type { ContributionFieldKey, ContributionPayload, ContributionRow } from '../types';
import { CONTRIBUTION_FIELDS } from '../types';

let newRowCounter = 0;

export function toNumber(value: unknown): number {
  if (value === '' || value === null || value === undefined) {
    return 0;
  }
  const n = Number(String(value).replace(',', '.'));
  return Number.isNaN(n) ? 0 : n;
}

export function toModel(record: Partial<ContributionPayload>, isNew: boolean): ContributionRow {
  const rowId = isNew ? `new-${++newRowCounter}` : String(record.idItem ?? 0);
  return {
    _rowId: rowId,
    _isNew: isNew,
    idItem: isNew ? 0 : Number(record.idItem ?? 0),
    companySapCode: toNumber(record.companySapCode),
    country: String(record.country ?? ''),
    productCode: String(record.productCode ?? ''),
    productCodeName: String(record.productCodeName ?? ''),
    productContribution: toNumber(record.productContribution),
    companySapCodeBuyer: toNumber(record.companySapCodeBuyer),
  };
}

export function snapshot(row: ContributionRow): Record<ContributionFieldKey, string | number> {
  const snap = {} as Record<ContributionFieldKey, string | number>;
  for (const field of CONTRIBUTION_FIELDS) {
    snap[field.key] = row[field.key];
  }
  return snap;
}

export function isRowModified(
  row: ContributionRow,
  original: Record<ContributionFieldKey, string | number> | undefined,
): boolean {
  if (row._isNew) {
    return true;
  }
  if (!original) {
    return true;
  }
  return CONTRIBUTION_FIELDS.some((field) => {
    if (field.number) {
      return toNumber(row[field.key]) !== toNumber(original[field.key]);
    }
    return String(row[field.key] ?? '').trim() !== String(original[field.key] ?? '').trim();
  });
}

export function validateRow(row: ContributionRow): ContributionFieldKey[] {
  const invalid: ContributionFieldKey[] = [];
  if (toNumber(row.companySapCode) === 0) {
    invalid.push('companySapCode');
  }
  if (String(row.country ?? '').trim() === '') {
    invalid.push('country');
  }
  if (String(row.productCode ?? '').trim() === '') {
    invalid.push('productCode');
  }
  if (Number.isNaN(Number(row.productContribution))) {
    invalid.push('productContribution');
  }
  if (toNumber(row.companySapCodeBuyer) === 0) {
    invalid.push('companySapCodeBuyer');
  }
  return invalid;
}
