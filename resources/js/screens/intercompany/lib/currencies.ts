import type { Compania, MonedaCompania } from './types';

export function currenciesOf(company: Compania | undefined): MonedaCompania[] {
  return company?.listCurrencies ?? [];
}

export function defaultCurrencyOf(company: Compania | undefined): string {
  const list = currenciesOf(company);

  return list.find((m) => m.isDefault)?.currencyCode ?? list[0]?.currencyCode ?? '';
}

export function currencyAllowed(company: Compania | undefined, code: string): boolean {
  return currenciesOf(company).some((m) => m.currencyCode === code);
}

/** Company/Get a veces no trae listCurrencies: usar las de config/solicitud. */
export function catalogCurrencies(company: Compania | undefined, fallback: string[], defaultCode: string): MonedaCompania[] {
  const list = currenciesOf(company);
  if (list.length > 0) {
    return list;
  }

  return fallback.map((currencyCode) => ({
    currencyCode,
    currencyName: '',
    symbol: '',
    isDefault: currencyCode === defaultCode,
  }));
}

export function resolveCurrency(company: Compania | undefined, current: string, fallback: string): string {
  if (current !== '' && (currenciesOf(company).length === 0 || currencyAllowed(company, current))) {
    return current;
  }

  return defaultCurrencyOf(company) || fallback;
}

export function isCrossCompanyPoPair(
  customerCompanyId: number,
  supplierCompanyId: number,
  ids: string[],
): boolean {
  const customer = String(customerCompanyId);
  const supplier = String(supplierCompanyId);

  return customer !== supplier && ids.includes(customer) && ids.includes(supplier);
}
