import type { CatalogEntry } from '../../../types/auth';

export type CountryRow = Record<string, unknown>;

export type CatalogMode = 'pipsa' | 'legacy';

function pick(item: CountryRow, ...keys: string[]): string {
  for (const key of keys) {
    const value = item[key];
    if (value != null && String(value).trim() !== '') {
      return String(value).trim();
    }
  }

  return '';
}

function titleCase(value: string): string {
  return value.replace(/\w\S*/g, (text) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase());
}

/**
 * Nauffar solo exige countryId (compañía fija DW). Pipsa exige sapCode + typeCompany + applicationId.
 * companyNumber viene de la fila del catálogo (sesión), no del tenant.
 */
export function normalizeCountryRow(item: CountryRow, mode: CatalogMode = 'pipsa'): CatalogEntry | null {
  const countryId = pick(item, 'countryId', 'CountryId', 'countryCode', 'CountryCode').toUpperCase();
  const sapCode = pick(item, 'sapCode', 'SapCode');
  const typeCompany = pick(item, 'typeCompany', 'TypeCompany', 'company', 'Company');
  const applicationId = pick(item, 'applicationId', 'ApplicationId', 'appId', 'AppId');
  const companyNumber = pick(item, 'companyNumber', 'CompanyNumber') || sapCode;

  if (countryId === '') {
    return null;
  }

  if (mode === 'pipsa' && (sapCode === '' || typeCompany === '' || applicationId === '')) {
    return null;
  }

  const countryName = titleCase(pick(item, 'name', 'Name') || countryId);

  return {
    sapCode,
    countryId,
    typeCompany: typeCompany !== '' ? typeCompany : mode === 'legacy' ? 'DW' : typeCompany,
    applicationId: applicationId !== '' ? applicationId : '0',
    companyNumber,
    countryName,
    label: countryName,
  };
}

function companyCode(entry: CatalogEntry): string {
  return entry.typeCompany !== '' ? entry.typeCompany : entry.sapCode;
}

/**
 * PIMFG es otra sociedad SAP de Honduras: se lista como país extra «Honduras (PIMFG)».
 */
export function labelCountryOptions(catalog: CatalogEntry[]): CatalogEntry[] {
  const counts = new Map<string, number>();
  for (const entry of catalog) {
    counts.set(entry.countryId, (counts.get(entry.countryId) ?? 0) + 1);
  }

  return catalog
    .map((entry) => {
      const code = companyCode(entry);
      const duplicateCountry = (counts.get(entry.countryId) ?? 0) > 1;
      const pimfg = code.toUpperCase() === 'PIMFG';
      const label = duplicateCountry || pimfg ? `${entry.countryName} (${code})` : entry.countryName;

      return { ...entry, label };
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}
