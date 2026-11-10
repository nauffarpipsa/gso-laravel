import { useMemo } from 'react';
import { formatInteger } from '../lib/solicitudStatus';
import type { PedidoSeleccion } from '../lib/buildSolicitud';

type PedidosTableProps = {
  rows: PedidoSeleccion[];
  qty: Map<string, number>;
  search: string;
  onQuantity: (key: string, quantity: number, requested: number) => void;
};

export function PedidosTable({ rows, qty, search, onQuantity }: PedidosTableProps) {
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q === '') {
      return rows;
    }

    return rows.filter(
      (r) =>
        r.orderId.toLowerCase().includes(q) ||
        r.customerId.toLowerCase().includes(q) ||
        r.customerName.toLowerCase().includes(q) ||
        r.productCode.toLowerCase().includes(q) ||
        r.productDescription.toLowerCase().includes(q),
    );
  }, [rows, search]);

  if (rows.length === 0) {
    return <p className="text-muted text-center py-10 mb-0">No hay pedidos para el rango seleccionado.</p>;
  }

  return (
    <div className="table-responsive" style={{ maxHeight: '32rem' }}>
      <table className="table table-row-dashed table-row-gray-300 align-middle fs-6 gy-3 mb-0">
        <thead className="position-sticky top-0 bg-body">
          <tr className="text-start text-muted fw-bold fs-7 text-uppercase gs-0">
            <th style={{ width: '2.5rem' }}></th>
            <th>Pedido</th>
            <th>Fecha</th>
            <th>Cliente</th>
            <th>Código</th>
            <th className="min-w-180px">Descripción</th>
            <th className="text-end">Cant. pedido</th>
            <th className="text-end min-w-125px">Cant. a solicitar</th>
          </tr>
        </thead>
        <tbody>
          {filtered.map((r) => {
            const amount = qty.get(r.key) ?? 0;
            const checked = amount > 0;
            return (
              <tr key={r.key} className={checked ? 'bg-light-primary' : undefined}>
                <td>
                  <div className="form-check form-check-sm form-check-custom form-check-solid">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      checked={checked}
                      aria-label={`Seleccionar ${r.productCode} de ${r.orderId}`}
                      onChange={(e) => onQuantity(r.key, e.target.checked ? r.requestedQuantity : 0, r.requestedQuantity)}
                    />
                  </div>
                </td>
                <td>
                  <div className="fw-semibold">{r.orderId}</div>
                  <div className="text-muted fs-8">{r.documentDescription}</div>
                </td>
                <td className="text-nowrap fs-7">{r.createdOnDate || '—'}</td>
                <td>
                  <div className="fw-semibold">{r.customerName || r.customerId || '—'}</div>
                  {r.customerName !== '' && r.customerId !== '' ? <div className="text-muted fs-8">{r.customerId}</div> : null}
                </td>
                <td className="fw-semibold">{r.productCode}</td>
                <td>{r.productDescription}</td>
                <td className="text-end">{formatInteger(r.requestedQuantity)}</td>
                <td className="text-end">
                  <input
                    type="number"
                    min={0}
                    max={r.requestedQuantity}
                    step={1}
                    className="form-control form-control-sm form-control-solid text-end"
                    aria-label={`Cantidad a solicitar de ${r.productCode}`}
                    value={amount === 0 ? '' : amount}
                    placeholder="0"
                    onChange={(e) => {
                      const next = Math.max(0, Math.min(Math.floor(Number(e.target.value)) || 0, r.requestedQuantity));
                      onQuantity(r.key, next, r.requestedQuantity);
                    }}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {filtered.length === 0 ? (
        <p className="text-muted text-center py-8 mb-0">Ninguna línea coincide con la búsqueda.</p>
      ) : null}
    </div>
  );
}
