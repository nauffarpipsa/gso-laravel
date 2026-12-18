import { useEffect, useLayoutEffect, useMemo, useState, type TransitionEvent } from 'react';
import { Navigate, useNavigate, useParams, useSearchParams } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { usePermission } from '../../hooks/usePermission';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { useAuthStore } from '../../stores/auth';
import { ApiErrorAlert } from './components/ApiErrorAlert';
import { PageToolbar } from './components/PageToolbar';
import { SolicitudesGrid } from './components/SolicitudesGrid';
import { DesdePedidoScreen } from './DesdePedidoScreen';
import { useIntercompanyConfig } from './hooks/useIntercompanyConfig';
import { useSolicitudes } from './hooks/useSolicitudes';
import './intercompany.css';
import { PERM } from './lib/permissions';
import { addDaysIso, todayIso } from './lib/solicitudStatus';
import type { CopiaSolicitud, Vista } from './lib/types';
import { NuevaSolicitudScreen } from './NuevaSolicitudScreen';
import { SolicitudDetalleScreen } from './SolicitudDetalleScreen';

type Panel = 'list' | 'manual' | 'pedido' | 'detalle';
type Wizard = 'manual' | 'pedido';

function parseSolicitudId(raw: string | undefined): number | null {
  if (raw === undefined) {
    return null;
  }
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function IntercompanyScreen() {
  const tenant = useAuthStore((s) => s.tenant);
  const allowed = useScreenAccess('/intercompany') && tenant?.features.solicitud === true;
  const canCreateManual = usePermission(PERM.crearManual);
  const canCreateFromOrders = usePermission(PERM.crearDesdePedido);
  const navigate = useNavigate();
  const urlId = parseSolicitudId(useParams().id);
  const { config, error: configError, retry: retryConfig } = useIntercompanyConfig();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [panel, setPanel] = useState<Panel>(() => (urlId !== null ? 'detalle' : 'list'));
  const [shown, setShown] = useState<Panel>(() => (urlId !== null ? 'detalle' : 'list'));
  const [entered, setEntered] = useState(false);
  const [detalleId, setDetalleId] = useState<number | null>(urlId);
  const [autoOpenPdf, setAutoOpenPdf] = useState(false);
  const [copia, setCopia] = useState<CopiaSolicitud | null>(null);

  const filters = useMemo(() => {
    if (config === null) {
      return null;
    }
    const hasta = params.get('hasta') ?? todayIso();

    return {
      vista: (params.get('vista') === 'enviadas' ? 'enviadas' : 'recibidas') as Vista,
      desde: params.get('desde') ?? addDaysIso(hasta, -config.fechaRangoDias),
      hasta,
    };
  }, [config, params]);

  const { rows, loading, error, reload } = useSolicitudes(allowed ? filters : null);

  useEffect(() => {
    if (urlId !== null) {
      setDetalleId(urlId);
      setShown('detalle');
      setPanel('detalle');
      return;
    }
    setAutoOpenPdf(false);
    setPanel((current) => (current === 'detalle' ? 'list' : current));
  }, [urlId]);

  useLayoutEffect(() => {
    if (panel === 'list') {
      setEntered(false);
      return;
    }
    let inner = 0;
    const outer = window.requestAnimationFrame(() => {
      inner = window.requestAnimationFrame(() => setEntered(true));
    });

    return () => {
      window.cancelAnimationFrame(outer);
      window.cancelAnimationFrame(inner);
    };
  }, [panel]);

  useEffect(() => {
    if (panel !== 'list' || shown === 'list') {
      return;
    }
    const timer = window.setTimeout(() => setShown('list'), 400);

    return () => window.clearTimeout(timer);
  }, [panel, shown]);

  if (!allowed) {
    return <Navigate to="/" replace />;
  }

  function setFilter(key: 'vista' | 'desde' | 'hasta', value: string) {
    if (filters === null) {
      return;
    }
    setParams({ ...filters, [key]: value }, { replace: true });
  }

  function openWizard(next: Wizard) {
    setCopia(null);
    setEntered(false);
    setShown(next);
    setPanel(next);
  }

  function closeWizard() {
    setPanel('list');
  }

  function openCopia(next: CopiaSolicitud) {
    setCopia(next);
    setAutoOpenPdf(false);
    setShown('manual');
    setPanel('manual');
    const query = params.toString();
    void navigate(query === '' ? '/intercompany' : `/intercompany?${query}`);
  }

  function closeDetalle() {
    setAutoOpenPdf(false);
    reload();
    const query = params.toString();
    void navigate(query === '' ? '/intercompany' : `/intercompany?${query}`);
  }

  function openDetalle(id: number, options?: { pdf?: boolean }) {
    setAutoOpenPdf(options?.pdf === true);
    setDetalleId(id);
    const query = params.toString();
    void navigate(query === '' ? `/intercompany/${id}` : `/intercompany/${id}?${query}`);
  }

  function openCreated(id: number) {
    setCopia(null);
    setShown('detalle');
    setPanel('detalle');
    openDetalle(id, { pdf: true });
  }

  function onWizardTransitionEnd(event: TransitionEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget || event.propertyName !== 'transform' || panel !== 'list') {
      return;
    }
    setShown('list');
  }

  return (
    <div className="ic-stage">
      <div className={`ic-panel ic-panel--list${panel !== 'list' ? ' is-away' : ''}`}>
      <PageToolbar
        title={
          <>
            <KeenIcon className="ki-duotone ki-delivery-3 fs-2 me-2" paths={5} />
            Solicitudes Intercompany
          </>
        }
        crumb="Solicitud Intercompany"
        actions={
          <>
            <button type="button" className="btn btn-sm btn-light-primary" onClick={reload} disabled={loading}>
              <KeenIcon className="ki-duotone ki-arrows-circle fs-2" paths={2} />
              Refrescar
            </button>
            {canCreateFromOrders ? (
              <button type="button" className="btn btn-sm btn-light" onClick={() => openWizard('pedido')}>
                <KeenIcon className="ki-duotone ki-basket fs-2" paths={4} />
                Crear desde pedido
              </button>
            ) : null}
            {canCreateManual ? (
              <button type="button" className="btn btn-sm btn-primary" onClick={() => openWizard('manual')}>
                <KeenIcon className="ki-duotone ki-plus fs-2" paths={2} />
                Crear solicitud
              </button>
            ) : null}
          </>
        }
      />
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-fluid">
          <div className="card">
            <div className="card-body py-6">
              <ApiErrorAlert message={configError} onRetry={retryConfig} />
              {filters !== null ? (
                <>
                  <div className="row g-5 mb-5">
                    <div className="col-md-4">
                      <label htmlFor="ic-desde" className="form-label fw-semibold">Fecha desde</label>
                      <input
                        id="ic-desde"
                        type="date"
                        className="form-control form-control-solid"
                        value={filters.desde}
                        max={filters.hasta}
                        onChange={(e) => setFilter('desde', e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label htmlFor="ic-hasta" className="form-label fw-semibold">Fecha hasta</label>
                      <input
                        id="ic-hasta"
                        type="date"
                        className="form-control form-control-solid"
                        value={filters.hasta}
                        min={filters.desde}
                        onChange={(e) => setFilter('hasta', e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label htmlFor="ic-vista" className="form-label fw-semibold">Vista</label>
                      <select
                        id="ic-vista"
                        className="form-select form-select-solid"
                        value={filters.vista}
                        onChange={(e) => setFilter('vista', e.target.value)}
                      >
                        <option value="recibidas">Solicitudes (recibidas)</option>
                        <option value="enviadas">Solicitadas (enviadas)</option>
                      </select>
                    </div>
                  </div>
                  <div className="mb-5" style={{ maxWidth: 560 }}>
                    <label htmlFor="ic-buscar" className="form-label fw-semibold">Buscar en la tabla</label>
                    <input
                      id="ic-buscar"
                      type="text"
                      className="form-control form-control-solid"
                      placeholder="ID, cliente, estado…"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      autoComplete="off"
                    />
                  </div>
                </>
              ) : null}

              <ApiErrorAlert message={error} onRetry={reload} />
              {loading ? (
                <div className="text-center py-10">
                  <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
                  <p className="text-muted fw-semibold mt-3 mb-0">Cargando solicitudes…</p>
                </div>
              ) : null}
              {filters !== null && !loading ? (
                <>
                  <SolicitudesGrid
                    rows={rows}
                    vista={filters.vista}
                    search={search}
                    onOpen={(row) => openDetalle(row.id)}
                  />
                  <div className="text-muted fs-7 text-end mt-4">{rows.length} solicitud(es) encontrada(s)</div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
      </div>
      {shown !== 'list' ? (
        <div
          className={`ic-panel ic-panel--edit${entered ? ' is-in' : ''}`}
          onTransitionEnd={onWizardTransitionEnd}
        >
          {shown === 'manual' ? (
            <NuevaSolicitudScreen
              key={copia?.origenId ?? 'nueva'}
              copia={copia}
              onClose={closeWizard}
              onCreated={openCreated}
            />
          ) : shown === 'pedido' ? (
            <DesdePedidoScreen onClose={closeWizard} onCreated={openCreated} />
          ) : detalleId !== null ? (
            <SolicitudDetalleScreen id={detalleId} autoOpenPdf={autoOpenPdf} onClose={closeDetalle} onCopy={openCopia} />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
