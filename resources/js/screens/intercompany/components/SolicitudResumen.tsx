import type { ReactNode } from 'react';
import { formatDateTime, formatMoney, formatWeight, procesoOf, totalWeightKg } from '../lib/solicitudStatus';
import type { Linea, Solicitud } from '../lib/types';
import { CopyIdButton } from './CopyIdButton';

type SolicitudResumenProps = {
  solicitud: Solicitud;
  lineas: Linea[];
};

function Dato({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="col-6 col-md-4 col-xl-3">
      <div className="text-muted fs-7 fw-semibold">{label}</div>
      <div className="fw-bold fs-6 text-gray-800">{children}</div>
    </div>
  );
}

function DatoId({ label, value }: { label: string; value: string }) {
  const id = value.trim();
  if (id === '' || id === '0') {
    return null;
  }

  return (
    <Dato label={label}>
      <span className="d-inline-flex align-items-center gap-1">
        <span className="user-select-all">{id}</span>
        <CopyIdButton id={id} />
      </span>
    </Dato>
  );
}

export function SolicitudResumen({ solicitud: s, lineas }: SolicitudResumenProps) {
  const cantidad = (l: Linea) => (s.confirmed ? l.quantityConfirmed : l.quantityRequested);
  const subtotal = lineas.reduce((acc, l) => acc + l.price * cantidad(l), 0);
  const peso = totalWeightKg(lineas.map((l) => ({ weight: l.weight, quantity: cantidad(l) })));
  const proceso = procesoOf(s);

  return (
    <div className="card mb-5">
      <div className="card-body py-6">
        <div className="row g-5">
          <Dato label="Fecha creación">{formatDateTime(s.createAt)}</Dato>
          <Dato label="Cliente">{s.customerName || s.customerId || '—'}</Dato>
          <Dato label="Proveedor">{s.supplierName || s.supplierId || '—'}</Dato>
          <Dato label="Proceso">
            <span className={`badge ${proceso.badge}`}>{proceso.label}</span>
          </Dato>
          <Dato label="Flete">{formatMoney(s.freight)}</Dato>
          <Dato label="Subtotal artículos">{formatMoney(subtotal)}</Dato>
          <Dato label="Total">{formatMoney(s.total > 0 ? s.total : subtotal + s.freight)}</Dato>
          <Dato label="Moneda">{s.currency || '—'}</Dato>
          <Dato label="Origen">{s.desdePedido ? 'Desde pedido(s) de venta' : 'Manual'}</Dato>
          <Dato label="Almacén destino">{s.destinationWarehouseName || s.headSapcode || '—'}</Dato>
          <Dato label="Artículos">{lineas.length}</Dato>
          <Dato label="Peso total">{formatWeight(peso)}</Dato>
          <DatoId label="Venta directa" value={s.ovId} />
          <DatoId label="Pedido de compra" value={s.ocId} />
          <DatoId label="Entrega entrante" value={s.deliveryInId || s.ndeliveryInId} />
          <DatoId label="Factura proveedor" value={s.supplierInvoceId} />
          <DatoId label="Factura fiscal" value={s.invoiceFiscalId} />
        </div>
      </div>
    </div>
  );
}
