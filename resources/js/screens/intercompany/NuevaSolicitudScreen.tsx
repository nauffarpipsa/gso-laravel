import { useMemo, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { usePermission } from '../../hooks/usePermission';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { apiErrorMessage } from '../../lib/apiError';
import { useAuthStore } from '../../stores/auth';
import { BusyOverlay } from './components/BusyOverlay';
import { ConsolidadoTable } from './components/ConsolidadoTable';
import { DestinoForm } from './components/DestinoForm';
import { ExcelPreviewModal } from './components/ExcelPreviewModal';
import { PageToolbar } from './components/PageToolbar';
import { ProductosTable } from './components/ProductosTable';
import { useDestino } from './hooks/useDestino';
import { useIntercompanyConfig } from './hooks/useIntercompanyConfig';
import { useProductos } from './hooks/useProductos';
import { detailsFromCatalog, selectedCount, setQuantity } from './lib/buildSolicitud';
import { downloadExcelTemplate, parseExcelAgainstCatalog, type ExcelPreviewRow } from './lib/excelImport';
import { intercompanyApi } from './lib/intercompanyApi';
import { PERM } from './lib/permissions';
import { formatInteger } from './lib/solicitudStatus';

export function NuevaSolicitudScreen() {
  const tenant = useAuthStore((s) => s.tenant);
  const allowed = useScreenAccess('/intercompany') && tenant?.features.solicitud === true;
  const canCreate = usePermission(PERM.crearManual);
  const canElegirProveedor = usePermission(PERM.elegirProveedor);
  const canFiltrarGrupo = usePermission(PERM.filtrarGrupo);
  const canExcel = usePermission(PERM.cargarExcel);
  const navigate = useNavigate();
  const { config, error: configError } = useIntercompanyConfig();
  const destino = useDestino(config, { todas: canElegirProveedor, almacenObligatorio: false });
  const { productos, avisoPrecios, loading, error: catalogError, ready } = useProductos({
    proveedor: canElegirProveedor ? destino.destino.proveedor : null,
    currency: destino.destino.currency,
    requireProveedor: canElegirProveedor,
  });

  const [paso, setPaso] = useState<1 | 2>(1);
  const [search, setSearch] = useState('');
  const [qty, setQty] = useState<Map<string, number>>(new Map());
  const [excelRows, setExcelRows] = useState<ExcelPreviewRow[] | null>(null);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const details = useMemo(() => detailsFromCatalog(productos, qty), [productos, qty]);
  const count = selectedCount(qty);

  if (!allowed || !canCreate) {
    return <Navigate to="/intercompany" replace />;
  }

  function onQuantity(productId: string, quantity: number) {
    setQty((prev) => setQuantity(prev, productId, quantity));
  }

  async function onExcelFile(file: File) {
    setExcelError(null);
    try {
      setExcelRows(await parseExcelAgainstCatalog(file, productos));
    } catch (err) {
      setExcelError(err instanceof Error ? err.message : 'No se pudo leer el archivo');
    }
  }

  async function crear() {
    if (destino.destino.proveedor === null) {
      return;
    }
    setBusy('Creando solicitud');
    setSubmitError(null);
    try {
      const result = await intercompanyApi.crear(
        {
          supplierCompanyId: destino.destino.proveedor,
          currency: destino.destino.currency,
          headSapcode: destino.destino.headSapcode || undefined,
          details,
        },
        false,
      );
      const id = result.data.id;
      void navigate(id != null ? `/intercompany/${id}` : '/intercompany');
    } catch (err) {
      setSubmitError(apiErrorMessage(err, 'No fue posible crear la solicitud'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageToolbar
        title={
          <>
            Crear solicitud
            <span className="badge badge-light-primary fs-7 ms-3">Paso {paso} de 2</span>
          </>
        }
        crumb="Solicitud Intercompany"
        actions={
          paso === 1 ? (
            <Link to="/intercompany" className="btn btn-sm btn-light">
              <KeenIcon className="ki-duotone ki-arrow-left fs-2" paths={2} />
              Volver al listado
            </Link>
          ) : (
            <button type="button" className="btn btn-sm btn-light" onClick={() => setPaso(1)}>
              <KeenIcon className="ki-duotone ki-arrow-left fs-2" paths={2} />
              Volver / agregar artículos
            </button>
          )
        }
      />
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-fluid">
          {configError !== null ? <div className="alert alert-danger">{configError}</div> : null}
          {destino.error !== null ? <div className="alert alert-danger">{destino.error}</div> : null}
          {submitError !== null ? <div className="alert alert-danger">{submitError}</div> : null}

          {config !== null && paso === 1 ? (
            <div className="card">
              <div className="card-header min-h-50px">
                <h3 className="card-title fw-bold fs-5">
                  <span className="badge badge-circle badge-primary me-3">1</span>
                  Selección de artículos
                </h3>
              </div>
              <div className="card-body py-6">
                <div className="row g-5 mb-5 align-items-end">
                  <div className="col-md-3">
                    <label className="form-label fw-semibold">Compañía solicitante</label>
                    <input
                      type="text"
                      className="form-control form-control-solid"
                      value={destino.contexto?.solicitante.companyName ?? 'Cargando…'}
                      readOnly
                    />
                  </div>
                  {canElegirProveedor ? (
                    <div className="col-md-3">
                      <label htmlFor="ic-prov-p1" className="form-label fw-semibold required">
                        Compañía proveedora
                      </label>
                      <select
                        id="ic-prov-p1"
                        className="form-select form-select-solid"
                        value={destino.destino.proveedor ?? ''}
                        onChange={(e) => {
                          destino.setDestino({ proveedor: e.target.value === '' ? null : Number(e.target.value) });
                          setQty(new Map());
                        }}
                      >
                        <option value="">{destino.companias === null ? 'Cargando…' : 'Seleccione…'}</option>
                        {(destino.companias ?? []).map((c) => (
                          <option key={c.companyId} value={c.companyId}>
                            {c.companyName}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : null}
                  {canFiltrarGrupo && !canElegirProveedor ? (
                    <div className="col-md-3">
                      <label htmlFor="ic-grupo-p1" className="form-label fw-semibold">
                        Grupo
                      </label>
                      <select
                        id="ic-grupo-p1"
                        className="form-select form-select-solid"
                        value={destino.grupo}
                        onChange={(e) => destino.setGrupo(e.target.value)}
                      >
                        <option value="">Grupo de sesión</option>
                        <option value="PI">PI</option>
                        <option value="DW">DW</option>
                      </select>
                    </div>
                  ) : null}
                  <div className="col-md-3">
                    <label htmlFor="ic-buscar-prod" className="form-label fw-semibold">
                      Buscar artículo
                    </label>
                    <input
                      id="ic-buscar-prod"
                      type="text"
                      className="form-control form-control-solid"
                      placeholder="Código o descripción…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      autoComplete="off"
                    />
                  </div>
                  {canExcel ? (
                    <div className="col-md-3">
                      <label className="form-label fw-semibold d-block">Carga masiva</label>
                      <div className="d-flex flex-wrap gap-2">
                        <button type="button" className="btn btn-light-primary btn-sm" onClick={() => void downloadExcelTemplate()}>
                          <KeenIcon className="ki-duotone ki-file-down fs-3" paths={2} />
                          Plantilla
                        </button>
                        <button
                          type="button"
                          className="btn btn-light-success btn-sm"
                          disabled={!ready || loading}
                          onClick={() => fileRef.current?.click()}
                        >
                          <KeenIcon className="ki-duotone ki-file-up fs-3" paths={2} />
                          Excel / CSV
                        </button>
                        <input
                          ref={fileRef}
                          type="file"
                          className="d-none"
                          accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (file) {
                              void onExcelFile(file);
                            }
                          }}
                        />
                      </div>
                    </div>
                  ) : null}
                </div>

                {excelError !== null ? <div className="alert alert-danger">{excelError}</div> : null}
                {avisoPrecios !== null ? <div className="alert alert-warning">{avisoPrecios}</div> : null}
                {catalogError !== null ? <div className="alert alert-danger">{catalogError}</div> : null}
                {!ready && canElegirProveedor ? (
                  <div className="alert alert-light-primary">Seleccione la compañía proveedora para cargar su catálogo.</div>
                ) : null}
                {loading ? (
                  <div className="text-center py-10">
                    <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
                    <p className="text-muted fw-semibold mt-3 mb-0">Cargando catálogo de productos…</p>
                  </div>
                ) : null}
                {ready && !loading ? (
                  <ProductosTable
                    productos={productos}
                    qty={qty}
                    search={search}
                    currency={destino.destino.currency || config.defaultCurrency}
                    onQuantity={onQuantity}
                  />
                ) : null}
              </div>
              <div className="card-footer d-flex flex-wrap justify-content-between align-items-center gap-3">
                <span className="text-muted fs-7">Indique la cantidad a solicitar. El precio definitivo lo calcula el BFF al crear.</span>
                <div className="d-flex align-items-center gap-3">
                  <span className="text-muted fs-7">
                    <strong>{formatInteger(count)}</strong> artículo(s)
                  </span>
                  <button type="button" className="btn btn-primary" disabled={count === 0} onClick={() => setPaso(2)}>
                    Continuar
                    <KeenIcon className="ki-duotone ki-arrow-right fs-2 ms-1" paths={2} />
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          {config !== null && paso === 2 ? (
            <div className="card">
              <div className="card-header min-h-50px">
                <h3 className="card-title fw-bold fs-5">
                  <span className="badge badge-circle badge-primary me-3">2</span>
                  Confirmar solicitud
                </h3>
              </div>
              <div className="card-body py-6">
                <div className="card bg-light-primary border-0 mb-5">
                  <div className="card-body py-5">
                    <DestinoForm
                      config={config}
                      destino={destino}
                      mostrarGrupo={canFiltrarGrupo && !canElegirProveedor}
                      disabled={busy !== null}
                    />
                  </div>
                </div>
                <ConsolidadoTable
                  rows={details}
                  currency={destino.destino.currency}
                  priceOf={(code) => {
                    const p = productos.find((item) => item.productId === code);
                    if (p === undefined) {
                      return 0;
                    }
                    return destino.destino.currency === 'USD' ? p.salesPriceUsd : p.salesPrice;
                  }}
                />
              </div>
              <div className="card-footer d-flex flex-wrap justify-content-between align-items-center gap-3">
                <span className="text-muted fs-7">{destino.blocker ?? 'Revise destino y artículos antes de crear.'}</span>
                <button
                  type="button"
                  className="btn btn-success"
                  disabled={busy !== null || destino.blocker !== null || details.length === 0}
                  onClick={() => void crear()}
                >
                  <KeenIcon className="ki-duotone ki-check fs-2" paths={1} />
                  Crear solicitud
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {excelRows !== null ? (
        <ExcelPreviewModal
          rows={excelRows}
          onClose={() => setExcelRows(null)}
          onApply={(ok) => {
            setQty((prev) => {
              const next = new Map(prev);
              ok.forEach((row) => next.set(row.productId, row.cantidad));
              return next;
            });
            setExcelRows(null);
          }}
        />
      ) : null}

      {busy !== null ? <BusyOverlay title={busy} /> : null}
    </>
  );
}
