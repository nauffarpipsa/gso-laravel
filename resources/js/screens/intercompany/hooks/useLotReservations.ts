import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { intercompanyApi } from '../lib/intercompanyApi';

const HEARTBEAT_MS = 60_000;

export type LotReservations = {
  enabled: boolean;
  reserve: (articulo: string, lote: string, cantidad: number, disponible: number) => Promise<void>;
  release: (articulo: string, lote: string) => Promise<void>;
  releaseAll: () => Promise<void>;
};

const keyOf = (articulo: string, lote: string) => `${articulo}|${lote}`;

/**
 * Reservas temporales (TTL) de los lotes que el proveedor va asignando en esta solicitud.
 * userId y documentId los fija el BFF; aquí solo se recuerdan los reservationId para
 * mantenerlos vivos (heartbeat) y liberarlos al confirmar o al salir de la pantalla.
 */
export function useLotReservations(solicitudId: number, enabled: boolean): LotReservations {
  const tracked = useRef(new Map<string, { articulo: string; reservationId: string }>());
  const [trackedCount, setTrackedCount] = useState(0);

  const sync = () => setTrackedCount(tracked.current.size);

  const release = useCallback(
    async (articulo: string, lote: string) => {
      const key = keyOf(articulo, lote);
      const known = tracked.current.get(key);
      if (!enabled || known === undefined) {
        return;
      }
      await intercompanyApi.liberar(solicitudId, known.reservationId, articulo);
      tracked.current.delete(key);
      sync();
    },
    [enabled, solicitudId],
  );

  const reserve = useCallback(
    async (articulo: string, lote: string, cantidad: number, disponible: number) => {
      if (!enabled) {
        return;
      }
      if (cantidad <= 0) {
        await release(articulo, lote);
        return;
      }
      const reservationId = await intercompanyApi.reservar(solicitudId, { articulo, lote, cantidad, disponible });
      tracked.current.set(keyOf(articulo, lote), { articulo, reservationId });
      sync();
    },
    [enabled, release, solicitudId],
  );

  const releaseAll = useCallback(async () => {
    const entries = [...tracked.current.values()];
    tracked.current.clear();
    sync();
    await Promise.allSettled(entries.map((e) => intercompanyApi.liberar(solicitudId, e.reservationId, e.articulo)));
  }, [solicitudId]);

  useEffect(() => {
    if (!enabled || trackedCount === 0) {
      return;
    }
    const timer = window.setInterval(() => {
      const ids = [...tracked.current.values()].map((e) => e.reservationId);
      intercompanyApi.heartbeat(solicitudId, ids).catch((err: unknown) => {
        console.warn('Heartbeat de reservas falló; expirarán por TTL si persiste', err);
      });
    }, HEARTBEAT_MS);

    return () => window.clearInterval(timer);
  }, [enabled, solicitudId, trackedCount]);

  useEffect(() => {
    const map = tracked.current;

    return () => {
      const entries = [...map.values()];
      map.clear();
      entries.forEach((e) => {
        intercompanyApi.liberar(solicitudId, e.reservationId, e.articulo).catch((err: unknown) => {
          console.warn(`No se liberó la reserva ${e.reservationId}; expirará por TTL`, err);
        });
      });
    };
  }, [solicitudId]);

  return useMemo(() => ({ enabled, reserve, release, releaseAll }), [enabled, release, releaseAll, reserve]);
}
