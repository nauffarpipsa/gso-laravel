import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Navigate } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { PdfViewerModal } from '../../components/PdfViewerModal';
import { ScreenModal } from '../../components/ScreenModal';
import { usePermission } from '../../hooks/usePermission';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { apiErrorFlag, apiErrorMessage } from '../../lib/apiError';
import { useAuthStore } from '../../stores/auth';
import { ApiErrorAlert } from './components/ApiErrorAlert';
import { BusyOverlay } from './components/BusyOverlay';
import { LineasTable, sumLotes, type LineaDraft, type ModoLineas } from './components/LineasTable';
import { LotesModal } from './components/LotesModal';
import { MargenTable, margenCambio, margenDe } from './components/MargenTable';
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
import type { CopiaSolicitud, Linea, LineaMargen, SapResult, SolicitudDetalle, UnidadInventario } from './lib/types';

type Notice = { tone: 'success' | 'danger' | 'warning'; text: string; allowReassign?: boolean };

const BUSY_TITLE: Record<SapKind | 'confirmar' | 'rechazar' | 'lotes' | 'margen', string> = {
  factura: 'Creando factura en SAP (incluye espera de entrega saliente)',
  entregaSaliente: 'Consultando entrega saliente en SAP',
  pedidoCompra: 'Creando pedido de compra en SAP',
  entregaEntrante: 'Creando entrega entrante en SAP (notificación → tareas → confirmación)',
  facturaProveedor: 'Creando factura de proveedor en SAP',
  confirmar: 'Confirmando cantidades',
  rechazar: 'Anulando solicitud',
  lotes: 'Guardando lotes',
  margen: 'Guardando margen',
};

function buildDraft(detalle: SolicitudDetalle | null): Map<number, LineaDraft> {
  return new Map(
    (detalle?.lineas ?? []).map((l) => [
      l.id,
      { quantityConfirmed: l.quantityConfirmed, lotes: l.lotes },
    ]),
  );
}

type Props = {
  id: number;
  autoOpenPdf?: boolean;
  onClose: () => void;
  onCopy: (copia: CopiaSolicitud) => void;
};

export function SolicitudDetalleScreen({ id: solicitudId, autoOpenPdf = false, onClose, onCopy }: Props) {
  const tenant = useAuthStore((s) => s.tenant);
  const allowed = useScreenAccess('/intercompany') && tenant?.features.solicitud === true;

  const canConfirm = usePermission(PERM.confirmar);
  const canReject = usePermission(PERM.rechazar);
  const canCreateManual = usePermission(PERM.crearManual);
  const canCopiar = usePermission(PERM.copiarSolicitud);
  const canFactura = usePermission(PERM.crearFactura);
  const canEditarMargen = usePermission(PERM.editarMargen);
  const { config, error: configError, retry: retryConfig } = useIntercompanyConfig();
  const { detalle, loading, error, reload } = useSolicitudDetalle(allowed ? solicitudId : null);
  const reservas = useLotReservations(solicitudId, config?.reservasEnabled === true);

  const [draftSource, setDraftSource] = useState<SolicitudDetalle | null>(null);
  const [draft, setDraft] = useState<Map<number, LineaDraft>>(new Map());
  const [reasignando, setReasignando] = useState(false);
  const [margen, setMargen] = useState<Map<number, LineaMargen> | null>(null);
  const [unidades, setUnidades] = useState<UnidadInventario[]>([]);
  const [invSapcode, setInvSapcode] = useState('');
  const [lotesDe, setLotesDe] = useState<Linea | null>(null);
  const [sapKind, setSapKind] = useState<SapKind | null>(null);
  const [pideTasas, setPideTasas] = useState(false);
  const [pregunta, setPregunta] = useState<'confirmar' | 'rechazar' | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [showPdf, setShowPdf] = useState(autoOpenPdf);

  useEffect(() => {
    if (autoOpenPdf) {
      setShowPdf(true);
    }
  }, [autoOpenPdf]);

  if (detalle !== draftSource) {
    setDraftSource(detalle);
    setDraft(buildDraft(detalle));
    setReasignando(false);
    setMargen(null);
  }

  const s = detalle?.cabecera ?? null;
  const workflow = s !== null ? workflowOf(s) : null;
  const esProveedor = detalle?.esProveedor === true;
  const puedeReasignar =
    s !== null && esProveedor && workflow === 'CONFIRMED' && !hasInvoice(s) && !s.isInconsistent && (canConfirm || canFactura);
  const modo: ModoLineas =
    esProveedor && workflow === 'SENT' && canConfirm ? 'confirmar' : puedeReasignar && reasignando ? 'reasignar' : 'lectura';
  const puedeAnular = esProveedor && canReject && (workflow === 'SENT' || workflow === 'CONFIRMED');
  const anularLabel = workflow === 'CONFIRMED' ? 'Cancelar Solicitud' : 'Rechazar';
  const puedeCopiar = s !== null && !esProveedor && canCopiar && canCreateManual && (detalle?.lineas.length ?? 0) > 0;
  const puedeEditarMargen =
    s !== null &&
    esProveedor &&
    canEditarMargen &&
    (workflow === 'SENT' || workflow === 'CONFIRMED') &&
    !hasInvoice(s) &&
    !s.isInconsistent &&
    !reasignando;
  const editandoMargen = margen !== null;

  useEffect(() => {
    const previo = s?.invSapcode ?? '';
    if (modo !== 'confirmar' && previo === '') {
      return;
    }
    const ac = new AbortController();
    intercompanyApi
      .unidadesInventario(ac.signal)
      .then((rows) => {
        setUnidades(rows);
        if (modo !== 'confirmar') {
          return;
        }
        setInvSapcode((current) => {
          if (current !== '') {
            return current;
          }
          if (previo !== '' && rows.some((u) => u.invSapcode === previo)) {
            return previo;
          }

          return rows.length === 1 ? rows[0].invSapcode : '';
        });
      })
      .catch((err: unknown) => {
        if (!ac.signal.aborted && modo === 'confirmar') {
          setNotice({ tone: 'danger', text: apiErrorMessage(err, 'No fue posible cargar las unidades de inventario') });
        }
      });

    return () => ac.abort();
  }, [modo, s?.invSapcode]);

  if (!allowed) {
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

  async function run(title: string, action: () => Promise<SapResult>, onSuccess?: () => void) {
    setBusy(title);
    setNotice(null);
    let next: Notice | null = null;
    try {
      const result = await action();
      await reservas.releaseAll();
      onSuccess?.();
      await reload();
      next = { tone: result.warning === true ? 'warning' : 'success', text: result.message };
    } catch (err) {
      const reasignable = apiErrorFlag(err, 'allowReassignLots');
      const faltanTasas = apiErrorFlag(err, 'needsExchangeRates');
      if (faltanTasas) {
        setPideTasas(true);
      }
      next = {
        tone: reasignable || faltanTasas ? 'warning' : 'danger',
        text:
          apiErrorMessage(err, 'La operación no se completó') +
          (reasignable ? ' Puede reasignar lotes o volver a crear la factura.' : '') +
          (faltanTasas ? ' Ingrese las tasas en el formulario y vuelva a ejecutar.' : ''),
        allowReassign: reasignable,
      };
      if (!reasignable && !faltanTasas) {
        setSapKind(null);
      }
      await reload();
    } finally {
      setBusy(null);
      setNotice(next);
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

  function copiar() {
    if (s === null) {
      return;
    }
    onCopy({
      origenId: s.id,
      supplierCompanyId: s.supplierCompanyId,
      items: lineas
        .filter((l) => l.quantityRequested > 0)
        .map((l) => ({ itemCode: l.itemCode, quantity: l.quantityRequested })),
    });
  }

  function guardarLotes() {
    const details = lineas
      .filter((l) => l.quantityConfirmed > 0)
      .map((l) => ({ id: l.id, lotes: draft.get(l.id)?.lotes ?? [] }));
    void run(BUSY_TITLE.lotes, () => intercompanyApi.reasignarLotes(id, details));
  }

  const margenEditadas = margen === null ? [] : lineas.flatMap((l) => {
    const d = margen.get(l.id);
    return d !== undefined && margenCambio(l, d) ? [{ ...d, comentario: d.comentario.trim() }] : [];
  });
  const margenBlocker =
    margenEditadas.length === 0
      ? 'Modifique al menos una línea.'
      : margenEditadas.some((d) => d.comentario === '')
        ? 'El comentario es obligatorio en cada línea editada.'
        : null;

  function updateMargen(lineaId: number, patch: Partial<LineaMargen>) {
    setMargen((prev) => {
      if (prev === null) {
        return prev;
      }
      const next = new Map(prev);
      const current = next.get(lineaId);
      if (current !== undefined) {
        next.set(lineaId, { ...current, ...patch });
      }
      return next;
    });
  }

  function guardarMargen() {
    void run(BUSY_TITLE.margen, () => intercompanyApi.editarMargen(id, margenEditadas));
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
        shell={false}
        title={
          <>
            Solicitud #{solicitudId}
            {badge !== null ? <span className={`badge ${badge.badge} ms-3 fs-7`}>{badge.label}</span> : null}
          </>
        }
        crumb="Solicitud Intercompany"
        actions={
          <>
            <button type="button" className="btn btn-sm btn-light" onClick={onClose}>
              <KeenIcon className="ki-duotone ki-arrow-left fs-2" paths={2} />
              Volver
            </button>
            <button type="button" className="btn btn-sm btn-light-primary" onClick={() => void reload()} disabled={loading || busy !== null}>
              <KeenIcon className="ki-duotone ki-arrows-circle fs-2" paths={2} />
              Refrescar
            </button>
            <button type="button" className="btn btn-sm btn-light-danger" onClick={() => setShowPdf(true)} disabled={s === null}>
              <KeenIcon className="ki-duotone ki-file fs-2" paths={2} />
              PDF
            </button>
            {puedeCopiar ? (
              <button type="button" className="btn btn-sm btn-light-info" onClick={copiar} disabled={busy !== null}>
                <KeenIcon className="ki-duotone ki-copy fs-2" paths={1} />
                Copiar solicitud
              </button>
            ) : null}
            {puedeAnular ? (
              <button type="button" className="btn btn-sm btn-danger" onClick={() => setPregunta('rechazar')} disabled={busy !== null}>
                <KeenIcon className="ki-duotone ki-cross-circle fs-2" paths={2} />
                {anularLabel}
              </button>
            ) : null}
          </>
        }
      />
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-fluid">
          <ApiErrorAlert message={configError} onRetry={retryConfig} />
          <ApiErrorAlert message={error} onRetry={() => void reload()} />
          {notice !== null ? (
            <div className={`alert alert-${notice.tone} d-flex align-items-center justify-content-between gap-3`}>
              <span>{notice.text}</span>
              <div className="d-flex align-items-center gap-2 flex-shrink-0">
                {notice.allowReassign === true && puedeReasignar && !reasignando ? (
                  <button type="button" className="btn btn-sm btn-warning" onClick={() => setReasignando(true)}>
                    Reasignar lotes
                  </button>
                ) : null}
                <button type="button" className="btn btn-sm btn-icon" aria-label="Cerrar aviso" onClick={() => setNotice(null)}>
                  <KeenIcon className="ki-duotone ki-cross fs-2" paths={2} />
                </button>
              </div>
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
                <SapActionBar
                  solicitud={s}
                  busy={busy !== null}
                  onRequest={(kind) => {
                    setPideTasas(false);
                    setSapKind(kind);
                  }}
                />
              ) : null}

              <div className="card">
                <div className="card-header min-h-50px">
                  <h3 className="card-title fw-bold fs-5">Artículos</h3>
                  <div className="card-toolbar gap-2">
                    {puedeEditarMargen && !editandoMargen ? (
                      <button
                        type="button"
                        className="btn btn-sm btn-light-warning"
                        onClick={() => setMargen(new Map(lineas.map((l) => [l.id, margenDe(l)])))}
                        disabled={busy !== null}
                      >
                        <KeenIcon className="ki-duotone ki-pencil fs-3" paths={2} />
                        Editar Margen
                      </button>
                    ) : null}
                    {puedeReasignar && !reasignando && !editandoMargen ? (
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
                  <UnidadInventarioField
                    modo={modo}
                    saved={s.invSapcode}
                    unidades={unidades}
                    value={invSapcode}
                    onChange={setInvSapcode}
                  />
                  {margen !== null ? (
                    <MargenTable lineas={lineas} draft={margen} disabled={busy !== null} onChange={updateMargen} />
                  ) : (
                    <LineasTable
                      lineas={lineas}
                      confirmed={s.confirmed}
                      modo={modo}
                      draft={draft}
                      onLotes={setLotesDe}
                    />
                  )}
                </div>

                {editandoMargen ? (
                  <div className="card-footer d-flex flex-wrap align-items-center justify-content-end gap-3">
                    {margenBlocker !== null ? <span className="text-muted fs-7 me-auto">{margenBlocker}</span> : null}
                    <button type="button" className="btn btn-light" onClick={() => setMargen(null)} disabled={busy !== null}>
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={guardarMargen}
                      disabled={busy !== null || margenBlocker !== null}
                    >
                      Guardar margen ({margenEditadas.length})
                    </button>
                  </div>
                ) : null}

                {modo === 'confirmar' && !editandoMargen ? (
                  <div className="card-footer d-flex flex-wrap align-items-center justify-content-end gap-3">
                    {confirmBlocker !== null ? <span className="text-muted fs-7 me-auto">{confirmBlocker}</span> : null}
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy !== null || confirmBlocker !== null}
                      onClick={() => setPregunta('confirmar')}
                    >
                      Confirmar cantidades
                    </button>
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
          target={modo === 'confirmar' ? lotesDe.quantityRequested : targetOf(lotesDe)}
          assigned={modo === 'lectura' ? lotesDe.lotes : (draft.get(lotesDe.id)?.lotes ?? [])}
          readOnly={modo === 'lectura'}
          reservas={reservas}
          onSave={(lotes) => {
            updateDraft(lotesDe.id, {
              lotes,
              ...(modo === 'confirmar' ? { quantityConfirmed: sumLotes(lotes) } : {}),
            });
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
          busy={busy !== null}
          pideTasas={pideTasas}
          onClose={() => {
            setSapKind(null);
            setPideTasas(false);
          }}
          onConfirm={(action) => {
            const kind = sapKind;
            void run(BUSY_TITLE[kind], action, () => {
              setSapKind(null);
              setPideTasas(false);
            });
          }}
        />
      ) : null}

      {pregunta !== null ? (
        <ScreenModal
          title={pregunta === 'confirmar' ? 'Confirmar cantidades' : anularLabel}
          onClose={() => setPregunta(null)}
          footer={
            <>
              <button type="button" className="btn btn-light" onClick={() => setPregunta(null)}>
                Volver
              </button>
              <button
                type="button"
                className={`btn ${pregunta === 'confirmar' ? 'btn-primary' : 'btn-danger'}`}
                onClick={pregunta === 'confirmar' ? confirmar : rechazar}
              >
                {pregunta === 'confirmar' ? 'Confirmar' : anularLabel}
              </button>
            </>
          }
        >
          {pregunta === 'confirmar' ? (
            `Se confirmarán ${totalConfirmado} unidad(es) con los lotes asignados. Después solo podrá reasignar lotes antes de facturar.`
          ) : workflow === 'CONFIRMED' ? (
            <>
              <p>La solicitud quedará cancelada y no podrá continuar el proceso en SAP.</p>
              {s !== null && hasInvoice(s) ? (
                <div className="alert alert-warning mb-0">
                  Ya existen documentos en SAP (venta directa {s.ovId || 's/n'}
                  {s.ocId !== '' ? `, pedido ${s.ocId}` : ''}). Cancelar aquí no los anula en SAP; revíselos allá.
                </div>
              ) : null}
            </>
          ) : (
            'La solicitud quedará rechazada y no podrá continuar el proceso.'
          )}
        </ScreenModal>
      ) : null}

      {showPdf
        ? createPortal(
            <PdfViewerModal
              src={`/intercompany/solicitudes/${solicitudId}/pdf`}
              fileName={`Solicitud_${solicitudId}.pdf`}
              title={`Solicitud #${solicitudId}`}
              onClose={() => setShowPdf(false)}
            />,
            document.body,
          )
        : null}

      {busy !== null ? <BusyOverlay title={busy} /> : null}
    </>
  );
}

function unidadInventarioLabel(code: string, unidades: UnidadInventario[]): string {
  const match = unidades.find((u) => u.invSapcode === code);
  return match !== undefined && match.description !== '' ? `${match.invSapcode} — ${match.description}` : code;
}

function UnidadInventarioField({
  modo,
  saved,
  unidades,
  value,
  onChange,
}: {
  modo: ModoLineas;
  saved: string | null;
  unidades: UnidadInventario[];
  value: string;
  onChange: (next: string) => void;
}) {
  if (modo === 'confirmar') {
    return (
      <div className="row g-3 mb-5">
        <div className="col-md-6">
          <label htmlFor="ic-inv" className="form-label fw-semibold required">
            Unidad de inventario
          </label>
          <select id="ic-inv" className="form-select form-select-solid" value={value} onChange={(e) => onChange(e.target.value)}>
            <option value="">Seleccione…</option>
            {unidades.map((u) => (
              <option key={u.invSapcode} value={u.invSapcode}>
                {u.invSapcode} — {u.description}
              </option>
            ))}
          </select>
          <div className="form-text">Almacén de donde saldrá el inventario al confirmar.</div>
        </div>
      </div>
    );
  }

  const code = saved ?? '';
  if (code === '') {
    return null;
  }

  return (
    <div className="mb-5">
      <div className="text-muted fs-7 fw-semibold">Unidad de inventario</div>
      <div className="fw-bold fs-6">{unidadInventarioLabel(code, unidades)}</div>
    </div>
  );
}
