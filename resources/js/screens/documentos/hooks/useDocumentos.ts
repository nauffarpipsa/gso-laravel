import { isAxiosError } from 'axios';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../../../lib/api';
import { isPendingRow, todayIso } from '../lib/documentoStatus';
import type { DocumentoRow } from '../lib/types';

export type DocumentosFilters = {
  search: string;
  allCountries: boolean;
  dateInitial: string;
  dateEnd: string;
  onlyPending: boolean;
  limit: number;
};

function messageFromError(error: unknown): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: string } | undefined;
    if (data?.message != null && data.message !== '') {
      return data.message;
    }
  }

  return 'No fue posible cargar los documentos';
}

export function useDocumentos(paused: boolean, enabled = true) {
  const [filters, setFilters] = useState<DocumentosFilters>({
    search: '',
    allCountries: false,
    dateInitial: todayIso(),
    dateEnd: todayIso(),
    onlyPending: true,
    limit: 1000,
  });
  const [rows, setRows] = useState<DocumentoRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    if (!enabled) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await api.get<{ data: DocumentoRow[] }>('/documentos', {
        signal,
        params: {
          requested_date_initial: filters.dateInitial,
          requested_date_end: filters.dateEnd,
          all_countries: filters.allCountries,
          skip: 0,
          limit: filters.limit,
        },
      });
      setRows(res.data.data);
    } catch (err) {
      if (signal?.aborted) {
        return;
      }
      setError(messageFromError(err));
    } finally {
      if (!signal?.aborted) {
        setLoading(false);
      }
    }
  }, [enabled, filters.allCountries, filters.dateEnd, filters.dateInitial, filters.limit]);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    const ac = new AbortController();
    void load(ac.signal);

    return () => ac.abort();
  }, [enabled, load]);

  useEffect(() => {
    if (paused || !enabled) {
      return;
    }

    const id = window.setInterval(() => {
      void load();
    }, 30_000);

    return () => window.clearInterval(id);
  }, [enabled, load, paused]);

  const visibleRows = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return rows.filter((row) => {
      if (filters.onlyPending && !isPendingRow(row)) {
        return false;
      }
      if (q === '') {
        return true;
      }

      const haystack = [
        row.number,
        row.petitioner,
        row.branch_country,
        row.authorization_description ?? '',
        row.client_name,
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });
  }, [filters.onlyPending, filters.search, rows]);

  return { filters, setFilters, rows: visibleRows, loading, error, load, setError };
}
