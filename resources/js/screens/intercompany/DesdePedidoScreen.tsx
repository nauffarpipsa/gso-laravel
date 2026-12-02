import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { KeenIcon } from '../../components/KeenIcon';
import { usePermission } from '../../hooks/usePermission';
import { apiErrorMessage } from '../../lib/apiError';
import { ApiErrorAlert } from './components/ApiErrorAlert';
import { BusyOverlay } from './components/BusyOverlay';
import { ConsolidadoTable } from './components/ConsolidadoTable';
import { DestinoForm } from './components/DestinoForm';
import { PageToolbar } from './components/PageToolbar';
import { PedidosTable } from './components/PedidosTable';
import { SolicitanteField } from './components/SolicitanteField';
import { WizardPasos } from './components/WizardPasos';
import { useDestino } from './hooks/useDestino';
import { useIntercompanyConfig } from './hooks/useIntercompanyConfig';
import { usePedidos } from './hooks/usePedidos';
import {
  detailsFromPedidos,
  flattenPedidos,
  originFromPedidos,
  selectedCount,
  setQuantity,
} from './lib/buildSolicitud';
import { intercompanyApi } from './lib/intercompanyApi';
import { PERM } from './lib/permissions';
import { addDaysIso, formatInteger, formatWeight, todayIso, totalWeightKg } from './lib/solicitudStatus';
import type { ProductoPeso } from './lib/types';

type Props = {
  onClose: () => void;
  onCreated: (id: number) => void;
};

export function DesdePedidoScreen({ onClose, onCreated }: Props) {
  const canCreate = usePermission(PERM.crearDesdePedido);
  const canElegirProveedor = usePermission(PERM.elegirProveedor);
  const canFiltrarGrupo = usePermission(PERM.filtrarGrupo);
  const { config, error: configError, retry: retryConfig } = useIntercompanyConfig();
  const destino = useDestino(config, { todas: canElegirProveedor, almacenObligatorio: true });
  const { pedidos, advertencias, loading, error: pedidosError, loaded, load } = usePedidos();

  const [paso, setPaso] = useState<1 | 2>(1);
  const [search, setSearch] = useState('');
  const [qty, setQty] = useState<Map<string, number>>(new Map());
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [weights, setWeights] = useState<Record<string, ProductoPeso>>({});
  const [weightsError, setWeightsError] = useState<string | null>(null);
  const [weightsLoading, setWeightsLoading] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const autoLoaded = useRef(false);
  const pesosKey = useRef('');

  useEffect(() => {
    if (config === null || autoLoaded.current) {
      return;
    }
    autoLoaded.current = true;
    const today = todayIso();
    const from = addDaysIso(today, -config.fechaRangoDias);
    setHasta(today);
    setDesde(from);
    void load(from, today);
  }, [config, load]);

  const setLineaQty = useCallback((key: string, quantity: number) => {
    setQty((prev) => setQuantity(prev, key, quantity));
  }, []);

  const lineas = useMemo(() => flattenPedidos(pedidos), [pedidos]);
  const count = selectedCount(qty);
  const selected = useMemo(() => lineas.filter((row) => (qty.get(row.key) ?? 0) > 0), [lineas, qty]);
  const details = useMemo(() => detailsFromPedidos(selected, qty, weights), [selected, qty, weights]);
  const origin = useMemo(() => originFromPedidos(selected, qty), [selected, qty]);
  const productCodesKey = useMemo(() => [...new Set(selected.map((row) => row.productCode))].sort().join('|'), [selected]);
  const productCodes = useMemo(() => (productCodesKey === '' ? [] : productCodesKey.split('|')), [productCodesKey]);
  const proveedor = destino.destino.proveedor;
  const pedidosUnicos = new Set(selected.map((r) => r.orderId)).size;
  const clientesUnicos = new Set(selected.map((r) => r.customerId)).size;
  const peso = totalWeightKg(details.map((d) => ({ weight: d.weight, quantity: d.quantityRequested })));

  useEffect(() => {
    if (paso !== 2 || proveedor === null || productCodes.length === 0) {
      return;
    }
    const key = `${proveedor}|${productCodesKey}`;
    if (pesosKey.current === key) {
      return;
    }
    const ac = new AbortController();
    setWeightsLoading(true);
    setWeightsError(null);
    intercompanyApi
      .pesos(proveedor, productCodes)
      .then((rows) => {
        if (!ac.signal.aborted) {
          pesosKey.current = key;
          setWeights(rows);
        }
      })
      .catch((err: unknown) => {
        if (!ac.signal.aborted) {
          setWeightsError(apiErrorMessage(err, 'No fue posible actualizar los pesos'));
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setWeightsLoading(false);
        }
      });

    return () => ac.abort();
  }, [paso, proveedor, productCodes, productCodesKey]);

  if (!canCreate) {
    return null;
  }

  async function buscar() {
    setQty(new Map());
    await load(desde, hasta, true);
  }

  async function cargarPesos() {
    if (proveedor === null || productCodes.length === 0) {
      return;
    }
    setWeightsLoading(true);
    setWeightsError(null);
    try {
      const rows = await intercompanyApi.pesos(proveedor, productCodes);
      pesosKey.current = `${proveedor}|${productCodesKey}`;
      setWeights(rows);
    } catch (err) {
      setWeightsError(apiErrorMessage(err, 'No fue posible actualizar los pesos'));
    } finally {
      setWeightsLoading(false);
    }
  }

  async function crear() {
    if (destino.destino.proveedor === null) {
      return;
    }
    setBusy('Creando solicitud desde pedido');
    setSubmitError(null);
    try {
      const result = await intercompanyApi.crear(
        {
          supplierCompanyId: destino.destino.proveedor,
          currency: destino.destino.currency,
          headSapcode: destino.destino.headSapcode,
          details,
          origin,
        },
        true,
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
            Crear solicitud desde pedido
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
              Volver / agregar más líneas
            </button>
          )
        }
      />
      <div className="app-content flex-column-fluid">
        <div className="app-container container-fluid">
          <ApiErrorAlert message={configError} onRetry={retryConfig} />
          <ApiErrorAlert message={destino.error} onRetry={destino.retry} />
          {submitError !== null ? <div className="alert alert-danger">{submitError}</div> : null}

          {config !== null ? (
            <WizardPasos
              paso={paso}
              paso1={
            <div className="card">
              <div className="card-header min-h-50px">
                <h3 className="card-title fw-bold fs-5">
                  <span className="badge badge-circle badge-primary me-3">1</span>
                  Filtros y selección de pedidos
                </h3>
              </div>
              <div className="card-body py-6">
                <div className="row g-5 mb-5 align-items-end">
                  <div className="col-md-3">
                    <SolicitanteField title={destino.contexto?.solicitante.companyName} />
                  </div>
                  <div className="col-md-3">
                    <label className="form-label fw-semibold">Org. ventas</label>
                    <input
                      type="text"
                      className="form-control form-control-solid"
                      value={config.salesOrgIds.join(', ') || '—'}
                      readOnly
                      title="SOLICITUD_SALES_ORG_ID del BFF"
                    />
                  </div>
                  <div className="col-md-3">
                    <label htmlFor="ic-ped-desde" className="form-label fw-semibold">
                      Fecha desde
                    </label>
                    <input
                      id="ic-ped-desde"
                      type="date"
                      className="form-control form-control-solid"
                      value={desde}
                      max={hasta}
                      onChange={(e) => setDesde(e.target.value)}
                    />
                  </div>
                  <div className="col-md-3">
                    <label htmlFor="ic-ped-hasta" className="form-label fw-semibold">
                      Fecha hasta
                    </label>
                    <input
                      id="ic-ped-hasta"
                      type="date"
                      className="form-control form-control-solid"
                      value={hasta}
                      min={desde}
                      onChange={(e) => setHasta(e.target.value)}
                    />
                  </div>
                  <div className="col-12 d-flex justify-content-end">
                    <button type="button" className="btn btn-light-primary" disabled={loading || desde === '' || hasta === ''} onClick={() => void buscar()}>
                      <KeenIcon className="ki-duotone ki-magnifier fs-2" paths={2} />
                      Buscar pedidos
                    </button>
                  </div>
                </div>

                {advertencias.length > 0 ? (
                  <div className="alert alert-warning">
                    Algunas organizaciones de venta no respondieron: {advertencias.join(' · ')}
                  </div>
                ) : null}
                <ApiErrorAlert message={pedidosError} onRetry={() => void load(desde, hasta, true)} />

                {loaded ? (
                  <>
                    <p className="text-muted fs-7 mb-3">
                      Expanda cada pedido para ver sus líneas. Marque y ajuste la <strong>cantidad a solicitar</strong>{' '}
                      (puede ser menor a la del pedido). Pueden ser de diferentes pedidos y clientes.
                    </p>
                    <div className="mb-4" style={{ maxWidth: 460 }}>
                      <input
                        type="text"
                        className="form-control form-control-solid"
                        placeholder="Buscar por pedido, cliente, código…"
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        autoComplete="off"
                      />
                    </div>
                  </>
                ) : null}

                {(loading || !loaded) && pedidos.length === 0 && pedidosError === null ? (
                  <div className="text-center py-10">
                    <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
                    <p className="text-muted fw-semibold mt-3 mb-0">Cargando pedidos…</p>
                  </div>
                ) : null}
                {loaded && (!loading || pedidos.length > 0) ? (
                  <PedidosTable
                    pedidos={pedidos}
                    qty={qty}
                    search={search}
                    onQuantity={setLineaQty}
                  />
                ) : null}
              </div>
              <div className="card-footer d-flex flex-wrap justify-content-between align-items-center gap-3">
                <span className="text-muted fs-7">Seleccione al menos una línea con cantidad mayor a cero.</span>
                <div className="d-flex align-items-center gap-3">
                  <span className="text-muted fs-7">
                    <strong>{formatInteger(count)}</strong> línea(s)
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
                    <div className="row g-5 mb-5">
                      <div className="col-md-3">
                        <div className="text-muted fs-7">Líneas seleccionadas</div>
                        <div className="fw-bold fs-6">{formatInteger(count)}</div>
                      </div>
                      <div className="col-md-3">
                        <div className="text-muted fs-7">Pedidos</div>
                        <div className="fw-bold fs-6">{formatInteger(pedidosUnicos)}</div>
                      </div>
                      <div className="col-md-3">
                        <div className="text-muted fs-7">Clientes</div>
                        <div className="fw-bold fs-6">{formatInteger(clientesUnicos)}</div>
                      </div>
                      <div className="col-md-3">
                        <div className="text-muted fs-7 d-flex justify-content-between">
                          <span>Peso estimado</span>
                          <button
                            type="button"
                            className="btn btn-icon btn-sm btn-light"
                            title="Actualizar pesos desde SAP"
                            disabled={weightsLoading || destino.destino.proveedor === null}
                            onClick={() => void cargarPesos()}
                          >
                            <KeenIcon className="ki-duotone ki-arrows-circle fs-3" paths={2} />
                          </button>
                        </div>
                        <div className="fw-bold fs-6">{weightsLoading ? '…' : formatWeight(peso)}</div>
                      </div>
                    </div>
                    <DestinoForm
                      destino={destino}
                      mostrarGrupo={canFiltrarGrupo && !canElegirProveedor}
                      disabled={busy !== null}
                    />
                    {weightsError !== null ? <div className="alert alert-warning mt-5 mb-0">{weightsError}</div> : null}
                  </div>
                </div>
                <p className="text-muted fs-8 mb-4">
                  Resumen de lo que se enviará. Para ajustar cantidades, vuelva al paso anterior.
                </p>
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
      {busy !== null ? <BusyOverlay title={busy} /> : null}
    </>
  );
}
