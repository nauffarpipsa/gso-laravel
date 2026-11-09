import * as XLSX from 'xlsx';
import type { ContributionPayload } from '../types';
import { CONTRIBUTION_FIELDS } from '../types';
import { toNumber } from './rowModel';

const ID_LABEL = 'ID Registro';
const SHEET = 'ContribucionProducto';
const FILE = 'Plantilla_ContribucionProducto.xlsx';

const IMPORT_ALIASES: Record<string, keyof ContributionPayload | 'idItem'> = {
  'código compañía sap': 'companySapCode',
  'codigo compañia sap': 'companySapCode',
  'codigo compania sap': 'companySapCode',
  país: 'country',
  pais: 'country',
  'código producto': 'productCode',
  'codigo producto': 'productCode',
  'nombre producto': 'productCodeName',
  'contribución producto': 'productContribution',
  'contribucion producto': 'productContribution',
  'contribución (%)': 'productContribution',
  'contribucion (%)': 'productContribution',
  'compañía sap compradora': 'companySapCodeBuyer',
  'compania sap compradora': 'companySapCodeBuyer',
  'id registro': 'idItem',
  companysapcode: 'companySapCode',
  country: 'country',
  productcode: 'productCode',
  productcodename: 'productCodeName',
  productcontribution: 'productContribution',
  companysapcodebuyer: 'companySapCodeBuyer',
  iditem: 'idItem',
};

const SAMPLE: (string | number)[] = [1000, 'PE', 'PROD-001', 'Producto ejemplo', 10, 2000, ''];

function headers(): string[] {
  return [...CONTRIBUTION_FIELDS.map((f) => f.label), ID_LABEL];
}

export function downloadContributionTemplate(rows: ContributionPayload[]): void {
  const header = headers();
  const body =
    rows.length > 0
      ? rows.map((r) => [
          r.companySapCode,
          r.country,
          r.productCode,
          r.productCodeName,
          r.productContribution,
          r.companySapCodeBuyer,
          r.idItem > 0 ? r.idItem : '',
        ])
      : [SAMPLE];

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, SHEET);
  XLSX.writeFile(book, FILE);
}

export async function parseContributionExcel(file: File): Promise<ContributionPayload[]> {
  const buffer = await file.arrayBuffer();
  const book = XLSX.read(buffer, { type: 'array' });
  const first = book.SheetNames[0];
  if (!first) {
    return [];
  }
  const sheet = book.Sheets[first];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const out: ContributionPayload[] = [];

  for (const raw of rows) {
    const mapped: Partial<ContributionPayload> = {};
    for (const [header, value] of Object.entries(raw)) {
      const key = IMPORT_ALIASES[header.trim().toLowerCase()];
      if (!key) {
        continue;
      }
      if (key === 'idItem') {
        const n = Number(value);
        mapped.idItem = Number.isFinite(n) && n > 0 ? n : 0;
      } else if (key === 'companySapCode' || key === 'companySapCodeBuyer' || key === 'productContribution') {
        mapped[key] = toNumber(value);
      } else {
        mapped[key] = String(value ?? '').trim();
      }
    }

    const companySapCode = toNumber(mapped.companySapCode);
    const country = String(mapped.country ?? '').trim();
    const productCode = String(mapped.productCode ?? '').trim();
    const companySapCodeBuyer = toNumber(mapped.companySapCodeBuyer);
    if (!companySapCode || !country || !productCode || !companySapCodeBuyer) {
      continue;
    }

    out.push({
      idItem: mapped.idItem ?? 0,
      companySapCode,
      country,
      productCode,
      productCodeName: String(mapped.productCodeName ?? '').trim(),
      productContribution: toNumber(mapped.productContribution),
      companySapCodeBuyer,
    });
  }

  return out;
}
