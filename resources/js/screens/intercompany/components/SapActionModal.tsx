import { useEffect, useState } from 'react';
import { ScreenModal } from '../../../components/ScreenModal';
import { apiErrorMessage } from '../../../lib/apiError';
import {
  companyCurrencies,
  defaultCompanyCurrency,
  type CompanyCurrency,
} from '../../../lib/companyCurrencies';
import { intercompanyApi } from '../lib/intercompanyApi';
import { todayIso } from '../lib/solicitudStatus';
import type { IntercompanyConfig, SapResult, Solicitud } from '../lib/types';
import { DecimalInput } from './DecimalInput';
import type { SapKind } from './SapActionBar';

type SapActionModalProps = {
  kind: SapKind;
  solicitud: Solicitud;
  config: IntercompanyConfig;
  busy?: boolean;
  /** PurchaseOrders pidió las tasas de cambio; se muestran los campos y se reenvía. */
  pideTasas?: boolean;
  onConfirm: (run: () => Promise<SapResult>) => void;
  onClose: () => void;
};

const TITLE: Record<SapKind, string> = {
  factura: 'Crear factura (venta directa)',
  entregaSaliente: 'Reintentar entrega saliente',
  pedidoCompra: 'Crear pedido de compra',
  entregaEntrante: 'Crear entrega entrante',
  facturaProveedor: 'Crear factura de proveedor',
};

function usesCompanyCurrency(kind: SapKind): boolean {
  return kind === 'pedidoCompra' || kind === 'facturaProveedor';
}

export function SapActionModal({
  kind,
  solicitud,
  config,
  busy = false,
  pideTasas = false,
  onConfirm,
  onClose,
}: SapActionModalProps) {
  const sinFlete =
    solicitud.headSapcode !== null &&
    config.skipFreightRules.some(
      (rule) =>
        rule.headSapcode === solicitud.headSapcode && rule.supplierCompanyId === String(solicitud.supplierCompanyId),
    );
  const [freight, setFreight] = useState(0);
  const [currency, setCurrency] = useState('');
  const [monedas, setMonedas] = useState<CompanyCurrency[]>([]);
  const [monedasError, setMonedasError] = useState<string | null>(null);
  const [freightUsd, setFreightUsd] = useState(sinFlete ? 0 : solicitud.freightUsd);
  const [tasaOrden, setTasaOrden] = useState(0);
  const [tasaSolicitud, setTasaSolicitud] = useState(0);
  const [date, setDate] = useState(todayIso());

  useEffect(() => {
    if (!usesCompanyCurrency(kind)) {
      return;
    }
    let alive = true;
    companyCurrencies()
      .then((list) => {
        if (!alive) {
          return;
        }
        setMonedas(list);
        const preferred = list.some((row) => row.currencyCode === solicitud.currency)
          ? solicitud.currency
          : defaultCompanyCurrency(list);
        setCurrency(preferred);
      })
      .catch((err: unknown) => {
        if (alive) {
          setMonedasError(apiErrorMessage(err, 'No fue posible cargar las monedas de la compañía'));
        }
      });

    return () => {
      alive = false;
    };
  }, [kind, solicitud.currency]);

  /** Cliente GT con otra moneda: PurchaseOrders convierte importes y flete; el flete USD no aplica. */
  const convierteApi = kind === 'pedidoCompra' && solicitud.customerCountryCode === 'GT' && currency !== '' && currency !== solicitud.currency;
  const pideTasaOrden = convierteApi && pideTasas && currency !== 'USD';
  const pideTasaSolicitud = convierteApi && pideTasas && solicitud.currency !== 'USD';
  const needsFreightUsd = kind === 'pedidoCompra' && currency === 'USD' && !sinFlete && !convierteApi;
  const fleteUsdExcedido = kind === 'factura' && !sinFlete && solicitud.currency === 'USD' && freight > config.maxFreightUsd;
  const invalid =
    (kind === 'factura' && !(freight >= 0)) ||
    fleteUsdExcedido ||
    (needsFreightUsd && !(freightUsd >= 0)) ||
    (pideTasaOrden && !(tasaOrden > 0)) ||
    (pideTasaSolicitud && !(tasaSolicitud > 0)) ||
    (kind === 'facturaProveedor' && date === '') ||
    (usesCompanyCurrency(kind) && (currency === '' || monedasError !== null));

  function confirm() {
    const id = solicitud.id;
    const runners: Record<SapKind, () => Promise<SapResult>> = {
      factura: () => intercompanyApi.factura(id, sinFlete ? 0 : freight),
      entregaSaliente: () => intercompanyApi.entregaSaliente(id),
      pedidoCompra: () =>
        intercompanyApi.pedidoCompra(
          id,
          currency,
          currency === 'USD' && !convierteApi ? freightUsd : null,
          convierteApi && pideTasas
            ? {
                ...(pideTasaOrden ? { exchangeRate: tasaOrden } : {}),
                ...(pideTasaSolicitud ? { usdExchangeRate: tasaSolicitud } : {}),
              }
            : null,
        ),
      entregaEntrante: () => intercompanyApi.entregaEntrante(id),
      facturaProveedor: () => intercompanyApi.facturaProveedor(id, date, currency),
    };
    onConfirm(runners[kind]);
  }

  return (
    <ScreenModal
      title={`${TITLE[kind]} · Solicitud #${solicitud.id}`}
      onClose={busy ? () => undefined : onClose}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={confirm} disabled={invalid || busy}>
            Ejecutar en SAP
          </button>
        </>
      }
    >
      {kind === 'factura' ? (
        sinFlete ? (
          <p className="mb-0">
            El almacén destino ({solicitud.headSapcode}) no lleva flete cuando despacha {solicitud.supplierName}. Se
            creará la factura con flete 0.
          </p>
        ) : (
          <div>
            <label htmlFor="sap-freight" className="form-label fw-semibold required">Flete ({solicitud.currency})</label>
            <DecimalInput id="sap-freight" value={freight} onChange={setFreight} disabled={busy} />
            {fleteUsdExcedido ? (
              <div className="alert alert-warning py-3 mt-3 mb-0" role="alert">
                La solicitud está creada en USD; el monto del flete no puede ser tan alto. Por favor valide el valor en USD
                enviado por el área correspondiente.
              </div>
            ) : (
              <div className="form-text">La factura espera a que la entrega saliente quede liberada; puede tardar varios minutos.</div>
            )}
          </div>
        )
      ) : null}

      {kind === 'pedidoCompra' ? (
        <div className="d-flex flex-column gap-5">
          <CurrencySelect
            id="sap-currency"
            value={currency}
            monedas={monedas}
            error={monedasError}
            disabled={busy}
            onChange={setCurrency}
            hint="Elija la moneda en la que se enviará el pedido de compra a SAP."
          />
          {currency === 'USD' && !sinFlete && !convierteApi ? (
            <div>
              <label htmlFor="sap-freight-usd" className="form-label fw-semibold required">Flete (USD)</label>
              <DecimalInput id="sap-freight-usd" value={freightUsd} onChange={setFreightUsd} disabled={busy} />
            </div>
          ) : null}
          {convierteApi ? (
            <div className="form-text">
              La solicitud está en {solicitud.currency} y el pedido quedará en {currency}: SAP convierte los importes y el
              flete con las tasas de cambio.
            </div>
          ) : null}
          {pideTasaSolicitud || pideTasaOrden ? (
            <div className="d-flex flex-column gap-4">
              <div className="alert alert-warning py-3 mb-0" role="alert">
                No hay tasa de cambio del día. Ingrese cuántas unidades de cada moneda equivalen a 1 USD.
              </div>
              {pideTasaSolicitud ? (
                <div>
                  <label htmlFor="sap-tasa-solicitud" className="form-label fw-semibold required">
                    Tasa {solicitud.currency} por 1 USD (moneda de la solicitud)
                  </label>
                  <DecimalInput id="sap-tasa-solicitud" value={tasaSolicitud} onChange={setTasaSolicitud} decimals={6} disabled={busy} />
                </div>
              ) : null}
              {pideTasaOrden ? (
                <div>
                  <label htmlFor="sap-tasa-orden" className="form-label fw-semibold required">
                    Tasa {currency} por 1 USD (moneda del pedido)
                  </label>
                  <DecimalInput id="sap-tasa-orden" value={tasaOrden} onChange={setTasaOrden} decimals={6} disabled={busy} />
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {kind === 'facturaProveedor' ? (
        <div className="d-flex flex-column gap-5">
          <div>
            <label htmlFor="sap-date" className="form-label fw-semibold required">Fecha de la factura</label>
            <input
              id="sap-date"
              type="date"
              className="form-control form-control-solid"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          <CurrencySelect
            id="sap-invoice-currency"
            value={currency}
            monedas={monedas}
            error={monedasError}
            disabled={busy}
            onChange={setCurrency}
            hint="Elija la moneda en la que se enviará la factura de proveedor a SAP."
          />
        </div>
      ) : null}

      {kind === 'entregaSaliente' ? (
        <p className="mb-0">Se volverá a consultar en SAP si la entrega saliente de la factura {solicitud.ovId} ya está liberada.</p>
      ) : null}
      {kind === 'entregaEntrante' ? (
        <p className="mb-0">
          Se creará la notificación de entrega, se esperará la tarea logística y se confirmará en SAP. Puede tardar varios
          minutos.
        </p>
      ) : null}
    </ScreenModal>
  );
}

type CurrencySelectProps = {
  id: string;
  value: string;
  monedas: CompanyCurrency[];
  error: string | null;
  disabled: boolean;
  onChange: (code: string) => void;
  hint: string;
};

function CurrencySelect({ id, value, monedas, error, disabled, onChange, hint }: CurrencySelectProps) {
  return (
    <div>
      <label htmlFor={id} className="form-label fw-semibold required">
        Moneda
      </label>
      <select
        id={id}
        className="form-select form-select-solid"
        value={value}
        disabled={disabled || monedas.length === 0}
        onChange={(e) => onChange(e.target.value)}
      >
        {monedas.length === 0 ? <option value="">{error ?? 'Cargando monedas…'}</option> : null}
        {monedas.map((row) => (
          <option key={row.currencyCode} value={row.currencyCode}>
            {row.currencyCode}
            {row.currencyName !== '' ? ` — ${row.currencyName}` : ''}
          </option>
        ))}
      </select>
      {error !== null ? <div className="form-text text-danger">{error}</div> : <div className="form-text">{hint}</div>}
    </div>
  );
}
