import '../../../lib/syncfusion';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Sort } from '@syncfusion/ej2-react-grids';
import '@syncfusion/ej2-base/styles/bootstrap5.css';
import '@syncfusion/ej2-buttons/styles/bootstrap5.css';
import '@syncfusion/ej2-calendars/styles/bootstrap5.css';
import '@syncfusion/ej2-dropdowns/styles/bootstrap5.css';
import '@syncfusion/ej2-grids/styles/bootstrap5.css';
import '@syncfusion/ej2-inputs/styles/bootstrap5.css';
import '@syncfusion/ej2-navigations/styles/bootstrap5.css';
import '@syncfusion/ej2-popups/styles/bootstrap5.css';
import { KeenIcon } from '../../../components/KeenIcon';
import { documentoStatus, formatDateEs } from '../lib/documentoStatus';
import type { DocumentoRow } from '../lib/types';

type DocumentosGridProps = {
  rows: DocumentoRow[];
  onOpen: (row: DocumentoRow) => void;
};

function StatusBadge({ row }: { row: DocumentoRow }) {
  const status = documentoStatus(row.authorization_detail);
  const cls =
    status === 'autorizado'
      ? 'badge badge-light-success'
      : status === 'rechazado'
        ? 'badge badge-light-danger'
        : 'badge badge-light-warning';
  const label = status === 'autorizado' ? 'Autorizado' : status === 'rechazado' ? 'Rechazado' : 'Pendiente';

  return <span className={cls}>{label}</span>;
}

export function DocumentosGrid({ rows, onOpen }: DocumentosGridProps) {
  return (
    <GridComponent dataSource={rows} allowPaging allowSorting pageSettings={{ pageSize: 10 }} locale="es-ES">
      <ColumnsDirective>
        <ColumnDirective field="number" headerText="Número Doc" width="120" />
        <ColumnDirective
          field="requested_date"
          headerText="Fecha"
          width="120"
          template={(props: DocumentoRow) => <span>{formatDateEs(props.requested_date)}</span>}
        />
        <ColumnDirective field="petitioner" headerText="Solicitante" width="160" />
        <ColumnDirective field="branch_country" headerText="Sede" width="120" />
        <ColumnDirective field="authorization_description" headerText="Tipo Autorización" width="160" />
        <ColumnDirective
          headerText="Estado"
          width="120"
          template={(props: DocumentoRow) => <StatusBadge row={props} />}
        />
        <ColumnDirective
          headerText="Acciones"
          width="90"
          textAlign="Right"
          template={(props: DocumentoRow) => (
            <button
              type="button"
              className="btn btn-icon btn-bg-light btn-active-color-primary btn-sm"
              onClick={() => onOpen(props)}
              title="Ver documento"
            >
              <KeenIcon className="ki-duotone ki-pencil fs-2" paths={2} />
            </button>
          )}
        />
      </ColumnsDirective>
      <Inject services={[Page, Sort]} />
    </GridComponent>
  );
}
