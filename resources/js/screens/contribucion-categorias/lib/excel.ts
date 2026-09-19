import * as XLSX from 'xlsx';
import type { ContributionCategoryPayload } from '../types';
import { CONTRIBUTION_CATEGORY_FIELDS } from '../types';
import { toNumber } from './rowModel';

const ID_LABEL = 'ID Registro';
const SHEET = 'ContribucionCategoria';
const FILE = 'Plantilla_ContribucionCategoria.xlsx';

const IMPORT_ALIASES: Record<string, keyof ContributionCategoryPayload | 'idItem'> = {
  'código compañía sap': 'companySapCode',
  'codigo compañia sap': 'companySapCode',
  'codigo compania sap': 'companySapCode',
  país: 'country',
  pais: 'country',
  'código categoría': 'categoryCode',
  'codigo categoria': 'categoryCode',
  'código categoria': 'categoryCode',
  'nombre categoría': 'categoryCodeName',
  'nombre categoria': 'categoryCodeName',
  'contribución categoría': 'categoryContribution',
  'contribucion categoria': 'categoryContribution',
  'contribución (%)': 'categoryContribution',
  'contribucion (%)': 'categoryContribution',
  'compañía sap compradora': 'companySapCodeBuyer',
  'compania sap compradora': 'companySapCodeBuyer',
  'id registro': 'idItem',
  companysapcode: 'companySapCode',
  country: 'country',
  categorycode: 'categoryCode',
  categorycodename: 'categoryCodeName',
  categorycontribution: 'categoryContribution',
  companysapcodebuyer: 'companySapCodeBuyer',
  iditem: 'idItem',
  'cód. categoría': 'categoryCode',
  'cod. categoria': 'categoryCode',
};

const SAMPLE: (string | number)[] = [1000, 'PE', 'CAT-001', 'Categoría ejemplo', 12.5, 2000, ''];

function headers(): string[] {
  return [...CONTRIBUTION_CATEGORY_FIELDS.map((f) => f.label), ID_LABEL];
}

export function downloadCategoryTemplate(rows: ContributionCategoryPayload[]): void {
  const header = headers();
  const body =
    rows.length > 0
      ? rows.map((r) => [
          r.companySapCode,
          r.country,
          r.categoryCode,
          r.categoryCodeName,
          r.categoryContribution,
          r.companySapCodeBuyer,
          r.idItem > 0 ? r.idItem : '',
        ])
      : [SAMPLE];

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, SHEET);
  XLSX.writeFile(book, FILE);
}

export async function parseCategoryExcel(file: File): Promise<ContributionCategoryPayload[]> {
  const buffer = await file.arrayBuffer();
  const book = XLSX.read(buffer, { type: 'array' });
  const first = book.SheetNames[0];
  if (!first) {
    return [];
  }
  const sheet = book.Sheets[first];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const out: ContributionCategoryPayload[] = [];

  for (const raw of rows) {
    const mapped: Partial<ContributionCategoryPayload> = {};
    for (const [header, value] of Object.entries(raw)) {
      const key = IMPORT_ALIASES[header.trim().toLowerCase()];
      if (!key) {
        continue;
      }
      if (key === 'idItem') {
        const n = Number(value);
        mapped.idItem = Number.isFinite(n) && n > 0 ? n : 0;
      } else if (
        key === 'companySapCode' ||
        key === 'companySapCodeBuyer' ||
        key === 'categoryContribution'
      ) {
        mapped[key] = toNumber(value);
      } else {
        mapped[key] = String(value ?? '').trim();
      }
    }

    const companySapCode = toNumber(mapped.companySapCode);
    const country = String(mapped.country ?? '').trim();
    const categoryCode = String(mapped.categoryCode ?? '').trim();
    const companySapCodeBuyer = toNumber(mapped.companySapCodeBuyer);
    if (!companySapCode || !country || !categoryCode || !companySapCodeBuyer) {
      continue;
    }

    out.push({
      idItem: mapped.idItem ?? 0,
      companySapCode,
      country,
      categoryCode,
      categoryCodeName: String(mapped.categoryCodeName ?? '').trim(),
      categoryContribution: toNumber(mapped.categoryContribution),
      companySapCodeBuyer,
    });
  }

  return out;
}
