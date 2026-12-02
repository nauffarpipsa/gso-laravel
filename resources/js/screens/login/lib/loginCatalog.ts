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

/**
 * Country/GetByCompany: sapCode, applicationId, companyProductId, countryId, name, currency.
 * typeCompany se omite: el groupCode es companyGroup del combobox GetCompanies.
 */
export function normalizeCountryRow(item: CountryRow, mode: CatalogMode = 'pipsa'): CatalogEntry | null {
  const countryId = pick(item, 'countryId', 'CountryId', 'countryCode', 'CountryCode').toUpperCase();
  const sapCode = pick(item, 'sapCode', 'SapCode');
  const applicationId = pick(item, 'applicationId', 'ApplicationId', 'appId', 'AppId');
  const companyProductId = pick(item, 'companyProductId', 'CompanyProductId');
  const currency = pick(item, 'currency', 'Currency').toUpperCase();
  const countryName = titleCase(pick(item, 'name', 'Name') || countryId);

  if (countryId === '') {
    return null;
  }

  if (mode === 'pipsa' && (sapCode === '' || applicationId === '')) {
    return null;
  }

  return {
    sapCode,
    countryId,
    applicationId: applicationId !== '' ? applicationId : '0',
    companyProductId,
    currency,
    countryName,
    label: countryName,
  };
}

/**
 * PIMFG es otro groupCode: el catálogo ya viene filtrado. Si hay dos filas del mismo país, se distingue por sapCode.
 */
export function labelCountryOptions(catalog: CatalogEntry[]): CatalogEntry[] {
  const counts = new Map<string, number>();
  for (const entry of catalog) {
    counts.set(entry.countryId, (counts.get(entry.countryId) ?? 0) + 1);
  }

  return catalog
    .map((entry) => {
      const duplicateCountry = (counts.get(entry.countryId) ?? 0) > 1;
      const label = duplicateCountry ? `${entry.countryName} (${entry.sapCode})` : entry.countryName;

      return { ...entry, label };
    })
    .sort((a, b) => a.label.localeCompare(b.label, 'es'));
}

function titleCase(value: string): string {
  return value.replace(/\w\S*/g, (text) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase());
}
