import type { MappingFieldKey, MappingPayload, MappingRow } from '../types';
import { MAPPING_FIELDS } from '../types';

let newRowCounter = 0;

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

export function toModel(record: Partial<MappingPayload>, isNew: boolean): MappingRow {
  const rowId = isNew ? `new-${++newRowCounter}` : String(record.mappingId ?? 0);
  return {
    _rowId: rowId,
    _isNew: isNew,
    mappingId: isNew ? 0 : Number(record.mappingId ?? 0),
    newCompanyId: String(record.newCompanyId ?? ''),
    oldCompanyId: String(record.oldCompanyId ?? ''),
    newCode: String(record.newCode ?? ''),
    oldCode: String(record.oldCode ?? ''),
    newDescription: String(record.newDescription ?? ''),
    oldDescription: String(record.oldDescription ?? ''),
    isActive: record.isActive === undefined ? true : toBoolean(record.isActive),
  };
}

export function snapshot(row: MappingRow): Record<MappingFieldKey, string | boolean> {
  const snap = {} as Record<MappingFieldKey, string | boolean>;
  for (const field of MAPPING_FIELDS) {
    snap[field.key] = row[field.key];
  }
  return snap;
}

export function isRowModified(
  row: MappingRow,
  original: Record<MappingFieldKey, string | boolean> | undefined,
): boolean {
  if (row._isNew) {
    return true;
  }
  if (!original) {
    return true;
  }
  return MAPPING_FIELDS.some((field) => {
    if (field.boolean) {
      return toBoolean(row[field.key]) !== toBoolean(original[field.key]);
    }
    return String(row[field.key] ?? '').trim() !== String(original[field.key] ?? '').trim();
  });
}

export function validateRow(row: MappingRow): MappingFieldKey[] {
  const invalid: MappingFieldKey[] = [];
  for (const field of MAPPING_FIELDS) {
    if (!field.required) {
      continue;
    }
    if (String(row[field.key] ?? '').trim() === '') {
      invalid.push(field.key);
    }
  }
  return invalid;
}
