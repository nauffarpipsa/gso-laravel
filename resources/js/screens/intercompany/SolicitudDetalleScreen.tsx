import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useParams } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { PdfViewerModal } from '../../components/PdfViewerModal';
import { ScreenModal } from '../../components/ScreenModal';
import { usePermission } from '../../hooks/usePermission';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { apiErrorFlag, apiErrorMessage } from '../../lib/apiError';
import { useAuthStore } from '../../stores/auth';
import { BusyOverlay } from './components/BusyOverlay';
import { LineasTable, sumLotes, type LineaDraft, type ModoLineas } from './components/LineasTable';
import { LotesModal } from './components/LotesModal';
import { PageToolbar } from './components/PageToolbar';
import { SapActionBar, type SapKind } from './components/SapActionBar';
import { SapActionModal } from './components/SapActionModal';
import { SolicitudResumen } from './components/SolicitudResumen';
import { useIntercompanyConfig } from './hooks/useIntercompanyConfig';
import { useLotReservations } from './hooks/useLotReservations';
import { useSolicitudDetalle } from './hooks/useSolicitudDetalle';
import { intercompanyApi } from './lib/intercompanyApi';
import { PERM } from './lib/permissions';
import { hasInvoice, workflowBadge, workflowOf } from './lib/solicitudStatus';
import type { Linea, SapResult, SolicitudDetalle, UnidadInventario } from './lib/types';

type Notice = { tone: 'success' | 'danger' | 'warning'; text: string };

const BUSY_TITLE: Record<SapKind | 'confirmar' | 'rechazar' | 'lotes', string> = {
  factura: 'Creando factura en SAP (incluye espera de entrega saliente)',
  entregaSaliente: 'Consultando entrega saliente en SAP',
  pedidoCompra: 'Creando pedido de compra en SAP',
  entregaEntrante: 'Creando entrega entrante en SAP (notificación → tareas → confirmación)',
  facturaProveedor: 'Creando factura de proveedor en SAP',
  confirmar: 'Confirmando cantidades',
  rechazar: 'Rechazando solicitud',
  lotes: 'Guardando lotes',
};

function buildDraft(detalle: SolicitudDetalle | null): Map<number, LineaDraft> {
  const pendiente = detalle !== null && workflowOf(detalle.cabecera) === 'SENT';

  return new Map(
    (detalle?.lineas ?? []).map((l) => [
      l.id,
      { quantityConfirmed: pendiente && l.quantityConfirmed === 0 ? l.quantityRequested : l.quantityConfirmed, lotes: l.lotes },
    ]),
  );
}

function parseId(raw: string | undefined): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export function SolicitudDetalleScreen() {
  const tenant = useAuthStore((s) => s.tenant);
  const allowed = useScreenAccess('/intercompany') && tenant?.features.solicitud === true;
  const solicitudId = parseId(useParams().id);
  const location = useLocation();
  const listSearch = (location.state as { listSearch?: string } | null)?.listSearch ?? '';

  const canConfirm = usePermission(PERM.confirmar);
  const canReject = usePermission(PERM.rechazar);
  const canFactura = usePermission(PERM.crearFactura);
  const { config, error: configError } = useIntercompanyConfig();
  const { detalle, loading, error, reload } = useSolicitudDetalle(allowed ? solicitudId : null);
  const reservas = useLotReservations(solicitudId ?? 0, config?.reservasEnabled === true);

  const [draftSource, setDraftSource] = useState<SolicitudDetalle | null>(null);
  const [draft, setDraft] = useState<Map<number, LineaDraft>>(new Map());
  const [reasignando, setReasignando] = useState(false);
  const [unidades, setUnidades] = useState<UnidadInventario[]>([]);
  const [invSapcode, setInvSapcode] = useState('');
  const [lotesDe, setLotesDe] = useState<Linea | null>(null);
  const [sapKind, setSapKind] = useState<SapKind | null>(null);
  const [pregunta, setPregunta] = useState<'confirmar' | 'rechazar' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [showPdf, setShowPdf] = useState(false);

  if (detalle !== draftSource) {
    setDraftSource(detalle);
    setDraft(buildDraft(detalle));
    setReasignando(false);
  }

  const s = detalle?.cabecera ?? null;
  const workflow = s !== null ? workflowOf(s) : null;
  const esProveedor = detalle?.esProveedor === true;
  const puedeReasignar =
    s !== null && esProveedor && workflow === 'CONFIRMED' && !hasInvoice(s) && !s.isInconsistent && (canConfirm || canFactura);
  const modo: ModoLineas =
    esProveedor && workflow === 'SENT' && canConfirm ? 'confirmar' : puedeReasignar && reasignando ? 'reasignar' : 'lectura';

  useEffect(() => {
    if (modo !== 'confirmar') {
      return;
    }
    const ac = new AbortController();
    intercompanyApi
      .unidadesInventario(ac.signal)
      .then((rows) => {
        setUnidades(rows);
        if (rows.length === 1) {
          setInvSapcode(rows[0].invSapcode);
        }
      })
      .catch((err: unknown) => {
        if (!ac.signal.aborted) {
          setNotice({ tone: 'danger', text: apiErrorMessage(err, 'No fue posible cargar las unidades de inventario') });
        }
      });

    return () => ac.abort();
  }, [modo]);

  if (!allowed || solicitudId === null) {
    return <Navigate to="/intercompany" replace />;
  }

  const id = solicitudId;
  const lineas = detalle?.lineas ?? [];

  function targetOf(l: Linea): number {
    return modo === 'confirmar' ? (draft.get(l.id)?.quantityConfirmed ?? 0) : l.quantityConfirmed;
  }

  const lineasIncompletas = lineas.filter((l) => {
    const target = targetOf(l);
    return target > 0 && sumLotes(draft.get(l.id)?.lotes ?? []) !== target;
  });
  const totalConfirmado = lineas.reduce((acc, l) => acc + (draft.get(l.id)?.quantityConfirmed ?? 0), 0);
  const confirmBlocker =
    invSapcode === ''
      ? 'Seleccione la unidad de inventario.'
      : totalConfirmado === 0
        ? 'Confirme al menos un artículo o rechace la solicitud.'
        : lineasIncompletas.length > 0
          ? `Asigne lotes completos en ${lineasIncompletas.length} línea(s).`
          : null;

  function updateDraft(lineaId: number, patch: Partial<LineaDraft>) {
    setDraft((prev) => {
      const next = new Map(prev);
      const current = next.get(lineaId) ?? { quantityConfirmed: 0, lotes: [] };
      next.set(lineaId, { ...current, ...patch });
      return next;
    });
  }

  function setQuantity(lineaId: number, value: number) {
    const linea = lineas.find((l) => l.id === lineaId);
    if (linea === undefined) {
      return;
    }
    updateDraft(lineaId, { quantityConfirmed: Math.max(0, Math.min(Math.floor(value) || 0, linea.quantityRequested)) });
  }

  async function run(title: string, action: () => Promise<SapResult>, onSuccess?: () => void) {
    setBusy(title);
    setNotice(null);
    try {
      const result = await action();
      await reservas.releaseAll();
      onSuccess?.();
      setNotice({ tone: 'success', text: result.message });
      await reload();
    } catch (err) {
      const reasignable = apiErrorFlag(err, 'allowReassignLots');
      setNotice({
        tone: reasignable ? 'warning' : 'danger',
        text: apiErrorMessage(err, 'La operación no se completó') + (reasignable ? ' Reasigne los lotes y vuelva a crear la factura.' : ''),
      });
      if (reasignable) {
        setReasignando(true);
      }
    } finally {
      setBusy(null);
    }
  }

  function confirmar() {
    setPregunta(null);
    const details = lineas.map((l) => {
      const d = draft.get(l.id) ?? { quantityConfirmed: 0, lotes: [] };
      return { id: l.id, quantityConfirmed: d.quantityConfirmed, lotes: d.quantityConfirmed > 0 ? d.lotes : [] };
    });
    void run(BUSY_TITLE.confirmar, () => intercompanyApi.confirmar(id, invSapcode, details));
  }

  function rechazar() {
    setPregunta(null);
    void run(BUSY_TITLE.rechazar, () => intercompanyApi.rechazar(id));
  }

  function guardarLotes() {
    const details = lineas
      .filter((l) => l.quantityConfirmed > 0)
      .map((l) => ({ id: l.id, lotes: draft.get(l.id)?.lotes ?? [] }));
    void run(BUSY_TITLE.lotes, () => intercompanyApi.reasignarLotes(id, details));
  }

  function cancelarReasignacion() {
    void reservas.releaseAll();
    setDraft(buildDraft(detalle));
    setReasignando(false);
  }

  const badge = s !== null ? workflowBadge(s) : null;

  return (
    <>
      <PageToolbar
        title={
          <>
            Solicitud #{solicitudId}
            {badge !== null ? <span className={`badge ${badge.badge} ms-3 fs-7`}>{badge.label}</span> : null}
          </>
        }
        crumb="Solicitud Intercompany"
        actions={
          <>
            <Link to={`/intercompany${listSearch !== '' ? `?${listSearch}` : ''}`} className="btn btn-sm btn-light">
              <KeenIcon className="ki-duotone ki-arrow-left fs-2" paths={2} />
              Volver
            </Link>
            <button type="button" className="btn btn-sm btn-light-primary" onClick={() => void reload()} disabled={loading || busy !== null}>
              <KeenIcon className="ki-duotone ki-arrows-circle fs-2" paths={2} />
              Refrescar
            </button>
            <button type="button" className="btn btn-sm btn-light-danger" onClick={() => setShowPdf(true)} disabled={s === null}>
              <KeenIcon className="ki-duotone ki-file fs-2" paths={2} />
              PDF
            </button>
          </>
        }
      />
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-fluid">
          {configError !== null ? <div className="alert alert-danger">{configError}</div> : null}
          {error !== null ? <div className="alert alert-danger">{error}</div> : null}
          {notice !== null ? (
            <div className={`alert alert-${notice.tone} d-flex align-items-center justify-content-between`}>
              <span>{notice.text}</span>
              <button type="button" className="btn btn-sm btn-icon" aria-label="Cerrar aviso" onClick={() => setNotice(null)}>
                <KeenIcon className="ki-duotone ki-cross fs-2" paths={2} />
              </button>
            </div>
          ) : null}

          {loading && s === null ? (
            <div className="text-center py-10">
              <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
            </div>
          ) : null}

          {s !== null ? (
            <>
              <SolicitudResumen solicitud={s} lineas={lineas} />

              {workflow === 'CONFIRMED' && config !== null ? (
                <SapActionBar solicitud={s} busy={busy !== null || reasignando} onRequest={setSapKind} />
              ) : null}

              <div className="card">
                <div className="card-header min-h-50px">
                  <h3 className="card-title fw-bold fs-5">Artículos</h3>
                  <div className="card-toolbar gap-2">
                    {puedeReasignar && !reasignando ? (
                      <button type="button" className="btn btn-sm btn-light-primary" onClick={() => setReasignando(true)}>
                        Reasignar lotes
                      </button>
                    ) : null}
                  </div>
                </div>
                <div className="card-body py-4">
                  {!esProveedor ? (
                    <div className="text-muted fs-7 mb-3">Vista de solicitante: solo consulta.</div>
                  ) : null}
                  <LineasTable
                    lineas={lineas}
                    confirmed={s.confirmed}
                    modo={modo}
                    draft={draft}
                    onQuantity={setQuantity}
                    onLotes={setLotesDe}
                  />
                </div>

                {modo === 'confirmar' ? (
                  <div className="card-footer d-flex flex-wrap align-items-end justify-content-between gap-5">
                    <div className="w-100 mw-350px">
                      <label htmlFor="ic-inv" className="form-label fw-semibold required">Unidad de inventario</label>
                      <select
                        id="ic-inv"
                        className="form-select form-select-solid"
                        value={invSapcode}
                        onChange={(e) => setInvSapcode(e.target.value)}
                      >
                        <option value="">Seleccione…</option>
                        {unidades.map((u) => (
                          <option key={u.invSapcode} value={u.invSapcode}>
                            {u.invSapcode} — {u.description}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="d-flex flex-column align-items-end gap-2">
                      {confirmBlocker !== null ? <span className="text-muted fs-7">{confirmBlocker}</span> : null}
                      <div className="d-flex gap-3">
                        {canReject ? (
                          <button type="button" className="btn btn-light-danger" disabled={busy !== null} onClick={() => setPregunta('rechazar')}>
                            Rechazar
                          </button>
                        ) : null}
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={busy !== null || confirmBlocker !== null}
                          onClick={() => setPregunta('confirmar')}
                        >
                          Confirmar cantidades
                        </button>
                      </div>
                    </div>
                  </div>
                ) : null}

                {modo === 'reasignar' ? (
                  <div className="card-footer d-flex flex-wrap align-items-center justify-content-end gap-3">
                    {lineasIncompletas.length > 0 ? (
                      <span className="text-muted fs-7 me-auto">Asigne lotes completos en {lineasIncompletas.length} línea(s).</span>
                    ) : null}
                    <button type="button" className="btn btn-light" onClick={cancelarReasignacion} disabled={busy !== null}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={guardarLotes}
                      disabled={busy !== null || lineasIncompletas.length > 0}
                    >
                      Guardar lotes en la solicitud
                    </button>
                  </div>
                ) : null}
              </div>
            </>
          ) : null}
        </div>
      </div>

      {lotesDe !== null ? (
        <LotesModal
          solicitudId={solicitudId}
          linea={lotesDe}
          target={targetOf(lotesDe)}
          assigned={modo === 'lectura' ? lotesDe.lotes : (draft.get(lotesDe.id)?.lotes ?? [])}
          readOnly={modo === 'lectura'}
          reservas={reservas}
          onSave={(lotes) => {
            updateDraft(lotesDe.id, { lotes });
            setLotesDe(null);
          }}
          onClose={() => setLotesDe(null)}
        />
      ) : null}

      {sapKind !== null && s !== null && config !== null ? (
        <SapActionModal
          kind={sapKind}
          solicitud={s}
          config={config}
          onClose={() => setSapKind(null)}
          onConfirm={(action) => {
            const kind = sapKind;
            setSapKind(null);
            void run(BUSY_TITLE[kind], action);
          }}
        />
      ) : null}

      {pregunta !== null ? (
        <ScreenModal
          title={pregunta === 'confirmar' ? 'Confirmar cantidades' : 'Rechazar solicitud'}
          onClose={() => setPregunta(null)}
          footer={
            <>
              <button type="button" className="btn btn-light" onClick={() => setPregunta(null)}>
                Cancelar
              </button>
              <button
                type="button"
                className={`btn ${pregunta === 'confirmar' ? 'btn-primary' : 'btn-danger'}`}
                onClick={pregunta === 'confirmar' ? confirmar : rechazar}
              >
                {pregunta === 'confirmar' ? 'Confirmar' : 'Rechazar'}
              </button>
            </>
          }
        >
          {pregunta === 'confirmar'
            ? `Se confirmarán ${totalConfirmado} unidad(es) con los lotes asignados. Después solo podrá reasignar lotes antes de facturar.`
            : 'La solicitud quedará rechazada y no podrá continuar el proceso.'}
        </ScreenModal>
      ) : null}

      {showPdf ? (
        <PdfViewerModal
          src={`/intercompany/solicitudes/${solicitudId}/pdf`}
          fileName={`Solicitud_${solicitudId}.pdf`}
          title={`Solicitud #${solicitudId}`}
          onClose={() => setShowPdf(false)}
        />
      ) : null}

      {busy !== null ? <BusyOverlay title={busy} /> : null}
    </>
  );
}
