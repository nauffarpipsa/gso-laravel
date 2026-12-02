import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { KeenIcon } from '../../../components/KeenIcon';
import { ScreenModal } from '../../../components/ScreenModal';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import { ApiErrorAlert } from './ApiErrorAlert';
import type { LotReservations } from '../hooks/useLotReservations';
import { intercompanyApi } from '../lib/intercompanyApi';
import { formatInteger } from '../lib/solicitudStatus';
import type { Linea, LoteAsignado, LoteDisponible, Reserva } from '../lib/types';

const RESERVAS_POLL_MS = 5_000;
const RESERVE_DEBOUNCE_MS = 350;
const AVISO_MS = 7_000;

type LotesModalProps = {
  solicitudId: number;
  linea: Linea;
  target: number;
  assigned: LoteAsignado[];
  readOnly: boolean;
  reservas: LotReservations;
  onSave: (lotes: LoteAsignado[]) => void;
  onClose: () => void;
};

type Ocupacion = { quantity: number; usuarios: string[] };
type AvisoUso = { id: number; text: string };

function loteId(lote: string): string {
  return lote.trim().toLowerCase() === 'not assigned' ? '' : lote.trim();
}

function loteLabel(lote: string): string {
  return loteId(lote) === '' ? 'Sin lote' : lote;
}

function listarNombres(nombres: string[]): string {
  if (nombres.length === 0) {
    return 'Otra persona';
  }
  if (nombres.length === 1) {
    return nombres[0] ?? 'Otra persona';
  }
  if (nombres.length === 2) {
    return `${nombres[0]} y ${nombres[1]}`;
  }

  return `${nombres.slice(0, -1).join(', ')} y ${nombres[nombres.length - 1]}`;
}

function mensajeLoteEnUso(lote: string, ocupado: Ocupacion): string {
  const quien = listarNombres(ocupado.usuarios);
  const pzas = formatInteger(ocupado.quantity);
  const verbo = ocupado.usuarios.length > 1 ? 'están usando' : 'está usando';

  return `${quien} ${verbo} el lote ${loteLabel(lote)} (${pzas} pzas)`;
}

function ocupacionDeOtros(rows: Reserva[]): Map<string, Ocupacion> {
  const map = new Map<string, Ocupacion>();
  rows
    .filter((r) => !r.propia)
    .forEach((r) => {
      const key = loteId(r.lotId);
      const current = map.get(key) ?? { quantity: 0, usuarios: [] };
      current.quantity += r.quantity;
      if (r.usuario !== '' && !current.usuarios.includes(r.usuario)) {
        current.usuarios.push(r.usuario);
      }
      map.set(key, current);
    });

  return map;
}

function avisosNuevos(prev: Map<string, Ocupacion>, next: Map<string, Ocupacion>): string[] {
  const texts: string[] = [];
  next.forEach((ocupado, lote) => {
    const antes = prev.get(lote);
    const nuevos = ocupado.usuarios.filter((u) => !antes?.usuarios.includes(u));
    if (nuevos.length === 0) {
      return;
    }
    texts.push(mensajeLoteEnUso(lote, { quantity: ocupado.quantity, usuarios: nuevos }));
  });

  return texts;
}

export function LotesModal({ solicitudId, linea, target, assigned, readOnly, reservas, onSave, onClose }: LotesModalProps) {
  const articulo = linea.itemCode;
  const [lotes, setLotes] = useState<LoteDisponible[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [ocupacion, setOcupacion] = useState<Map<string, Ocupacion>>(new Map());
  const [avisos, setAvisos] = useState<AvisoUso[]>([]);
  const [reservasError, setReservasError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selection, setSelection] = useState<Map<string, number>>(
    () => new Map(assigned.map((l) => [l.lote, l.quantity])),
  );
  const touched = useRef(new Set<string>());
  const pending = useRef(new Map<string, number>());
  const ocupacionPrev = useRef<Map<string, Ocupacion>>(new Map());
  const ocupacionLista = useRef(false);
  const avisoId = useRef(0);

  useEffect(() => {
    if (readOnly) {
      return;
    }
    const ac = new AbortController();
    setLoadError(null);
    intercompanyApi
      .lotes(articulo, ac.signal)
      .then((result) => {
        setLotes(result.lotes);
      })
      .catch((err: unknown) => {
        if (!isRequestCanceled(err)) {
          setLoadError(apiErrorMessage(err, 'No fue posible consultar los lotes disponibles'));
        }
      });

    return () => ac.abort();
  }, [articulo, readOnly, retryKey]);

  const pushAviso = useCallback((text: string) => {
    avisoId.current += 1;
    const id = avisoId.current;
    setAvisos((prev) => [...prev, { id, text }]);
  }, []);

  const refreshOcupacion = useCallback(
    async (signal?: AbortSignal) => {
      if (!reservas.enabled) {
        return;
      }
      try {
        const next = ocupacionDeOtros(await intercompanyApi.reservas(solicitudId, articulo, signal));
        if (ocupacionLista.current) {
          avisosNuevos(ocupacionPrev.current, next).forEach((text) => {
            pushAviso(`${text}. Esas piezas no las puede tomar hasta que termine.`);
          });
        } else {
          ocupacionLista.current = true;
        }
        ocupacionPrev.current = next;
        setOcupacion(next);
        setReservasError(null);
      } catch (err) {
        if (!isRequestCanceled(err)) {
          setReservasError('No se puede ver quién está usando los lotes. Pida ayuda a sistemas.');
        }
      }
    },
    [articulo, pushAviso, reservas.enabled, solicitudId],
  );

  useEffect(() => {
    if (readOnly || !reservas.enabled) {
      return;
    }
    const ac = new AbortController();
    void refreshOcupacion(ac.signal);
    const timer = window.setInterval(() => void refreshOcupacion(ac.signal), RESERVAS_POLL_MS);

    return () => {
      ac.abort();
      window.clearInterval(timer);
    };
  }, [readOnly, refreshOcupacion, reservas.enabled]);

  useEffect(() => {
    const timers = pending.current;

    return () => timers.forEach((t) => window.clearTimeout(t));
  }, []);

  useEffect(() => {
    if (avisos.length === 0) {
      return;
    }
    const timer = window.setTimeout(() => {
      setAvisos((prev) => prev.slice(1));
    }, AVISO_MS);

    return () => window.clearTimeout(timer);
  }, [avisos]);

  const baseOf = useCallback((lote: string) => lotes?.find((l) => l.lote === lote)?.available ?? 0, [lotes]);
  const disponibleOf = (lote: string) => Math.max(0, baseOf(lote) - (ocupacion.get(loteId(lote))?.quantity ?? 0));

  const asignado = useMemo(() => [...selection.values()].reduce((a, b) => a + b, 0), [selection]);
  const pendiente = target - asignado;
  const blocked = readOnly || saving || lotes === null || (reservas.enabled && reservasError !== null);

  /** false si SAP/reservas rechazó: el error ya quedó visible y el lote se deselecciona. */
  const reserveNow = useCallback(
    async (lote: string, quantity: number): Promise<boolean> => {
      if (loteId(lote) === '') {
        return true;
      }
      try {
        await reservas.reserve(articulo, lote, quantity, baseOf(lote));
        void refreshOcupacion();
        return true;
      } catch (err) {
        const conflict = axios.isAxiosError(err) && err.response?.status === 409;
        setActionError(
          conflict
            ? `El lote ${loteLabel(lote)} ya lo apartó otra persona. Baje la cantidad o elija otro.`
            : apiErrorMessage(err, `No se pudo apartar el lote ${loteLabel(lote)}`),
        );
        setSelection((prev) => {
          const next = new Map(prev);
          next.delete(lote);
          return next;
        });
        void refreshOcupacion();
        return false;
      }
    },
    [articulo, baseOf, refreshOcupacion, reservas],
  );

  function setQuantity(lote: string, requested: number) {
    const others = asignado - (selection.get(lote) ?? 0);
    const max = Math.min(disponibleOf(lote), target - others);
    const quantity = Math.max(0, Math.min(Math.floor(requested) || 0, max));

    setActionError(null);
    const habia = (selection.get(lote) ?? 0) > 0;
    const habra = quantity > 0;
    setSelection((prev) => {
      const next = new Map(prev);
      if (quantity > 0) {
        next.set(lote, quantity);
      } else {
        next.delete(lote);
      }
      return next;
    });
    if (habia !== habra) {
      pushAviso(
        habra
          ? `Apartó el lote ${loteLabel(lote)} (${formatInteger(quantity)} pzas). Quedó reservado.`
          : `Liberó el lote ${loteLabel(lote)}.`,
      );
    }
    touched.current.add(lote);

    const previous = pending.current.get(lote);
    if (previous !== undefined) {
      window.clearTimeout(previous);
      pending.current.delete(lote);
    }
    if (quantity === 0) {
      void reserveNow(lote, 0);
      return;
    }
    pending.current.set(
      lote,
      window.setTimeout(() => {
        pending.current.delete(lote);
        void reserveNow(lote, quantity);
      }, RESERVE_DEBOUNCE_MS),
    );
  }

  async function flushPending(): Promise<boolean> {
    const entries = [...pending.current.keys()];
    pending.current.forEach((t) => window.clearTimeout(t));
    pending.current.clear();
    const results = await Promise.all(entries.map((lote) => reserveNow(lote, selection.get(lote) ?? 0)));

    return results.every(Boolean);
  }

  async function handleSave() {
    setSaving(true);
    if (!(await flushPending())) {
      setSaving(false);
      return;
    }
    onSave(
      [...selection.entries()].map(([lote, quantity]) => ({
        id: assigned.find((a) => a.lote === lote)?.id ?? 0,
        lote: loteId(lote),
        quantity,
      })),
    );
  }

  async function handleCancel() {
    pending.current.forEach((t) => window.clearTimeout(t));
    pending.current.clear();
    if (!readOnly && reservas.enabled) {
      setSaving(true);
      await Promise.allSettled(
        [...touched.current].map((lote) => {
          const saved = assigned.find((a) => a.lote === lote)?.quantity ?? 0;
          return reservas.reserve(articulo, lote, saved, baseOf(lote));
        }),
      );
    }
    onClose();
  }

  return (
    <>
    <ScreenModal
      title={`Lotes · ${linea.itemCode} — ${linea.itemDscription}`}
      size="lg"
      scrollable
      onClose={() => void handleCancel()}
      footer={
        readOnly ? (
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cerrar
          </button>
        ) : (
          <>
            <button type="button" className="btn btn-light" onClick={() => void handleCancel()} disabled={saving}>
              Cancelar
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void handleSave()} disabled={blocked || pendiente < 0}>
              {saving ? <span className="spinner-border spinner-border-sm me-2" aria-hidden="true"></span> : null}
              Guardar lotes
            </button>
          </>
        )
      }
    >
      <div className="d-flex flex-wrap gap-6 mb-5">
        <div>
          <div className="text-muted fs-7">Cant. solicitada</div>
          <div className="fw-bold fs-5">{formatInteger(target)}</div>
        </div>
        <div>
          <div className="text-muted fs-7">Total asignado</div>
          <div className="fw-bold fs-5">{formatInteger(asignado)}</div>
        </div>
        <div>
          <div className="text-muted fs-7">Pendiente</div>
          <div className={`fw-bold fs-5 ${pendiente === 0 ? 'text-success' : 'text-warning'}`}>{formatInteger(pendiente)}</div>
        </div>
      </div>
      {!readOnly && !reservas.enabled ? (
        <div className="alert alert-light-warning py-3">
          No se puede ver si otra persona está apartando piezas. Pida ayuda a sistemas.
        </div>
      ) : null}
      {reservas.enabled && reservasError !== null && !readOnly ? <div className="alert alert-danger py-3">{reservasError}</div> : null}
      <ApiErrorAlert message={loadError} onRetry={() => setRetryKey((n) => n + 1)} />
      {actionError !== null ? <div className="alert alert-warning py-3">{actionError}</div> : null}
      {!readOnly && ocupacion.size > 0 ? <LoteUsoBanner ocupacion={ocupacion} /> : null}

      {readOnly ? (
        <table className="table table-row-dashed align-middle fs-6 gy-3 mb-0">
          <thead>
            <tr className="text-muted fw-bold fs-7 text-uppercase">
              <th>Lote</th>
              <th className="text-end">Cantidad</th>
            </tr>
          </thead>
          <tbody>
            {assigned.length === 0 ? (
              <tr>
                <td colSpan={2} className="text-muted text-center">Sin lotes asignados.</td>
              </tr>
            ) : (
              assigned.map((l) => (
                <tr key={l.lote === '' ? '__sin_lote__' : l.lote}>
                  <td>{loteLabel(l.lote)}</td>
                  <td className="text-end">{formatInteger(l.quantity)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      ) : lotes === null && loadError === null ? (
        <div className="text-center py-8">
          <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
        </div>
      ) : (
        <table className="table table-row-dashed align-middle fs-6 gy-3 mb-0">
          <thead>
            <tr className="text-muted fw-bold fs-7 text-uppercase">
              <th className="w-40px"></th>
              <th>Lote</th>
              <th className="text-end">Disponible</th>
              <th className="text-end">Reservado</th>
              <th className="text-end w-150px">Cant. a asignar</th>
            </tr>
          </thead>
          <tbody>
            {(lotes ?? []).length === 0 ? (
              <tr>
                <td colSpan={5} className="text-muted text-center">No hay lotes con existencia para este artículo.</td>
              </tr>
            ) : (
              (lotes ?? []).map((l) => {
                const quantity = selection.get(l.lote) ?? 0;
                const ocupado = ocupacion.get(loteId(l.lote));
                const deOtros = ocupado?.quantity ?? 0;
                const reservado = deOtros + quantity;
                const disponible = disponibleOf(l.lote);
                const sinCupo = quantity === 0 && (disponible <= 0 || pendiente <= 0);
                const label = loteLabel(l.lote);
                const quienes =
                  quantity > 0 && deOtros > 0
                    ? `Usted y ${listarNombres(ocupado?.usuarios ?? [])}`
                    : quantity > 0
                      ? 'Usted'
                      : ocupado !== undefined
                        ? listarNombres(ocupado.usuarios)
                        : '';
                return (
                  <tr key={l.lote === '' ? '__sin_lote__' : l.lote}>
                    <td>
                      <div className="form-check form-check-sm form-check-custom form-check-solid">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          aria-label={`Usar lote ${label}`}
                          checked={quantity > 0}
                          disabled={blocked || sinCupo}
                          onChange={(e) => setQuantity(l.lote, e.target.checked ? Math.min(disponible, pendiente) : 0)}
                        />
                      </div>
                    </td>
                    <td className="fw-semibold">{label}</td>
                    <td className="text-end">{formatInteger(disponible)}</td>
                    <td className="text-end">
                      {reservado > 0 ? (
                        <div>
                          <span className="badge badge-light-warning">{formatInteger(reservado)}</span>
                          {quienes !== '' ? <div className="text-muted fs-8 mt-1">{quienes}</div> : null}
                        </div>
                      ) : (
                        <span className="text-muted">0</span>
                      )}
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step={1}
                        className="form-control form-control-sm form-control-solid text-end"
                        aria-label={`Cantidad del lote ${label}`}
                        value={quantity === 0 ? '' : quantity}
                        disabled={blocked || sinCupo}
                        onChange={(e) => setQuantity(l.lote, Number(e.target.value))}
                      />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      )}
    </ScreenModal>
      {avisos.length > 0
        ? createPortal(
            <div className="toast-container position-fixed top-0 end-0 p-5 ic-lote-avisos">
              {avisos.map((aviso) => (
                <div key={aviso.id} className="toast show" role="status">
                  <div className="toast-header">
                    <KeenIcon className="ki-duotone ki-information-5 fs-2 text-warning me-3" paths={3} />
                    <strong className="me-auto">Lotes</strong>
                    <button
                      type="button"
                      className="btn-close"
                      aria-label="Cerrar aviso"
                      onClick={() => setAvisos((prev) => prev.filter((a) => a.id !== aviso.id))}
                    />
                  </div>
                  <div className="toast-body">{aviso.text}</div>
                </div>
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

function LoteUsoBanner({ ocupacion }: { ocupacion: Map<string, Ocupacion> }) {
  const filas = [...ocupacion.entries()].filter(([, item]) => item.quantity > 0);
  if (filas.length === 0) {
    return null;
  }

  return (
    <div className="alert alert-light-warning d-flex align-items-start py-4 mb-5">
      <KeenIcon className="ki-duotone ki-information-5 fs-2hx text-warning me-4" paths={3} />
      <div>
        <div className="fw-bold mb-2">Otra persona está usando estos lotes</div>
        <p className="text-gray-700 mb-3">Esas piezas no están libres. Elija otro lote o espere a que terminen.</p>
        <ul className="mb-0 ps-4">
          {filas.map(([lote, item]) => (
            <li key={lote === '' ? '__sin_lote__' : lote}>{mensajeLoteEnUso(lote, item)}.</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
