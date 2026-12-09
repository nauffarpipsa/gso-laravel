import { api } from './api';

export type CompanyCurrency = {
  currencyCode: string;
  currencyName: string;
  symbol: string;
  isDefault: boolean;
};

const cache = new Map<string, CompanyCurrency[]>();

/**
 * Monedas de Company/Get para la compañía de la sesión, o para un companyId SAP.
 * La primera lectura queda en memoria; el resto de módulos reutiliza esa lista.
 */
export async function companyCurrencies(companyId?: string): Promise<CompanyCurrency[]> {
  const key = companyId?.trim() || 'session';
  const stored = cache.get(key);
  if (stored !== undefined) {
    return stored;
  }

  const res = await api.get<{ data: CompanyCurrency[] }>('/catalog/currencies', {
    params: key === 'session' ? undefined : { companyId: key },
  });
  const list = res.data.data ?? [];
  cache.set(key, list);

  return list;
}

export function defaultCompanyCurrency(list: readonly CompanyCurrency[]): string {
  return list.find((row) => row.isDefault)?.currencyCode ?? list[0]?.currencyCode ?? '';
}

export function clearCompanyCurrencies(): void {
  cache.clear();
}
