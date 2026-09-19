import type {
  ContributionCategoryFieldKey,
  ContributionCategoryPayload,
  ContributionCategoryRow,
} from '../types';
import { CONTRIBUTION_CATEGORY_FIELDS } from '../types';

let newRowCounter = 0;

export function toNumber(value: unknown): number {
  if (value === '' || value === null || value === undefined) {
    return 0;
  }
  const n = Number(String(value).replace(',', '.'));
  return Number.isNaN(n) ? 0 : n;
}

export function toModel(record: Partial<ContributionCategoryPayload>, isNew: boolean): ContributionCategoryRow {
  const rowId = isNew ? `new-${++newRowCounter}` : String(record.idItem ?? 0);
  return {
    _rowId: rowId,
    _isNew: isNew,
    idItem: isNew ? 0 : Number(record.idItem ?? 0),
    companySapCode: toNumber(record.companySapCode),
    country: String(record.country ?? ''),
    categoryCode: String(record.categoryCode ?? ''),
    categoryCodeName: String(record.categoryCodeName ?? ''),
    categoryContribution: toNumber(record.categoryContribution),
    companySapCodeBuyer: toNumber(record.companySapCodeBuyer),
  };
}

export function snapshot(row: ContributionCategoryRow): Record<ContributionCategoryFieldKey, string | number> {
  const snap = {} as Record<ContributionCategoryFieldKey, string | number>;
  for (const field of CONTRIBUTION_CATEGORY_FIELDS) {
    snap[field.key] = row[field.key];
  }
  return snap;
}

export function isRowModified(
  row: ContributionCategoryRow,
  original: Record<ContributionCategoryFieldKey, string | number> | undefined,
): boolean {
  if (row._isNew) {
    return true;
  }
  if (!original) {
    return true;
  }
  return CONTRIBUTION_CATEGORY_FIELDS.some((field) => {
    if (field.number) {
      return toNumber(row[field.key]) !== toNumber(original[field.key]);
    }
    return String(row[field.key] ?? '').trim() !== String(original[field.key] ?? '').trim();
  });
}

export function validateRow(row: ContributionCategoryRow): ContributionCategoryFieldKey[] {
  const invalid: ContributionCategoryFieldKey[] = [];
  if (toNumber(row.companySapCode) === 0) {
    invalid.push('companySapCode');
  }
  if (String(row.country ?? '').trim() === '') {
    invalid.push('country');
  }
  if (String(row.categoryCode ?? '').trim() === '') {
    invalid.push('categoryCode');
  }
  if (Number.isNaN(Number(row.categoryContribution))) {
    invalid.push('categoryContribution');
  }
  if (toNumber(row.companySapCodeBuyer) === 0) {
    invalid.push('companySapCodeBuyer');
  }
  return invalid;
}
