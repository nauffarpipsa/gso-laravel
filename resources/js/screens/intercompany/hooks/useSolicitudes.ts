import { useCallback, useEffect, useState } from 'react';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import { intercompanyApi } from '../lib/intercompanyApi';
import type { Solicitud, Vista } from '../lib/types';

export type SolicitudesFilters = {
  vista: Vista;
  desde: string;
  hasta: string;
};

export function useSolicitudes(filters: SolicitudesFilters | null) {
  const [rows, setRows] = useState<Solicitud[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      if (filters === null) {
        return;
      }
      setLoading(true);
      setError(null);
      try {
        setRows(
          await intercompanyApi.solicitudes(
            { vista: filters.vista, desde: filters.desde || undefined, hasta: filters.hasta || undefined },
            signal,
          ),
        );
      } catch (err) {
        if (isRequestCanceled(err)) {
          return;
        }
        setError(apiErrorMessage(err, 'No fue posible cargar las solicitudes'));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [filters],
  );

  useEffect(() => {
    const ac = new AbortController();
    void load(ac.signal);

    return () => ac.abort();
  }, [load]);

  return { rows, loading, error, reload: () => void load() };
}
