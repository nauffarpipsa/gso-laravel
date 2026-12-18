import { useEffect, useMemo, useRef, useState } from 'react';
import { KeenIcon } from '../../components/KeenIcon';
import { usePermission } from '../../hooks/usePermission';
import { apiErrorMessage } from '../../lib/apiError';
import { ApiErrorAlert } from './components/ApiErrorAlert';
import { BusyOverlay } from './components/BusyOverlay';
import { ConsolidadoTable } from './components/ConsolidadoTable';
import { DestinoForm } from './components/DestinoForm';
import { ExcelPreviewModal } from './components/ExcelPreviewModal';
import { PageToolbar } from './components/PageToolbar';
import { WizardPasos } from './components/WizardPasos';
import { ProductosTable } from './components/ProductosTable';
import { SolicitanteField } from './components/SolicitanteField';
import { useDestino } from './hooks/useDestino';
import { useIntercompanyConfig } from './hooks/useIntercompanyConfig';
import { useProductos } from './hooks/useProductos';
import { detailsFromCatalog, selectedCount, setQuantity } from './lib/buildSolicitud';
import { downloadExcelTemplate, parseExcelAgainstCatalog, type ExcelPreviewRow } from './lib/excelImport';
import { intercompanyApi } from './lib/intercompanyApi';
import { PERM } from './lib/permissions';
import { formatInteger } from './lib/solicitudStatus';
import type { CopiaSolicitud, Producto } from './lib/types';

type Props = {
  copia?: CopiaSolicitud | null;
  onClose: () => void;
  onCreated: (id: number) => void;
};

type CopiaAplicada = { qty: Map<string, number>; faltantes: string[] };

/** Cruza los artículos copiados con el catálogo vigente (código o homologado). */
function aplicarCopia(copia: CopiaSolicitud, catalog: Producto[]): CopiaAplicada {
  const byCode = new Map<string, Producto>();
  catalog.forEach((p) => {
    byCode.set(p.productId.trim().toUpperCase(), p);
    const buyer = (p.buyerItemId ?? '').trim().toUpperCase();
    if (buyer !== '' && !byCode.has(buyer)) {
      byCode.set(buyer, p);
    }
  });
  const qty = new Map<string, number>();
  const faltantes: string[] = [];
  copia.items.forEach((item) => {
    const product = byCode.get(item.itemCode.trim().toUpperCase());
    if (product === undefined) {
      faltantes.push(item.itemCode);
      return;
    }
    qty.set(product.productId, (qty.get(product.productId) ?? 0) + item.quantity);
  });

  return { qty, faltantes };
}

export function NuevaSolicitudScreen({ copia = null, onClose, onCreated }: Props) {
  const canCreate = usePermission(PERM.crearManual);
  const canElegirProveedor = usePermission(PERM.elegirProveedor);
  const canFiltrarGrupo = usePermission(PERM.filtrarGrupo);
  const canExcel = usePermission(PERM.cargarExcel);
  const { config, error: configError, retry: retryConfig } = useIntercompanyConfig();
  const destino = useDestino(config, { todas: canElegirProveedor, almacenObligatorio: false });
  const { productos, avisoPrecios, loading, error: catalogError, ready, retry: retryCatalog } = useProductos({
    proveedor: canElegirProveedor ? destino.destino.proveedor : null,
    currency: destino.destino.currency,
    requireProveedor: canElegirProveedor,
  });

  const [paso, setPaso] = useState<1 | 2>(1);
  const [search, setSearch] = useState('');
  const [qty, setQty] = useState<Map<string, number>>(new Map());
  const [excelRows, setExcelRows] = useState<ExcelPreviewRow[] | null>(null);
  const [catalogStamp, setCatalogStamp] = useState(0);
  const [excelError, setExcelError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [copiaAviso, setCopiaAviso] = useState<string | null>(null);
  const [copiaPendiente, setCopiaPendiente] = useState(copia !== null);
  const fileRef = useRef<HTMLInputElement>(null);
  const setDestino = destino.setDestino;

  const details = useMemo(() => detailsFromCatalog(productos, qty), [productos, qty]);
  const count = selectedCount(qty);

  const copiaProveedor = copia?.supplierCompanyId ?? null;
  const copiaProveedorAplicada = useRef(false);
  useEffect(() => {
    if (copiaProveedor !== null && !copiaProveedorAplicada.current) {
      copiaProveedorAplicada.current = true;
      setDestino({ proveedor: copiaProveedor });
    }
  }, [copiaProveedor, setDestino]);

  const proveedorListo = !canElegirProveedor || destino.destino.proveedor !== null;
  if (copia !== null && copiaPendiente && ready && proveedorListo && !loading && productos.length > 0) {
    setCopiaPendiente(false);
    const { qty: copiadas, faltantes } = aplicarCopia(copia, productos);
    const sinCatalogo = faltantes.length > 0 ? ` No están en el catálogo vigente y no se copiaron: ${faltantes.join(', ')}.` : '';
    if (copiadas.size === 0) {
      setCopiaAviso(`Ningún artículo de la solicitud #${copia.origenId} está en el catálogo de la proveedora.${sinCatalogo}`);
    } else {
      setQty(copiadas);
      setCatalogStamp((n) => n + 1);
      setCopiaAviso(`Artículos copiados de la solicitud #${copia.origenId}. Revise destino y almacén.${sinCatalogo}`);
      setPaso(2);
    }
  }

  if (!canCreate) {
    return null;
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
      if (id != null) {
        onCreated(id);
      } else {
        onClose();
      }
    } catch (err) {
      setSubmitError(apiErrorMessage(err, 'No fue posible crear la solicitud'));
    } finally {
      setBusy(null);
    }
  }

  return (
    <>
      <PageToolbar
        shell={false}
        title={
          <>
            {copia !== null ? `Copiar solicitud #${copia.origenId}` : 'Crear solicitud'}
            <span className="badge badge-light-primary fs-7 ms-3">Paso {paso} de 2</span>
          </>
        }
        crumb="Solicitud Intercompany"
        actions={
          paso === 1 ? (
            <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
              <KeenIcon className="ki-duotone ki-arrow-left fs-2" paths={2} />
              Volver al listado
            </button>
          ) : (
            <button type="button" className="btn btn-sm btn-light" onClick={() => setPaso(1)}>
              <KeenIcon className="ki-duotone ki-arrow-left fs-2" paths={2} />
              Volver / agregar artículos
            </button>
          )
        }
      />
      <div className="app-content flex-column-fluid">
        <div className="app-container container-fluid">
          <ApiErrorAlert message={configError} onRetry={retryConfig} />
          <ApiErrorAlert message={destino.error} onRetry={destino.retry} />
          {submitError !== null ? <div className="alert alert-danger">{submitError}</div> : null}
          {copiaPendiente && catalogError === null ? (
            <div className="alert alert-light-primary d-flex align-items-center gap-3">
              <span className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true"></span>
              Cargando catálogo para copiar los artículos de la solicitud #{copia?.origenId}…
            </div>
          ) : null}
          {copiaAviso !== null ? (
            <div className="alert alert-light-info d-flex align-items-center justify-content-between gap-3">
              <span>{copiaAviso}</span>
              <button type="button" className="btn btn-sm btn-icon" aria-label="Cerrar aviso" onClick={() => setCopiaAviso(null)}>
                <KeenIcon className="ki-duotone ki-cross fs-2" paths={2} />
              </button>
            </div>
          ) : null}

          {config !== null ? (
            <WizardPasos
              paso={paso}
              paso1={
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
                    <SolicitanteField title={destino.contexto?.solicitante.companyName} />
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
                <ApiErrorAlert message={catalogError} onRetry={retryCatalog} />
                {!ready && canElegirProveedor ? (
                  <div className="alert alert-light-primary">Seleccione la compañía proveedora para cargar su catálogo.</div>
                ) : null}
                {loading && productos.length === 0 ? (
                  <div className="text-center py-10">
                    <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
                    <p className="text-muted fw-semibold mt-3 mb-0">Cargando catálogo de productos…</p>
                  </div>
                ) : null}
                {ready && (!loading || productos.length > 0) ? (
                  <ProductosTable
                    productos={productos}
                    qty={qty}
                    search={search}
                    catalogStamp={catalogStamp}
                    onQuantity={onQuantity}
                  />
                ) : null}
              </div>
              <div className="card-footer d-flex flex-wrap justify-content-between align-items-center gap-3">
                <span className="text-muted fs-7">Marque el artículo e indique la cantidad.</span>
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
              }
              paso2={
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
                      destino={destino}
                      mostrarGrupo={canFiltrarGrupo && !canElegirProveedor}
                      disabled={busy !== null}
                    />
                  </div>
                </div>
                <ConsolidadoTable rows={details} />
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
              }
            />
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
            setCatalogStamp((n) => n + 1);
            setPaso(2);
          }}
        />
      ) : null}

      {busy !== null ? <BusyOverlay title={busy} /> : null}
    </>
  );
}
