import { useCallback, useState } from 'react';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import { intercompanyApi } from '../lib/intercompanyApi';
import type { Pedido } from '../lib/types';

export function usePedidos() {
  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [advertencias, setAdvertencias] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async (desde: string, hasta: string, signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const res = await intercompanyApi.pedidos(desde, hasta, signal);
      setPedidos(res.data);
      setAdvertencias(res.advertencias);
      setLoaded(true);
    } catch (err) {
      if (isRequestCanceled(err)) {
        return;
      }
      setPedidos([]);
      setError(apiErrorMessage(err, 'No fue posible cargar los pedidos de venta'));
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, []);

  return { pedidos, advertencias, loading, error, loaded, load };
}
