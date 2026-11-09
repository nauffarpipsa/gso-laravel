import type { AffiliateFieldKey, AffiliatePayload, AffiliateRow } from '../types';
import { AFFILIATE_FIELDS } from '../types';

let newRowCounter = 0;

export function toNumber(value: unknown): number {
  if (value === '' || value === null || value === undefined) {
    return 0;
  }
  const n = Number(String(value).replace(',', '.'));
  return Number.isNaN(n) ? 0 : n;
}

export function toBoolean(value: unknown): boolean {
  if (value === true || value === 1) {
    return true;
  }
  if (value === false || value === 0) {
    return false;
  }
  const s = String(value ?? '')
    .trim()
    .toLowerCase();
  if (['', '0', 'false', 'no', 'off', 'inactivo', 'inactive'].includes(s)) {
    return false;
  }
  if (['1', 'true', 'si', 'sí', 'yes', 'on', 'activo', 'active'].includes(s)) {
    return true;
  }
  return Boolean(value);
}

export function toModel(record: Partial<AffiliatePayload>, isNew: boolean): AffiliateRow {
  const rowId = isNew ? `new-${++newRowCounter}` : String(record.id ?? 0);
  return {
    _rowId: rowId,
    _isNew: isNew,
    id: isNew ? 0 : Number(record.id ?? 0),
    providerCompanyId: toNumber(record.providerCompanyId),
    providerItemId: String(record.providerItemId ?? ''),
    buyerCompanyId: toNumber(record.buyerCompanyId),
    buyerItemId: String(record.buyerItemId ?? ''),
    buyerItemDescription: String(record.buyerItemDescription ?? ''),
    isActive: record.isActive === undefined ? true : toBoolean(record.isActive),
  };
}

export function snapshot(row: AffiliateRow): Record<AffiliateFieldKey, string | number | boolean> {
  const snap = {} as Record<AffiliateFieldKey, string | number | boolean>;
  for (const field of AFFILIATE_FIELDS) {
    snap[field.key] = row[field.key];
  }
  return snap;
}

export function isRowModified(
  row: AffiliateRow,
  original: Record<AffiliateFieldKey, string | number | boolean> | undefined,
): boolean {
  if (row._isNew) {
    return true;
  }
  if (!original) {
    return true;
  }
  return AFFILIATE_FIELDS.some((field) => {
    if (field.boolean) {
      return toBoolean(row[field.key]) !== toBoolean(original[field.key]);
    }
    if (field.number) {
      return toNumber(row[field.key]) !== toNumber(original[field.key]);
    }
    return String(row[field.key] ?? '').trim() !== String(original[field.key] ?? '').trim();
  });
}

export function validateRow(row: AffiliateRow): AffiliateFieldKey[] {
  const invalid: AffiliateFieldKey[] = [];
  if (toNumber(row.providerCompanyId) === 0) {
    invalid.push('providerCompanyId');
  }
  if (String(row.providerItemId ?? '').trim() === '') {
    invalid.push('providerItemId');
  }
  if (toNumber(row.buyerCompanyId) === 0) {
    invalid.push('buyerCompanyId');
  }
  if (String(row.buyerItemId ?? '').trim() === '') {
    invalid.push('buyerItemId');
  }
  return invalid;
}
