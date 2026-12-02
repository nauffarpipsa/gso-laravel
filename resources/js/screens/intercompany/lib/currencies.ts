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

export function isCrossCompanyPoPair(
  customerCompanyId: number,
  supplierCompanyId: number,
  ids: string[],
): boolean {
  const customer = String(customerCompanyId);
  const supplier = String(supplierCompanyId);

  return customer !== supplier && ids.includes(customer) && ids.includes(supplier);
}
