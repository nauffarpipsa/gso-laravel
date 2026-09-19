import * as XLSX from 'xlsx';
import type { AffiliatePayload } from '../types';
import { AFFILIATE_FIELDS } from '../types';
import { toBoolean, toNumber } from './rowModel';

const ID_LABEL = 'ID Registro';
const SHEET = 'HomologacionAfiliadas';
const FILE = 'Plantilla_HomologacionAfiliadas.xlsx';

const IMPORT_ALIASES: Record<string, keyof AffiliatePayload | 'id'> = {
  'compañía proveedora': 'providerCompanyId',
  'compania proveedora': 'providerCompanyId',
  'ítem proveedor': 'providerItemId',
  'item proveedor': 'providerItemId',
  'compañía compradora': 'buyerCompanyId',
  'compania compradora': 'buyerCompanyId',
  'ítem comprador': 'buyerItemId',
  'item comprador': 'buyerItemId',
  'descripción ítem comprador': 'buyerItemDescription',
  'descripcion item comprador': 'buyerItemDescription',
  'descripción del ítem comprador': 'buyerItemDescription',
  activo: 'isActive',
  'id registro': 'id',
  providercompanyid: 'providerCompanyId',
  provideritemid: 'providerItemId',
  buyercompanyid: 'buyerCompanyId',
  buyeritemid: 'buyerItemId',
  buyeritemdescription: 'buyerItemDescription',
  isactive: 'isActive',
  id: 'id',
};

const SAMPLE: (string | number)[] = [
  1000,
  'DW-ITEM-001',
  2000,
  'PI-ITEM-001',
  'Descripción del ítem comprador',
  'Sí',
  '',
];

function headers(): string[] {
  return [...AFFILIATE_FIELDS.map((f) => f.label), ID_LABEL];
}

export function downloadAffiliateTemplate(rows: AffiliatePayload[]): void {
  const header = headers();
  const body =
    rows.length > 0
      ? rows.map((r) => [
          r.providerCompanyId,
          r.providerItemId,
          r.buyerCompanyId,
          r.buyerItemId,
          r.buyerItemDescription,
          r.isActive ? 'Sí' : 'No',
          r.id > 0 ? r.id : '',
        ])
      : [SAMPLE];

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, SHEET);
  XLSX.writeFile(book, FILE);
}

export async function parseAffiliateExcel(file: File): Promise<AffiliatePayload[]> {
  const buffer = await file.arrayBuffer();
  const book = XLSX.read(buffer, { type: 'array' });
  const first = book.SheetNames[0];
  if (!first) {
    return [];
  }
  const sheet = book.Sheets[first];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const out: AffiliatePayload[] = [];

  for (const raw of rows) {
    const mapped: Partial<AffiliatePayload> = {};
    for (const [header, value] of Object.entries(raw)) {
      const key = IMPORT_ALIASES[header.trim().toLowerCase()];
      if (!key) {
        continue;
      }
      if (key === 'isActive') {
        mapped.isActive = toBoolean(value);
      } else if (key === 'id') {
        const n = Number(value);
        mapped.id = Number.isFinite(n) && n > 0 ? n : 0;
      } else if (key === 'providerCompanyId' || key === 'buyerCompanyId') {
        mapped[key] = toNumber(value);
      } else {
        mapped[key] = String(value ?? '').trim();
      }
    }

    const providerCompanyId = toNumber(mapped.providerCompanyId);
    const providerItemId = String(mapped.providerItemId ?? '').trim();
    const buyerCompanyId = toNumber(mapped.buyerCompanyId);
    const buyerItemId = String(mapped.buyerItemId ?? '').trim();
    if (!providerCompanyId || !providerItemId || !buyerCompanyId || !buyerItemId) {
      continue;
    }

    out.push({
      id: mapped.id ?? 0,
      providerCompanyId,
      providerItemId,
      buyerCompanyId,
      buyerItemId,
      buyerItemDescription: String(mapped.buyerItemDescription ?? '').trim(),
      isActive: mapped.isActive ?? true,
    });
  }

  return out;
}
