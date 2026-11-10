import { KeenIcon } from '../../../components/KeenIcon';
import { alternateCode, formatInteger, formatMoney, formatWeight } from '../lib/solicitudStatus';
import type { Linea, LoteAsignado } from '../lib/types';

export type LineaDraft = { quantityConfirmed: number; lotes: LoteAsignado[] };

/** confirmar: proveedor edita cantidades y lotes · reasignar: solo lotes · lectura: consulta. */
export type ModoLineas = 'confirmar' | 'reasignar' | 'lectura';

type LineasTableProps = {
  lineas: Linea[];
  confirmed: boolean;
  modo: ModoLineas;
  draft: Map<number, LineaDraft>;
  onQuantity: (lineaId: number, quantity: number) => void;
  onLotes: (linea: Linea) => void;
};

export const sumLotes = (lotes: LoteAsignado[]) => lotes.reduce((acc, l) => acc + l.quantity, 0);

export function LineasTable({ lineas, confirmed, modo, draft, onQuantity, onLotes }: LineasTableProps) {
  const showAlternate = lineas.some((l) => alternateCode(l).code !== '');

  function cantidad(l: Linea): number {
    if (modo === 'confirmar') {
      return draft.get(l.id)?.quantityConfirmed ?? 0;
    }
    return confirmed ? l.quantityConfirmed : l.quantityRequested;
  }

  function lotesCell(l: Linea) {
    const lotes = modo === 'lectura' ? l.lotes : (draft.get(l.id)?.lotes ?? []);
    const target = cantidad(l);
    if (modo === 'lectura') {
      return lotes.length === 0 ? (
        <span className="text-muted">—</span>
      ) : (
        <button type="button" className="btn btn-sm btn-light" onClick={() => onLotes(l)}>
          Ver ({lotes.length})
        </button>
      );
    }
    if (target === 0) {
      return <span className="text-muted">—</span>;
    }
    const completo = sumLotes(lotes) === target;

    return (
      <button
        type="button"
        className={`btn btn-sm ${completo ? 'btn-light-success' : 'btn-light-warning'}`}
        onClick={() => onLotes(l)}
      >
        <KeenIcon className={`ki-duotone ${completo ? 'ki-check-circle' : 'ki-information-5'} fs-4 me-1`} paths={completo ? 2 : 3} />
        {completo ? `${lotes.length} lote(s)` : `Asignar (${formatInteger(sumLotes(lotes))}/${formatInteger(target)})`}
      </button>
    );
  }

  return (
    <div className="table-responsive">
      <table className="table table-row-dashed table-row-gray-300 align-middle fs-6 gy-3 mb-0">
        <thead>
          <tr className="text-start text-muted fw-bold fs-7 text-uppercase gs-0">
            <th>ID</th>
            <th>Código</th>
            <th className="min-w-200px">Descripción</th>
            {showAlternate ? <th className="min-w-150px">Homologado</th> : null}
            <th className="text-end">Cant. solicitada</th>
            <th className="text-end min-w-125px">Cant. confirmada</th>
            <th className="text-end">Precio unit.</th>
            <th className="text-end">Subtotal</th>
            <th className="text-end">Peso</th>
            <th className="text-center">Lotes</th>
          </tr>
        </thead>
        <tbody>
          {lineas.map((l) => {
            const alt = alternateCode(l);
            const qty = cantidad(l);
            return (
              <tr key={l.id}>
                <td className="text-muted">{l.id}</td>
                <td className="fw-semibold">{l.itemCode}</td>
                <td>{l.itemDscription}</td>
                {showAlternate ? (
                  <td>
                    {alt.code !== '' ? (
                      <>
                        <div className="fw-semibold">{alt.code}</div>
                        <div className="text-muted fs-7">{alt.description}</div>
                      </>
                    ) : (
                      <span className="text-muted">—</span>
                    )}
                  </td>
                ) : null}
                <td className="text-end">{formatInteger(l.quantityRequested)}</td>
                <td className="text-end">
                  {modo === 'confirmar' ? (
                    <input
                      type="number"
                      min={0}
                      max={l.quantityRequested}
                      step={1}
                      className="form-control form-control-sm form-control-solid text-end"
                      aria-label={`Cantidad confirmada de ${l.itemCode}`}
                      value={qty}
                      onChange={(e) => onQuantity(l.id, Number(e.target.value))}
                    />
                  ) : confirmed ? (
                    formatInteger(l.quantityConfirmed)
                  ) : (
                    <span className="text-muted">—</span>
                  )}
                </td>
                <td className="text-end">{formatMoney(l.price)}</td>
                <td className="text-end fw-semibold">{formatMoney(l.price * qty)}</td>
                <td className="text-end text-nowrap fs-7">{formatWeight(l.weight * qty)}</td>
                <td className="text-center">{lotesCell(l)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
