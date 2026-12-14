import * as XLSX from 'xlsx';
import type { ContributionCompanyPayload } from '../types';
import { CONTRIBUTION_COMPANY_FIELDS } from '../types';
import { toNumber } from './rowModel';

const ID_LABEL = 'ID Registro';
const SHEET = 'ContribucionSociedad';
const FILE = 'Plantilla_ContribucionSociedad.xlsx';

const IMPORT_ALIASES: Record<string, keyof ContributionCompanyPayload> = {
  'código compañía sap': 'companySapCode',
  'codigo compañia sap': 'companySapCode',
  'codigo compania sap': 'companySapCode',
  país: 'country',
  pais: 'country',
  'nombre sociedad': 'companyName',
  'nombre compañía': 'companyName',
  'nombre compania': 'companyName',
  'contribución sociedad': 'companyContribution',
  'contribucion sociedad': 'companyContribution',
  'contribución compañía': 'companyContribution',
  'contribucion compania': 'companyContribution',
  'contribución (%)': 'companyContribution',
  'contribucion (%)': 'companyContribution',
  'compañía sap compradora': 'companySapCodeBuyer',
  'compania sap compradora': 'companySapCodeBuyer',
  'nombre sociedad compradora': 'companyNameBuyer',
  'nombre compañía compradora': 'companyNameBuyer',
  'nombre compania compradora': 'companyNameBuyer',
  'id registro': 'idCompany',
  companysapcode: 'companySapCode',
  companyname: 'companyName',
  country: 'country',
  companycontribution: 'companyContribution',
  companysapcodebuyer: 'companySapCodeBuyer',
  companynamebuyer: 'companyNameBuyer',
  idcompany: 'idCompany',
};

const TEMPLATE_FIELDS = CONTRIBUTION_COMPANY_FIELDS.filter((field) => field.key !== 'companyNameBuyer');

const SAMPLE: (string | number)[] = [1000, 'Compañía ejemplo 001', 'PE', 10, 2000, ''];

function headers(): string[] {
  return [...TEMPLATE_FIELDS.map((field) => field.label), ID_LABEL];
}

function templateRow(row: ContributionCompanyPayload): (string | number)[] {
  return [...TEMPLATE_FIELDS.map((field) => row[field.key]), row.idCompany > 0 ? row.idCompany : ''];
}

export function downloadContributionTemplate(rows: ContributionCompanyPayload[]): void {
  const header = headers();
  const body = rows.length > 0 ? rows.map(templateRow) : [SAMPLE];

  const sheet = XLSX.utils.aoa_to_sheet([header, ...body]);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, SHEET);
  XLSX.writeFile(book, FILE);
}

export async function parseContributionExcel(file: File): Promise<ContributionCompanyPayload[]> {
  const buffer = await file.arrayBuffer();
  const book = XLSX.read(buffer, { type: 'array' });
  const first = book.SheetNames[0];
  if (!first) {
    return [];
  }
  const sheet = book.Sheets[first];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
  const out: ContributionCompanyPayload[] = [];

  for (const raw of rows) {
    const mapped: Partial<ContributionCompanyPayload> = {};
    for (const [header, value] of Object.entries(raw)) {
      const key = IMPORT_ALIASES[header.trim().toLowerCase()];
      if (!key) {
        continue;
      }
      if (key === 'idCompany') {
        const n = Number(value);
        mapped.idCompany = Number.isFinite(n) && n > 0 ? n : 0;
      } else if (key === 'companySapCode' || key === 'companyContribution' || key === 'companySapCodeBuyer') {
        mapped[key] = toNumber(value);
      } else {
        mapped[key] = String(value ?? '').trim();
      }
    }

    const companySapCode = toNumber(mapped.companySapCode);
    const country = String(mapped.country ?? '').trim();
    const companySapCodeBuyer = toNumber(mapped.companySapCodeBuyer);
    if (!companySapCode || !country || !companySapCodeBuyer) {
      continue;
    }

    out.push({
      idCompany: mapped.idCompany ?? 0,
      companySapCode,
      companyName: String(mapped.companyName ?? '').trim(),
      country,
      companyContribution: toNumber(mapped.companyContribution),
      companySapCodeBuyer,
      companyNameBuyer: String(mapped.companyNameBuyer ?? '').trim(),
    });
  }

  return out;
}
