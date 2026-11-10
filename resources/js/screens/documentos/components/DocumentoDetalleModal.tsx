import { useState } from 'react';
import '../../../lib/syncfusion';
import { ColumnDirective, ColumnsDirective, GridComponent, Inject, Page, Sort } from '@syncfusion/ej2-react-grids';
import { KeenIcon } from '../../../components/KeenIcon';
import { PdfViewerModal } from '../../../components/PdfViewerModal';
import { ScreenModal } from '../../../components/ScreenModal';
import { authTypeOf, formatDateEs, formatDecimal, formatMoney, isFlag } from '../lib/documentoStatus';
import type { AuthorizationDetail, DocumentoRow, ProductDetail } from '../lib/types';

type DocumentoDetalleModalProps = {
  row: DocumentoRow;
  activeTab: number;
  busy: boolean;
  message: string | null;
  onTab: (type: number) => void;
  onClose: () => void;
  onAuthorize: (auth: AuthorizationDetail) => void;
  onRefuse: (auth: AuthorizationDetail) => void;
  onUploadPdf: (auth: AuthorizationDetail, file: File) => void;
};

function productsOf(auth: AuthorizationDetail): ProductDetail[] {
  return auth.products_detail ?? [];
}

export function DocumentoDetalleModal({
  row,
  activeTab,
  busy,
  message,
  onTab,
  onClose,
  onAuthorize,
  onRefuse,
  onUploadPdf,
}: DocumentoDetalleModalProps) {
  const details = row.authorization_detail ?? [];
  const subtotal = Number(row.total_amount) || 0;
  const flete = Number(row.total_freight) || 0;
  const isv = Number(row.total_isv) || 0;
  const montoTotal = subtotal + flete + isv;
  const tieneTipo4 = details.some((auth) => authTypeOf(auth) === 4);
  const pathFile = (row.path_file ?? '').trim();

  return (
    <ScreenModal
      title="Detalle del Documento"
      size="xl"
      onClose={onClose}
      footer={
        <button type="button" className="btn btn-light" onClick={onClose}>
          Cerrar
        </button>
      }
    >
      {message != null ? <div className="alert alert-info">{message}</div> : null}
      <div className="card mb-5">
        <div className="card-body">
          <div className="row">
            <Field label="Número Documento" value={row.number} />
            <Field label="Código Cliente" value={row.client_code || 'N/A'} />
            <Field label="Cliente" value={row.client_name || 'N/A'} />
            <Field label="Fecha" value={formatDateEs(row.requested_date)} />
            <Field label="Solicitante" value={row.petitioner} />
            <Field label="Sede" value={row.branch_country} />
            <Field label="SubTotal" value={formatMoney(subtotal)} />
            <Field label="Flete" value={formatMoney(flete)} />
            <Field label="ISV" value={formatMoney(isv)} />
            <Field label="Monto Total" value={formatMoney(montoTotal)} />
            {!tieneTipo4 ? <Field label="Contribución Total" value={formatMoney(Number(row.total_contribution) || 0)} wide /> : null}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Detalle de Autorizaciones</h3>
        </div>
        <div className="card-body">
          <ul className="nav nav-stretch nav-line-tabs nav-line-tabs-2x border-transparent fs-5 fw-bold mb-5">
            {details.map((auth) => {
              const type = authTypeOf(auth);
              const active = type === activeTab;

              return (
                <li className="nav-item" key={type}>
                  <button
                    type="button"
                    className={active ? 'nav-link active btn btn-link' : 'nav-link btn btn-link'}
                    onClick={() => onTab(type)}
                  >
                    {auth.authorization_description}
                  </button>
                </li>
              );
            })}
          </ul>
          {details.map((auth) => {
            const type = authTypeOf(auth);
            if (type !== activeTab) {
              return null;
            }

            return (
              <AuthTab
                key={type}
                auth={auth}
                pathFile={pathFile}
                busy={busy}
                onAuthorize={onAuthorize}
                onRefuse={onRefuse}
                onUploadPdf={onUploadPdf}
              />
            );
          })}
        </div>
      </div>
    </ScreenModal>
  );
}

function Field({ label, value, wide }: { label: string; value: string; wide?: boolean }) {
  return (
    <div className={wide ? 'col-md-6 mb-3' : 'col-md-4 mb-3'}>
      <label className="form-label fw-bold">{label}:</label>
      <div className="form-control-plaintext">{value}</div>
    </div>
  );
}

function AuthTab({
  auth,
  pathFile,
  busy,
  onAuthorize,
  onRefuse,
  onUploadPdf,
}: {
  auth: AuthorizationDetail;
  pathFile: string;
  busy: boolean;
  onAuthorize: (auth: AuthorizationDetail) => void;
  onRefuse: (auth: AuthorizationDetail) => void;
  onUploadPdf: (auth: AuthorizationDetail, file: File) => void;
}) {
  const type = authTypeOf(auth);
  const done = isFlag(auth.autorized) || isFlag(auth.refused);
  const isTipo4 = type === 4;
  const hasPdf = pathFile !== '';
  const authorizeDisabled = busy || (isTipo4 && !hasPdf);

  return (
    <div className="card mb-5 mb-xl-8">
      <div className="card-header border-0 pt-5">
        <div className="card-title d-flex align-items-center justify-content-between w-100">
          <div className="d-flex flex-column">
            <span className="card-label fw-bold fs-3 mb-1">{auth.authorization_description}</span>
            <span className="text-muted mt-1 fw-semibold fs-7">Justificación: {auth.petitioner_comment || 'Sin justificación'}</span>
          </div>
          {done ? (
            <span className={`badge badge-light-${isFlag(auth.autorized) ? 'success' : 'danger'} fs-7 fw-bold`}>
              {isFlag(auth.autorized) ? 'Autorizado' : 'Rechazado'}
            </span>
          ) : null}
        </div>
      </div>
      <div className="card-body">
        {type === 1 ? <DetalleTipo1 products={productsOf(auth)} /> : null}
        {type === 11 ? <DetalleTipo11 products={productsOf(auth)} /> : null}
        {isTipo4 ? (
          <Tipo4Pdf
            pathFile={pathFile}
            refused={isFlag(auth.refused)}
            busy={busy}
            onPick={(file) => onUploadPdf(auth, file)}
          />
        ) : null}
      </div>
      {!done ? (
        <div className="card-footer">
          <div className="d-flex justify-content-end">
            <button
              type="button"
              className={`btn ${authorizeDisabled ? 'btn-secondary' : 'btn-success'} me-3`}
              disabled={authorizeDisabled}
              onClick={() => onAuthorize(auth)}
            >
              <KeenIcon className="ki-duotone ki-check fs-2" paths={2} />
              Autorizar
            </button>
            <button type="button" className="btn btn-danger" disabled={busy} onClick={() => onRefuse(auth)}>
              <KeenIcon className="ki-duotone ki-cross fs-2" paths={2} />
              Rechazar
            </button>
          </div>
          {isTipo4 && !hasPdf ? (
            <div className="mt-2">
              <small className="text-warning">Debe cargar un PDF antes de poder autorizar este documento.</small>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function DetalleTipo1({ products }: { products: ProductDetail[] }) {
  return (
    <GridComponent dataSource={products} allowPaging pageSettings={{ pageSize: 10 }} locale="es-ES">
      <ColumnsDirective>
        <ColumnDirective field="code" headerText="Código" width="100" />
        <ColumnDirective field="description" headerText="Descripción" width="200" />
        <ColumnDirective field="quantity" headerText="Cantidad" width="100" />
        <ColumnDirective
          field="cost"
          headerText="Costo"
          width="100"
          template={(p: ProductDetail) => <span>{formatDecimal(p.cost, 4)}</span>}
        />
        <ColumnDirective
          field="price"
          headerText="Precio Lista"
          width="120"
          template={(p: ProductDetail) => <span>{formatDecimal(p.price, 4)}</span>}
        />
        <ColumnDirective
          field="new_price"
          headerText="Nuevo Precio"
          width="120"
          template={(p: ProductDetail) => <span>{formatDecimal(p.new_price, 4)}</span>}
        />
        <ColumnDirective
          field="discount_percent"
          headerText="Descuento"
          width="110"
          template={(p: ProductDetail) => <span>{p.discount_percent != null ? `${formatDecimal(p.discount_percent, 2)}%` : ''}</span>}
        />
        <ColumnDirective
          field="contribution_percent"
          headerText="Contribución"
          width="120"
          template={(p: ProductDetail) => (
            <span>{p.contribution_percent != null ? `${formatDecimal(p.contribution_percent, 2)}%` : ''}</span>
          )}
        />
      </ColumnsDirective>
      <Inject services={[Page, Sort]} />
    </GridComponent>
  );
}

function DetalleTipo11({ products }: { products: ProductDetail[] }) {
  return (
    <GridComponent dataSource={products} allowPaging pageSettings={{ pageSize: 10 }} locale="es-ES">
      <ColumnsDirective>
        <ColumnDirective field="code" headerText="Parte" width="150" />
        <ColumnDirective
          field="price"
          headerText="Precio Venta"
          width="120"
          template={(p: ProductDetail) => <span>{formatDecimal(p.price, 4)}</span>}
        />
        <ColumnDirective
          field="cost"
          headerText="Costo"
          width="100"
          template={(p: ProductDetail) => <span>{formatDecimal(p.cost, 4)}</span>}
        />
        <ColumnDirective
          field="price_cost_difference"
          headerText="Diferencia"
          width="120"
          template={(p: ProductDetail) => <span>{formatDecimal(p.price_cost_difference, 4)}</span>}
        />
      </ColumnsDirective>
      <Inject services={[Page, Sort]} />
    </GridComponent>
  );
}

function Tipo4Pdf({
  pathFile,
  refused,
  busy,
  onPick,
}: {
  pathFile: string;
  refused: boolean;
  busy: boolean;
  onPick: (file: File) => void;
}) {
  const [pdfOpen, setPdfOpen] = useState(false);

  return (
    <div className="d-flex flex-column">
      <div className="text-gray-800 fw-bold fs-6 mb-2">Detalles de la Autorización de Límite de Crédito</div>
      <p className="text-gray-600 fw-semibold fs-7">
        Esta autorización no requiere detalles adicionales. Por favor, revise la justificación proporcionada y proceda con la
        autorización o rechazo según corresponda.
      </p>
      <div className="mt-4 d-flex gap-2">
        {pathFile === '' && !refused ? (
          <label className={`btn btn-info mb-0 ${busy ? 'disabled' : ''}`}>
            <KeenIcon className="ki-duotone ki-file-down fs-2" paths={2} />
            Cargar PDF
            <input
              type="file"
              accept="application/pdf,.pdf"
              className="d-none"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) {
                  onPick(file);
                }
              }}
            />
          </label>
        ) : null}
        {pathFile !== '' ? (
          <button type="button" className="btn btn-primary" onClick={() => setPdfOpen(true)}>
            <KeenIcon className="ki-duotone ki-eye fs-2" paths={2} />
            Ver PDF
          </button>
        ) : null}
      </div>
      {pdfOpen && pathFile !== '' ? (
        <PdfViewerModal
          src="/documentos/pdf"
          params={{ path: pathFile }}
          fileName={pathFile.split('/').pop() || 'documento.pdf'}
          onClose={() => setPdfOpen(false)}
        />
      ) : null}
    </div>
  );
}
