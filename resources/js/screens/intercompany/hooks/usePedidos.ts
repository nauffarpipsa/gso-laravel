import { useCallback, useEffect, useRef, useState } from 'react';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import { intercompanyApi } from '../lib/intercompanyApi';
import type { Pedido } from '../lib/types';

type PedidosEntry = { data: Pedido[]; advertencias: string[] };

const pedidosCache = new Map<string, PedidosEntry>();

function pedidosKey(desde: string, hasta: string): string {
  return `${desde}|${hasta}`;
}

export function usePedidos() {
  const acRef = useRef<AbortController | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [advertencias, setAdvertencias] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async (desde: string, hasta: string, force = false) => {
    const key = pedidosKey(desde, hasta);
    if (!force) {
      const hit = pedidosCache.get(key);
      if (hit !== undefined) {
        acRef.current?.abort();
        setPedidos(hit.data);
        setAdvertencias(hit.advertencias);
        setError(null);
        setLoaded(true);
        setLoading(false);

        return;
      }
    }

    acRef.current?.abort();
    const ac = new AbortController();
    acRef.current = ac;
    setLoading(true);
    setError(null);
    try {
      const res = await intercompanyApi.pedidos(desde, hasta, ac.signal);
      if (ac.signal.aborted) {
        return;
      }
      pedidosCache.set(key, { data: res.data, advertencias: res.advertencias });
      setPedidos(res.data);
      setAdvertencias(res.advertencias);
      setLoaded(true);
    } catch (err) {
      if (isRequestCanceled(err) || ac.signal.aborted) {
        return;
      }
      pedidosCache.delete(key);
      setPedidos([]);
      setAdvertencias([]);
      setLoaded(true);
      setError(apiErrorMessage(err, 'No fue posible cargar los pedidos de venta'));
    } finally {
      if (!ac.signal.aborted) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => () => acRef.current?.abort(), []);

  return { pedidos, advertencias, loading, error, loaded, load };
}
