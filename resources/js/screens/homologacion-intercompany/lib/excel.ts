import * as XLSX from 'xlsx';
import type { MappingPayload } from '../types';
import { MAPPING_FIELDS } from '../types';
import { toBoolean } from './rowModel';

const ID_LABEL = 'ID Registro';
const SHEET = 'HomologacionIntercompany';
const FILE = 'Plantilla_HomologacionIntercompany.xlsx';

const IMPORT_ALIASES: Record<string, keyof MappingPayload | 'mappingId'> = {
  'compañía nueva': 'newCompanyId',
  'compania nueva': 'newCompanyId',
  'compañía anterior': 'oldCompanyId',
  'compania anterior': 'oldCompanyId',
  'código nuevo': 'newCode',
  'codigo nuevo': 'newCode',
  'código anterior': 'oldCode',
  'codigo anterior': 'oldCode',
  'descripción nueva': 'newDescription',
  'descripcion nueva': 'newDescription',
  'descripción anterior': 'oldDescription',
  'descripcion anterior': 'oldDescription',
  activo: 'isActive',
  'id registro': 'mappingId',
  newcompanyid: 'newCompanyId',
  oldcompanyid: 'oldCompanyId',
  newcode: 'newCode',
  oldcode: 'oldCode',
  newdescription: 'newDescription',
  olddescription: 'oldDescription',
  isactive: 'isActive',
  mappingid: 'mappingId',
};

const SAMPLE: (string | number)[] = [
  'COMP-NEW-001',
  'COMP-OLD-001',
  'NEW-CODE-001',
  'OLD-CODE-001',
  'Descripción del código nuevo',
  'Descripción del código anterior',
  'Sí',
  '',
];

function headers(): string[] {
  return [...MAPPING_FIELDS.map((f) => f.label), ID_LABEL];
}

export function downloadMappingTemplate(rows: MappingPayload[]): void {
  const header = headers();
  const body =
    rows.length > 0
      ? rows.map((r) => [
          r.newCompanyId,
          r.oldCompanyId,
          r.newCode,
          r.oldCode,
          r.newDescription,
          r.oldDescription,
          r.isActive ? 'Sí' : 'No',
          r.mappingId > 0 ? r.mappingId : '',
        ])
      : [SAMPLE];

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, SHEET);
  XLSX.writeFile(book, FILE);
}

export async function parseMappingExcel(file: File): Promise<MappingPayload[]> {
  const buffer = await file.arrayBuffer();
  const book = XLSX.read(buffer, { type: 'array' });
  const first = book.SheetNames[0];
  if (!first) {
    return [];
  }
  const sheet = book.Sheets[first];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const out: MappingPayload[] = [];

  for (const raw of rows) {
    const mapped: Partial<MappingPayload> = {};
    for (const [header, value] of Object.entries(raw)) {
      const key = IMPORT_ALIASES[header.trim().toLowerCase()];
      if (!key) {
        continue;
      }
      if (key === 'isActive') {
        mapped.isActive = toBoolean(value);
      } else if (key === 'mappingId') {
        const n = Number(value);
        mapped.mappingId = Number.isFinite(n) && n > 0 ? n : 0;
      } else {
        mapped[key] = String(value ?? '').trim();
      }
    }

    const newCompanyId = String(mapped.newCompanyId ?? '').trim();
    const oldCompanyId = String(mapped.oldCompanyId ?? '').trim();
    const newCode = String(mapped.newCode ?? '').trim();
    const oldCode = String(mapped.oldCode ?? '').trim();
    if (!newCompanyId || !oldCompanyId || !newCode || !oldCode) {
      continue;
    }

    out.push({
      mappingId: mapped.mappingId ?? 0,
      newCompanyId,
      oldCompanyId,
      newCode,
      oldCode,
      newDescription: String(mapped.newDescription ?? '').trim(),
      oldDescription: String(mapped.oldDescription ?? '').trim(),
      isActive: mapped.isActive ?? true,
    });
  }

  return out;
}
