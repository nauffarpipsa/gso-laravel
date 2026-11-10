import { useEffect, useRef } from 'react';
import '../../../lib/syncfusion';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Search, Sort } from '@syncfusion/ej2-react-grids';
import { KeenIcon } from '../../../components/KeenIcon';
import { formatDateTime, formatMoney, procesoOf, workflowBadge } from '../lib/solicitudStatus';
import type { Solicitud, Vista } from '../lib/types';

type SolicitudesGridProps = {
  rows: Solicitud[];
  vista: Vista;
  search: string;
  onOpen: (row: Solicitud) => void;
};

export function SolicitudesGrid({ rows, vista, search, onOpen }: SolicitudesGridProps) {
  const gridRef = useRef<GridComponent | null>(null);

  useEffect(() => {
    gridRef.current?.search(search);
  }, [search, rows]);

  return (
    <GridComponent
      ref={(g: GridComponent | null) => {
        gridRef.current = g;
      }}
      dataSource={rows}
      allowPaging
      allowSorting
      pageSettings={{ pageSize: 15, pageSizes: [15, 30, 50, 100] }}
      sortSettings={{ columns: [{ field: 'id', direction: 'Descending' }] }}
      locale="es-ES"
      recordDoubleClick={(args) => {
        const row = args.rowData as Solicitud | undefined;
        if (row != null) {
          onOpen(row);
        }
      }}
    >
      <ColumnsDirective>
        <ColumnDirective field="id" headerText="ID" width="80" textAlign="Center" isPrimaryKey />
        <ColumnDirective
          field="createAt"
          headerText="Fecha creación"
          width="140"
          template={(props: Solicitud) => <span>{formatDateTime(props.createAt)}</span>}
        />
        {vista === 'recibidas' ? (
          <ColumnDirective field="customerName" headerText="Cliente" width="200" />
        ) : (
          <ColumnDirective field="supplierName" headerText="Proveedor" width="200" />
        )}
        <ColumnDirective
          field="confirmed"
          headerText="Estado"
          width="130"
          template={(props: Solicitud) => {
            const badge = workflowBadge(props);
            return <span className={`badge ${badge.badge}`}>{badge.label}</span>;
          }}
        />
        <ColumnDirective
          headerText="Proceso"
          width="170"
          template={(props: Solicitud) => {
            const proceso = procesoOf(props);
            return <span className={`badge ${proceso.badge}`}>{proceso.label}</span>;
          }}
        />
        <ColumnDirective field="currency" headerText="Moneda" width="90" textAlign="Center" />
        <ColumnDirective
          field="freight"
          headerText="Flete"
          width="110"
          textAlign="Right"
          template={(props: Solicitud) => <span>{formatMoney(props.freight)}</span>}
        />
        <ColumnDirective
          field="total"
          headerText="Total"
          width="120"
          textAlign="Right"
          template={(props: Solicitud) => <span className="fw-bold">{formatMoney(props.total)}</span>}
        />
        <ColumnDirective
          headerText="Acciones"
          width="90"
          textAlign="Center"
          allowSorting={false}
          template={(props: Solicitud) => (
            <button
              type="button"
              className="btn btn-icon btn-bg-light btn-active-color-primary btn-sm"
              onClick={() => onOpen(props)}
              title="Ver solicitud"
            >
              <KeenIcon className="ki-duotone ki-eye fs-2" paths={3} />
            </button>
          )}
        />
      </ColumnsDirective>
      <Inject services={[Page, Sort, Search]} />
    </GridComponent>
  );
}
