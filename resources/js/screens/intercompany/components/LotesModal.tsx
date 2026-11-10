import axios from 'axios';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScreenModal } from '../../../components/ScreenModal';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import type { LotReservations } from '../hooks/useLotReservations';
import { intercompanyApi } from '../lib/intercompanyApi';
import { formatInteger } from '../lib/solicitudStatus';
import type { Linea, LoteAsignado, LoteDisponible, Reserva } from '../lib/types';

const RESERVAS_POLL_MS = 5_000;
const RESERVE_DEBOUNCE_MS = 350;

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

function ocupacionDeOtros(rows: Reserva[]): Map<string, Ocupacion> {
  const map = new Map<string, Ocupacion>();
  rows
    .filter((r) => !r.propia)
    .forEach((r) => {
      const current = map.get(r.lotId) ?? { quantity: 0, usuarios: [] };
      current.quantity += r.quantity;
      if (r.usuario !== '' && !current.usuarios.includes(r.usuario)) {
        current.usuarios.push(r.usuario);
      }
      map.set(r.lotId, current);
    });

  return map;
}

export function LotesModal({ solicitudId, linea, target, assigned, readOnly, reservas, onSave, onClose }: LotesModalProps) {
  const articulo = linea.itemCode;
  const [lotes, setLotes] = useState<LoteDisponible[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [ocupacion, setOcupacion] = useState<Map<string, Ocupacion>>(new Map());
  const [reservasError, setReservasError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [selection, setSelection] = useState<Map<string, number>>(
    () => new Map(assigned.map((l) => [l.lote, l.quantity])),
  );
  const touched = useRef(new Set<string>());
  const pending = useRef(new Map<string, number>());

  useEffect(() => {
    if (readOnly) {
      return;
    }
    const ac = new AbortController();
    intercompanyApi
      .lotes(articulo, ac.signal)
      .then(setLotes)
      .catch((err: unknown) => {
        if (!isRequestCanceled(err)) {
          setLoadError(apiErrorMessage(err, 'No fue posible consultar los lotes disponibles'));
        }
      });

    return () => ac.abort();
  }, [articulo, readOnly]);

  const refreshOcupacion = useCallback(
    async (signal?: AbortSignal) => {
      try {
        setOcupacion(ocupacionDeOtros(await intercompanyApi.reservas(solicitudId, articulo, signal)));
        setReservasError(null);
      } catch (err) {
        if (!isRequestCanceled(err)) {
          setReservasError('Servicio de reservas no disponible. Comuníquese con el administrador de sistemas.');
        }
      }
    },
    [articulo, solicitudId],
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

  const baseOf = useCallback((lote: string) => lotes?.find((l) => l.lote === lote)?.available ?? 0, [lotes]);
  const disponibleOf = (lote: string) => Math.max(0, baseOf(lote) - (ocupacion.get(lote)?.quantity ?? 0));

  const asignado = useMemo(() => [...selection.values()].reduce((a, b) => a + b, 0), [selection]);
  const pendiente = target - asignado;
  const blocked = readOnly || saving || lotes === null || (reservas.enabled && reservasError !== null);

  /** false si SAP/reservas rechazó: el error ya quedó visible y el lote se deselecciona. */
  const reserveNow = useCallback(
    async (lote: string, quantity: number): Promise<boolean> => {
      try {
        await reservas.reserve(articulo, lote, quantity, baseOf(lote));
        return true;
      } catch (err) {
        const conflict = axios.isAxiosError(err) && err.response?.status === 409;
        setActionError(
          conflict
            ? `Sin disponibilidad: otro usuario ya apartó el lote ${lote}.`
            : apiErrorMessage(err, `No fue posible reservar el lote ${lote}`),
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
    setSelection((prev) => {
      const next = new Map(prev);
      if (quantity > 0) {
        next.set(lote, quantity);
      } else {
        next.delete(lote);
      }
      return next;
    });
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
        lote,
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
          Reservas desactivadas: la disponibilidad no descuenta lo apartado por otros usuarios.
        </div>
      ) : null}
      {reservas.enabled && reservasError !== null && !readOnly ? <div className="alert alert-danger py-3">{reservasError}</div> : null}
      {loadError !== null ? <div className="alert alert-danger py-3">{loadError}</div> : null}
      {actionError !== null ? <div className="alert alert-warning py-3">{actionError}</div> : null}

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
                <tr key={l.lote}>
                  <td>{l.lote}</td>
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
                const ocupado = ocupacion.get(l.lote);
                const disponible = disponibleOf(l.lote);
                const sinCupo = quantity === 0 && (disponible <= 0 || pendiente <= 0);
                return (
                  <tr key={l.lote}>
                    <td>
                      <div className="form-check form-check-sm form-check-custom form-check-solid">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          aria-label={`Usar lote ${l.lote}`}
                          checked={quantity > 0}
                          disabled={blocked || sinCupo}
                          onChange={(e) => setQuantity(l.lote, e.target.checked ? Math.min(disponible, pendiente) : 0)}
                        />
                      </div>
                    </td>
                    <td className="fw-semibold">{l.lote}</td>
                    <td className="text-end">{formatInteger(disponible)}</td>
                    <td className="text-end">
                      {ocupado !== undefined ? (
                        <span title={`En uso por: ${ocupado.usuarios.join(', ')}`}>{formatInteger(ocupado.quantity)}</span>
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
                        aria-label={`Cantidad del lote ${l.lote}`}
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
  );
}
