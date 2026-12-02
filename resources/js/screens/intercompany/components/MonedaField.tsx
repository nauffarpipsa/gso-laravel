import { currenciesOf } from '../lib/currencies';
import type { DestinoState } from '../hooks/useDestino';

type MonedaFieldProps = {
  destino: DestinoState;
  disabled?: boolean;
  compact?: boolean;
  id?: string;
};

export function MonedaField({ destino, disabled = false, compact = false, id = 'ic-moneda' }: MonedaFieldProps) {
  const d = destino.destino;
  const company = destino.companias?.find((c) => c.companyId === d.proveedor);
  const monedas = currenciesOf(company);
  const emptyLabel = d.proveedor === null ? 'Seleccione proveedora…' : 'Sin monedas configuradas';

  return (
    <>
      <label htmlFor={id} className={`form-label fw-semibold${compact ? ' mb-1' : ''} required`}>
        Moneda
      </label>
      <select
        id={id}
        className={`form-select form-select-solid${compact ? ' form-select-sm' : ''}`}
        value={d.currency}
        disabled={disabled || d.proveedor === null || monedas.length === 0}
        onChange={(e) => destino.setDestino({ currency: e.target.value })}
      >
        {monedas.length === 0 ? <option value="">{emptyLabel}</option> : null}
        {monedas.map((m) => (
          <option key={m.currencyCode} value={m.currencyCode}>
            {m.currencyCode}
            {m.currencyName !== '' ? ` — ${m.currencyName}` : ''}
          </option>
        ))}
      </select>
    </>
  );
}
