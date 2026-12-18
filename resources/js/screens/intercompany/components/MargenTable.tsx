import { formatInteger } from '../lib/solicitudStatus';
import type { Linea, LineaMargen } from '../lib/types';
import { DecimalInput } from './DecimalInput';

export function margenDe(linea: Linea): LineaMargen {
  return { id: linea.id, price: linea.price, pricePorcentage: linea.pricePorcentage, comentario: linea.comentario };
}

export function margenCambio(linea: Linea, draft: LineaMargen): boolean {
  return (
    draft.price !== linea.price || draft.pricePorcentage !== linea.pricePorcentage || draft.comentario.trim() !== linea.comentario
  );
}

type Props = {
  lineas: Linea[];
  draft: Map<number, LineaMargen>;
  disabled: boolean;
  onChange: (lineaId: number, patch: Partial<LineaMargen>) => void;
};

/** Tabla simple: el grid de Syncfusion captura foco/teclado y no sirve para inputs. */
export function MargenTable({ lineas, draft, disabled, onChange }: Props) {
  return (
    <div className="table-responsive">
      <table className="table table-row-dashed align-middle gs-0 gy-3 mb-0">
        <thead>
          <tr className="text-muted fw-bold fs-7 text-uppercase">
            <th className="min-w-120px">Código</th>
            <th className="min-w-200px">Descripción</th>
            <th className="text-end min-w-100px">Cantidad</th>
            <th className="min-w-120px">Precio unit.</th>
            <th className="min-w-120px">% Margen</th>
            <th className="min-w-250px required">Comentario</th>
          </tr>
        </thead>
        <tbody>
          {lineas.map((l) => {
            const d = draft.get(l.id) ?? margenDe(l);
            const editada = margenCambio(l, d);
            const falta = editada && d.comentario.trim() === '';

            return (
              <tr key={l.id} className={editada ? 'bg-light-warning' : undefined}>
                <td className="fw-semibold">{l.itemCode}</td>
                <td>{l.itemDscription}</td>
                <td className="text-end">{formatInteger(l.quantityConfirmed > 0 ? l.quantityConfirmed : l.quantityRequested)}</td>
                <td>
                  <DecimalInput
                    id={`margen-price-${l.id}`}
                    ariaLabel={`Precio unitario ${l.itemCode}`}
                    className="form-control form-control-sm form-control-solid"
                    value={d.price}
                    decimals={4}
                    disabled={disabled}
                    onChange={(price) => onChange(l.id, { price })}
                  />
                </td>
                <td>
                  <DecimalInput
                    id={`margen-pct-${l.id}`}
                    ariaLabel={`Porcentaje de margen ${l.itemCode}`}
                    className="form-control form-control-sm form-control-solid"
                    value={d.pricePorcentage}
                    decimals={4}
                    disabled={disabled}
                    onChange={(pricePorcentage) => onChange(l.id, { pricePorcentage })}
                  />
                </td>
                <td>
                  <input
                    id={`margen-comentario-${l.id}`}
                    type="text"
                    maxLength={500}
                    aria-label={`Comentario ${l.itemCode}`}
                    className={`form-control form-control-sm form-control-solid${falta ? ' is-invalid' : ''}`}
                    value={d.comentario}
                    disabled={disabled}
                    placeholder={editada ? 'Obligatorio' : ''}
                    onChange={(e) => onChange(l.id, { comentario: e.target.value })}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
