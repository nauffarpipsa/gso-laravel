import { useMemo, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { usePermission } from '../../hooks/usePermission';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { useAuthStore } from '../../stores/auth';
import { PageToolbar } from './components/PageToolbar';
import { SolicitudesGrid } from './components/SolicitudesGrid';
import { useIntercompanyConfig } from './hooks/useIntercompanyConfig';
import { useSolicitudes } from './hooks/useSolicitudes';
import { PERM } from './lib/permissions';
import { addDaysIso, todayIso } from './lib/solicitudStatus';
import type { Vista } from './lib/types';

export function IntercompanyScreen() {
  const tenant = useAuthStore((s) => s.tenant);
  const allowed = useScreenAccess('/intercompany') && tenant?.features.solicitud === true;
  const canCreateManual = usePermission(PERM.crearManual);
  const canCreateFromOrders = usePermission(PERM.crearDesdePedido);
  const navigate = useNavigate();
  const { config, error: configError } = useIntercompanyConfig();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');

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

  if (!allowed) {
    return <Navigate to="/" replace />;
  }

  function setFilter(key: 'vista' | 'desde' | 'hasta', value: string) {
    if (filters === null) {
      return;
    }
    setParams({ ...filters, [key]: value }, { replace: true });
  }

  return (
    <>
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
              <Link to="/intercompany/desde-pedido" className="btn btn-sm btn-light">
                <KeenIcon className="ki-duotone ki-basket fs-2" paths={4} />
                Crear desde pedido
              </Link>
            ) : null}
            {canCreateManual ? (
              <Link to="/intercompany/nueva" className="btn btn-sm btn-primary">
                <KeenIcon className="ki-duotone ki-plus fs-2" paths={2} />
                Crear solicitud
              </Link>
            ) : null}
          </>
        }
      />
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-fluid">
          <div className="card">
            <div className="card-body py-6">
              {configError != null ? <div className="alert alert-danger">{configError}</div> : null}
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

              {error != null ? <div className="alert alert-danger">{error}</div> : null}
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
                    onOpen={(row) => void navigate(`/intercompany/${row.id}`, { state: { listSearch: params.toString() } })}
                  />
                  <div className="text-muted fs-7 text-end mt-4">{rows.length} solicitud(es) encontrada(s)</div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
