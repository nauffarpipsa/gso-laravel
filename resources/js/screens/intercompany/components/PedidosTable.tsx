import { createContext, memo, useContext, useMemo } from 'react';
import '../../../lib/syncfusion';
import { ColumnDirective, ColumnsDirective, DetailRow, GridComponent, Inject, Page, Sort } from '@syncfusion/ej2-react-grids';
import { pedidoLineKey } from '../lib/buildSolicitud';
import { formatInteger } from '../lib/solicitudStatus';
import type { Pedido, PedidoLinea } from '../lib/types';

type PedidosTableProps = {
  pedidos: Pedido[];
  qty: Map<string, number>;
  search: string;
  onQuantity: (key: string, quantity: number) => void;
};

type PedidoCabecera = Pedido & {
  totalLineas: number;
  totalCantidad: number;
};

type QtyContextValue = {
  qty: Map<string, number>;
  onQuantity: (key: string, quantity: number) => void;
};

const QtyContext = createContext<QtyContextValue>({
  qty: new Map(),
  onQuantity: () => {
    throw new Error('QtyContext sin proveedor');
  },
});

function matchesPedido(pedido: Pedido, q: string): boolean {
  if (q === '') {
    return true;
  }

  const haystack = [
    pedido.orderId,
    pedido.documentDescription,
    pedido.accountCode,
    pedido.accountDescription,
    pedido.salesOrgCode,
    pedido.salesOrgDescription,
  ];
  if (haystack.some((value) => value.toLowerCase().includes(q))) {
    return true;
  }

  return pedido.lineas.some(
    (linea) => linea.productCode.toLowerCase().includes(q) || linea.productDescription.toLowerCase().includes(q),
  );
}

function withTotals(pedido: Pedido): PedidoCabecera {
  return {
    ...pedido,
    totalLineas: pedido.lineas.length,
    totalCantidad: pedido.lineas.reduce((sum, linea) => sum + linea.requestedQuantity, 0),
  };
}

function detailTemplate(props: PedidoCabecera) {
  return <PedidoLineas pedido={props} />;
}

export function PedidosTable({ pedidos, qty, search, onQuantity }: PedidosTableProps) {
  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();

    return pedidos.filter((pedido) => matchesPedido(pedido, q)).map(withTotals);
  }, [pedidos, search]);

  const context = useMemo(() => ({ qty, onQuantity }), [qty, onQuantity]);

  if (pedidos.length === 0) {
    return <p className="text-muted text-center py-10 mb-0">No hay pedidos para el rango seleccionado.</p>;
  }

  if (rows.length === 0) {
    return <p className="text-muted text-center py-8 mb-0">Ningún pedido coincide con la búsqueda.</p>;
  }

  return (
    <QtyContext.Provider value={context}>
      <PedidosGrid rows={rows} />
    </QtyContext.Provider>
  );
}

const PedidosGrid = memo(function PedidosGrid({ rows }: { rows: PedidoCabecera[] }) {
  return (
    <div className="overflow-auto">
      <GridComponent
        dataSource={rows}
        allowPaging
        allowSorting
        locale="es-ES"
        width="100%"
        pageSettings={{ pageSize: 15, pageSizes: [10, 15, 25, 50] }}
        detailTemplate={detailTemplate}
      >
        <ColumnsDirective>
          <ColumnDirective
            field="orderId"
            headerText="Pedido"
            width="180"
            isPrimaryKey
            template={(props: PedidoCabecera) => (
              <div>
                <div className="fw-semibold">{props.orderId}</div>
                {props.documentDescription !== '' ? <span className="text-muted">{props.documentDescription}</span> : null}
              </div>
            )}
          />
          <ColumnDirective
            field="accountDescription"
            headerText="Cliente"
            width="220"
            template={(props: PedidoCabecera) => (
              <div>
                <div className="fw-semibold">{props.accountDescription || props.accountCode || '—'}</div>
                {props.accountDescription !== '' && props.accountCode !== '' ? (
                  <span className="text-muted">{props.accountCode}</span>
                ) : null}
              </div>
            )}
          />
          <ColumnDirective field="createdOnDate" headerText="Fecha" width="110" />
          <ColumnDirective
            field="salesOrgDescription"
            headerText="Org. ventas"
            width="180"
            template={(props: PedidoCabecera) => <span>{props.salesOrgDescription || props.salesOrgCode || '—'}</span>}
          />
          <ColumnDirective field="totalLineas" headerText="Líneas" width="90" textAlign="Right" />
          <ColumnDirective
            field="totalCantidad"
            headerText="Cant. total"
            width="120"
            textAlign="Right"
            template={(props: PedidoCabecera) => <span>{formatInteger(props.totalCantidad)}</span>}
          />
        </ColumnsDirective>
        <Inject services={[DetailRow, Page, Sort]} />
      </GridComponent>
    </div>
  );
});

function PedidoLineas({ pedido }: { pedido: PedidoCabecera }) {
  const { onQuantity } = useContext(QtyContext);

  function setPedidoSeleccionado(takeAll: boolean) {
    pedido.lineas.forEach((linea) => {
      onQuantity(pedidoLineKey(pedido.orderId, linea), takeAll ? linea.requestedQuantity : 0);
    });
  }

  return (
    <div className="ic-pedido-detail__body">
      <div className="d-flex flex-wrap justify-content-end gap-2 mb-3">
        <button type="button" className="btn btn-sm btn-light-primary" onClick={() => setPedidoSeleccionado(true)}>
          Seleccionar todo
        </button>
        <button type="button" className="btn btn-sm btn-light" onClick={() => setPedidoSeleccionado(false)}>
          Quitar todo
        </button>
      </div>
      <table className="table table-row-bordered table-row-gray-200 align-middle fs-7 gy-2 mb-0">
        <thead>
          <tr className="text-muted fw-bold text-uppercase gs-0">
            <th style={{ width: '2.5rem' }}></th>
            <th>Código</th>
            <th>Descripción</th>
            <th className="text-end">Cant. pedido</th>
            <th className="text-end min-w-125px">Cant. a solicitar</th>
          </tr>
        </thead>
        <tbody>
          {pedido.lineas.map((linea) => (
            <PedidoLineaRow key={pedidoLineKey(pedido.orderId, linea)} orderId={pedido.orderId} linea={linea} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PedidoLineaRow({ orderId, linea }: { orderId: string; linea: PedidoLinea }) {
  const { qty, onQuantity } = useContext(QtyContext);
  const key = pedidoLineKey(orderId, linea);
  const amount = qty.get(key) ?? 0;
  const checked = amount > 0;

  return (
    <tr className={checked ? 'bg-light-primary' : undefined}>
      <td>
        <div className="form-check form-check-sm form-check-custom form-check-solid">
          <input
            className="form-check-input"
            type="checkbox"
            checked={checked}
            aria-label={`Seleccionar ${linea.productCode} de ${orderId}`}
            onChange={(e) => onQuantity(key, e.target.checked ? linea.requestedQuantity : 0)}
          />
        </div>
      </td>
      <td className="fw-semibold">{linea.productCode}</td>
      <td>{linea.productDescription}</td>
      <td className="text-end">{formatInteger(linea.requestedQuantity)}</td>
      <td className="text-end">
        <input
          type="number"
          min={0}
          max={linea.requestedQuantity}
          step={1}
          className="form-control form-control-sm form-control-solid text-end"
          aria-label={`Cantidad a solicitar de ${linea.productCode}`}
          value={amount === 0 ? '' : amount}
          placeholder="0"
          onChange={(e) => {
            const next = Math.max(0, Math.min(Math.floor(Number(e.target.value)) || 0, linea.requestedQuantity));
            onQuantity(key, next);
          }}
        />
      </td>
    </tr>
  );
}
