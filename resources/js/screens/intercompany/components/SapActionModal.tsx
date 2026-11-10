import { useState } from 'react';
import { ScreenModal } from '../../../components/ScreenModal';
import { intercompanyApi } from '../lib/intercompanyApi';
import { todayIso } from '../lib/solicitudStatus';
import type { IntercompanyConfig, SapResult, Solicitud } from '../lib/types';
import type { SapKind } from './SapActionBar';

type Moneda = 'HNL' | 'USD';

type SapActionModalProps = {
  kind: SapKind;
  solicitud: Solicitud;
  config: IntercompanyConfig;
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

const monedaDe = (s: Solicitud): Moneda => (s.currency === 'USD' ? 'USD' : 'HNL');

export function SapActionModal({ kind, solicitud, config, onConfirm, onClose }: SapActionModalProps) {
  const sinFlete = solicitud.headSapcode !== null && config.skipFreightHeadSapcodes.includes(solicitud.headSapcode);
  const [freight, setFreight] = useState(0);
  const [currency, setCurrency] = useState<Moneda>(monedaDe(solicitud));
  const [freightUsd, setFreightUsd] = useState(sinFlete ? 0 : solicitud.freightUsd);
  const [date, setDate] = useState(todayIso());

  const invalid =
    (kind === 'factura' && !(freight >= 0)) ||
    (kind === 'pedidoCompra' && currency === 'USD' && !(freightUsd >= 0)) ||
    (kind === 'facturaProveedor' && date === '');

  function confirm() {
    const id = solicitud.id;
    const runners: Record<SapKind, () => Promise<SapResult>> = {
      factura: () => intercompanyApi.factura(id, sinFlete ? 0 : freight),
      entregaSaliente: () => intercompanyApi.entregaSaliente(id),
      pedidoCompra: () => intercompanyApi.pedidoCompra(id, currency, currency === 'USD' ? freightUsd : null),
      entregaEntrante: () => intercompanyApi.entregaEntrante(id),
      facturaProveedor: () => intercompanyApi.facturaProveedor(id, date, currency),
    };
    onConfirm(runners[kind]);
  }

  return (
    <ScreenModal
      title={`${TITLE[kind]} · Solicitud #${solicitud.id}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" onClick={confirm} disabled={invalid}>
            Ejecutar en SAP
          </button>
        </>
      }
    >
      {kind === 'factura' ? (
        sinFlete ? (
          <p className="mb-0">El almacén destino ({solicitud.headSapcode}) no lleva flete. Se creará la factura con flete 0.</p>
        ) : (
          <div>
            <label htmlFor="sap-freight" className="form-label fw-semibold required">Flete ({solicitud.currency})</label>
            <input
              id="sap-freight"
              type="number"
              min={0}
              step="0.01"
              className="form-control form-control-solid"
              value={freight}
              onChange={(e) => setFreight(Number(e.target.value))}
            />
            <div className="form-text">La factura espera a que la entrega saliente quede liberada; puede tardar varios minutos.</div>
          </div>
        )
      ) : null}

      {kind === 'pedidoCompra' ? (
        <div className="d-flex flex-column gap-5">
          <div>
            <label htmlFor="sap-currency" className="form-label fw-semibold required">Moneda del pedido</label>
            <select
              id="sap-currency"
              className="form-select form-select-solid"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Moneda)}
            >
              <option value="HNL" disabled={solicitud.currency === 'USD'}>HNL</option>
              <option value="USD">USD</option>
            </select>
          </div>
          {currency === 'USD' && !sinFlete ? (
            <div>
              <label htmlFor="sap-freight-usd" className="form-label fw-semibold required">Flete (USD)</label>
              <input
                id="sap-freight-usd"
                type="number"
                min={0}
                step="0.01"
                className="form-control form-control-solid"
                value={freightUsd}
                onChange={(e) => setFreightUsd(Number(e.target.value))}
              />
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
          <div>
            <label htmlFor="sap-inv-currency" className="form-label fw-semibold required">Moneda</label>
            <select
              id="sap-inv-currency"
              className="form-select form-select-solid"
              value={currency}
              onChange={(e) => setCurrency(e.target.value as Moneda)}
            >
              <option value="HNL">HNL</option>
              <option value="USD">USD</option>
            </select>
          </div>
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
