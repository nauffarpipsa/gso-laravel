import { useCallback, useEffect, useState } from 'react';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import { intercompanyApi } from '../lib/intercompanyApi';
import type { SolicitudDetalle } from '../lib/types';

export function useSolicitudDetalle(id: number | null) {
  const [detalle, setDetalle] = useState<SolicitudDetalle | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal, silent = false) => {
      if (id === null) {
        return;
      }
      if (!silent) {
        setLoading(true);
      }
      setError(null);
      try {
        setDetalle(await intercompanyApi.detalle(id, signal));
      } catch (err) {
        if (isRequestCanceled(err)) {
          return;
        }
        setError(apiErrorMessage(err, 'No fue posible cargar la solicitud'));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [id],
  );

  useEffect(() => {
    const ac = new AbortController();
    void load(ac.signal);

    return () => ac.abort();
  }, [load]);

  return { detalle, loading, error, reload: () => load(undefined, true) };
}
