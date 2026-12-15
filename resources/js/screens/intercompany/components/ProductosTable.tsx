import { createContext, memo, useContext, useEffect, useMemo, useRef } from 'react';
import '../../../lib/syncfusion';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Search, Sort } from '@syncfusion/ej2-react-grids';
import { formatWeight } from '../lib/solicitudStatus';
import type { Producto } from '../lib/types';

type ProductosTableProps = {
  productos: Producto[];
  qty: Map<string, number>;
  search: string;
  onQuantity: (productId: string, quantity: number) => void;
  /** Cambia tras una carga masiva para que el grid vuelva a pintar cantidades. */
  catalogStamp?: number;
};

type QtyContextValue = {
  qty: Map<string, number>;
  onQuantity: (productId: string, quantity: number) => void;
};

const QtyContext = createContext<QtyContextValue>({
  qty: new Map(),
  onQuantity: () => {
    throw new Error('QtyContext sin proveedor');
  },
});

export function ProductosTable({ productos, qty, search, onQuantity, catalogStamp = 0 }: ProductosTableProps) {
  const context = useMemo(() => ({ qty, onQuantity }), [qty, onQuantity]);

  if (productos.length === 0) {
    return <p className="text-muted text-center py-10 mb-0">No hay productos en el catálogo.</p>;
  }

  return (
    <QtyContext.Provider value={context}>
      <ProductosGrid key={catalogStamp} rows={productos} search={search} />
    </QtyContext.Provider>
  );
}

const ProductosGrid = memo(function ProductosGrid({
  rows,
  search,
}: {
  rows: Producto[];
  search: string;
}) {
  const gridRef = useRef<GridComponent | null>(null);

  useEffect(() => {
    gridRef.current?.search(search.trim());
  }, [search, rows]);

  return (
    <div className="overflow-auto">
      <GridComponent
        ref={(g: GridComponent | null) => {
          gridRef.current = g;
        }}
        dataSource={rows}
        allowPaging
        allowSorting
        allowTextWrap
        locale="es-ES"
        width="100%"
        statelessTemplates={['directiveTemplates']}
        searchSettings={{ fields: ['productId', 'productDescription', 'buyerItemId'] }}
        pageSettings={{ pageSize: 15, pageSizes: [10, 15, 25, 50] }}
      >
        <ColumnsDirective>
          <ColumnDirective
            headerText=""
            width="50"
            allowSorting={false}
            template={(props: Producto) => <ProductoCheckCell key={props.productId} product={props} />}
          />
          <ColumnDirective field="productId" headerText="Código" width="140" isPrimaryKey />
          <ColumnDirective field="productDescription" headerText="Descripción" width="280" />
          <ColumnDirective
            field="buyerItemId"
            headerText="Homologado"
            width="140"
            template={(props: Producto) =>
              props.buyerItemId ? <span>{props.buyerItemId}</span> : <span className="text-muted">—</span>
            }
          />
          <ColumnDirective
            field="netWeightKg"
            headerText="Peso unit."
            width="160"
            textAlign="Right"
            template={(props: Producto) => <span className="fs-7">{formatWeight(props.netWeightKg)}</span>}
          />
          <ColumnDirective
            headerText="Cant. a solicitar"
            width="150"
            textAlign="Right"
            allowSorting={false}
            template={(props: Producto) => <ProductoQtyCell key={props.productId} product={props} />}
          />
        </ColumnsDirective>
        <Inject services={[Page, Sort, Search]} />
      </GridComponent>
    </div>
  );
});

function ProductoCheckCell({ product }: { product: Producto }) {
  const { qty, onQuantity } = useContext(QtyContext);
  const amount = qty.get(product.productId) ?? 0;

  return (
    <div className="form-check form-check-sm form-check-custom form-check-solid">
      <input
        className="form-check-input"
        type="checkbox"
        checked={amount > 0}
        aria-label={`Seleccionar ${product.productId}`}
        onChange={(e) => onQuantity(product.productId, e.target.checked ? Math.max(amount, 1) : 0)}
      />
    </div>
  );
}

function ProductoQtyCell({ product }: { product: Producto }) {
  const { qty, onQuantity } = useContext(QtyContext);
  const amount = qty.get(product.productId) ?? 0;

  return (
    <input
      type="number"
      min={0}
      step={1}
      className="form-control form-control-sm form-control-solid text-end"
      aria-label={`Cantidad de ${product.productId}`}
      value={amount === 0 ? '' : amount}
      placeholder="0"
      onChange={(e) => onQuantity(product.productId, Math.max(0, Math.floor(Number(e.target.value)) || 0))}
    />
  );
}
