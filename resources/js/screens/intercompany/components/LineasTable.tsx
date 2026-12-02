import { createContext, useContext, useMemo } from 'react';
import '../../../lib/syncfusion';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Sort } from '@syncfusion/ej2-react-grids';
import { KeenIcon } from '../../../components/KeenIcon';
import { alternateCode, formatInteger, formatMoney, formatWeight } from '../lib/solicitudStatus';
import type { Linea, LoteAsignado } from '../lib/types';

export type LineaDraft = { quantityConfirmed: number; lotes: LoteAsignado[] };

/** confirmar: lotes definen la cantidad · reasignar: solo lotes · lectura: consulta. */
export type ModoLineas = 'confirmar' | 'reasignar' | 'lectura';

type LineasTableProps = {
  lineas: Linea[];
  confirmed: boolean;
  modo: ModoLineas;
  draft: Map<number, LineaDraft>;
  onLotes: (linea: Linea) => void;
};

type LineasContextValue = {
  confirmed: boolean;
  modo: ModoLineas;
  draft: Map<number, LineaDraft>;
  onLotes: (linea: Linea) => void;
};

const LineasContext = createContext<LineasContextValue>({
  confirmed: false,
  modo: 'lectura',
  draft: new Map(),
  onLotes: () => {
    throw new Error('LineasContext sin proveedor');
  },
});

export const sumLotes = (lotes: LoteAsignado[]) => lotes.reduce((acc, l) => acc + l.quantity, 0);

export function LineasTable({ lineas, confirmed, modo, draft, onLotes }: LineasTableProps) {
  const context = useMemo(() => ({ confirmed, modo, draft, onLotes }), [confirmed, modo, draft, onLotes]);
  const showAlternate = lineas.some((l) => alternateCode(l).code !== '');

  if (lineas.length === 0) {
    return <p className="text-muted text-center py-8 mb-0">No hay artículos en esta solicitud.</p>;
  }

  return (
    <LineasContext.Provider value={context}>
      <LineasGrid rows={lineas} showAlternate={showAlternate} />
    </LineasContext.Provider>
  );
}

function LineasGrid({ rows, showAlternate }: { rows: Linea[]; showAlternate: boolean }) {
  return (
    <div className="overflow-auto">
      <GridComponent
        dataSource={rows}
        allowPaging
        allowSorting
        allowTextWrap
        locale="es-ES"
        width="100%"
        statelessTemplates={['directiveTemplates']}
        pageSettings={{ pageSize: 15, pageSizes: [10, 15, 25, 50] }}
      >
        <ColumnsDirective>
          <ColumnDirective field="id" headerText="ID" width="80" textAlign="Center" isPrimaryKey />
          <ColumnDirective field="itemCode" headerText="Código" width="140" />
          <ColumnDirective field="itemDscription" headerText="Descripción" width="260" />
          {showAlternate ? (
            <ColumnDirective
              headerText="Homologado"
              width="160"
              allowSorting={false}
              template={(props: Linea) => <HomologadoCell key={props.id} linea={props} />}
            />
          ) : null}
          <ColumnDirective
            field="quantityRequested"
            headerText="Cant. solicitada"
            width="140"
            textAlign="Right"
            template={(props: Linea) => <span>{formatInteger(props.quantityRequested)}</span>}
          />
          <ColumnDirective
            headerText="Cant. confirmada"
            width="140"
            textAlign="Right"
            allowSorting={false}
            template={(props: Linea) => <ConfirmadaCell key={`qty-${props.id}`} linea={props} />}
          />
          <ColumnDirective
            field="price"
            headerText="Precio unit."
            width="120"
            textAlign="Right"
            template={(props: Linea) => <span>{formatMoney(props.price)}</span>}
          />
          <ColumnDirective
            headerText="Subtotal"
            width="120"
            textAlign="Right"
            allowSorting={false}
            template={(props: Linea) => <SubtotalCell key={`sub-${props.id}`} linea={props} />}
          />
          <ColumnDirective
            headerText="Peso"
            width="180"
            textAlign="Right"
            allowSorting={false}
            template={(props: Linea) => <PesoCell key={`peso-${props.id}`} linea={props} />}
          />
          <ColumnDirective
            headerText="Lotes"
            width="180"
            textAlign="Center"
            allowSorting={false}
            template={(props: Linea) => <LotesCell key={`lotes-${props.id}`} linea={props} />}
          />
        </ColumnsDirective>
        <Inject services={[Page, Sort]} />
      </GridComponent>
    </div>
  );
}

function cantidadDe(linea: Linea, { modo, confirmed, draft }: LineasContextValue): number {
  if (modo === 'confirmar') {
    return draft.get(linea.id)?.quantityConfirmed ?? 0;
  }

  return confirmed ? linea.quantityConfirmed : linea.quantityRequested;
}

function HomologadoCell({ linea }: { linea: Linea }) {
  const alt = alternateCode(linea);
  if (alt.code === '') {
    return <span className="text-muted">—</span>;
  }

  return (
    <>
      <div className="fw-semibold">{alt.code}</div>
      {alt.description !== '' ? <div className="text-muted fs-7">{alt.description}</div> : null}
    </>
  );
}

function ConfirmadaCell({ linea }: { linea: Linea }) {
  const ctx = useContext(LineasContext);
  if (ctx.modo !== 'confirmar' && !ctx.confirmed) {
    return <span className="text-muted">—</span>;
  }

  return <span>{formatInteger(cantidadDe(linea, ctx))}</span>;
}

function SubtotalCell({ linea }: { linea: Linea }) {
  const ctx = useContext(LineasContext);
  const qty = cantidadDe(linea, ctx);

  return <span className="fw-semibold">{formatMoney(linea.price * qty)}</span>;
}

function PesoCell({ linea }: { linea: Linea }) {
  const ctx = useContext(LineasContext);
  const qty = cantidadDe(linea, ctx);

  return <span className="fs-7">{formatWeight(linea.weight * qty)}</span>;
}

function LotesCell({ linea }: { linea: Linea }) {
  const { modo, draft, onLotes } = useContext(LineasContext);
  const lotes = modo === 'lectura' ? linea.lotes : (draft.get(linea.id)?.lotes ?? []);
  const total = sumLotes(lotes);

  if (modo === 'lectura') {
    return lotes.length === 0 ? (
      <span className="text-muted">—</span>
    ) : (
      <button type="button" className="btn btn-sm btn-light" onClick={() => onLotes(linea)}>
        Ver ({lotes.length})
      </button>
    );
  }

  if (modo === 'reasignar') {
    const target = linea.quantityConfirmed;
    if (target === 0) {
      return <span className="text-muted">—</span>;
    }
    const completo = total === target;

    return (
      <button
        type="button"
        className={`btn btn-sm ${completo ? 'btn-light-success' : 'btn-light-warning'}`}
        onClick={() => onLotes(linea)}
      >
        <KeenIcon className={`ki-duotone ${completo ? 'ki-check-circle' : 'ki-information-5'} fs-4 me-1`} paths={completo ? 2 : 3} />
        {completo ? `${lotes.length} lote(s)` : `Asignar (${formatInteger(total)}/${formatInteger(target)})`}
      </button>
    );
  }

  return (
    <button
      type="button"
      className={`btn btn-sm ${total > 0 ? 'btn-light-success' : 'btn-light-warning'}`}
      onClick={() => onLotes(linea)}
    >
      <KeenIcon className={`ki-duotone ${total > 0 ? 'ki-check-circle' : 'ki-information-5'} fs-4 me-1`} paths={total > 0 ? 2 : 3} />
      {total > 0 ? `${lotes.length} lote(s)` : 'Asignar lotes'}
    </button>
  );
}
