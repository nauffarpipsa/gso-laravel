import { formatInteger, formatWeight, totalWeightKg } from '../lib/solicitudStatus';
import type { DetalleNuevo } from '../lib/types';

type ConsolidadoTableProps = {
  rows: DetalleNuevo[];
};

export function ConsolidadoTable({ rows }: ConsolidadoTableProps) {
  const peso = totalWeightKg(rows.map((r) => ({ weight: r.weight, quantity: r.quantityRequested })));
  const qty = rows.reduce((acc, r) => acc + r.quantityRequested, 0);

  return (
    <div className="table-responsive">
      <table className="table table-row-dashed table-row-gray-300 align-middle fs-6 gy-3 mb-0">
        <thead>
          <tr className="text-start text-muted fw-bold fs-7 text-uppercase gs-0">
            <th>Código</th>
            <th className="min-w-200px">Descripción</th>
            <th>Homologado</th>
            <th className="text-end">Cantidad</th>
            <th className="text-end">Peso</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.itemCode}>
              <td className="fw-semibold">{r.itemCode}</td>
              <td>{r.itemDscription}</td>
              <td>
                {r.buyerItemId ? (
                  <>
                    <div className="fw-semibold">{r.buyerItemId}</div>
                    <div className="text-muted fs-7">{r.buyerItemDescription}</div>
                  </>
                ) : (
                  <span className="text-muted">—</span>
                )}
              </td>
              <td className="text-end">{formatInteger(r.quantityRequested)}</td>
              <td className="text-end text-nowrap fs-7">{formatWeight(r.weight * r.quantityRequested)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="fw-bold">
            <td colSpan={3}>Totales · {rows.length} artículo(s)</td>
            <td className="text-end">{formatInteger(qty)}</td>
            <td className="text-end text-nowrap fs-7">{formatWeight(peso)}</td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}
