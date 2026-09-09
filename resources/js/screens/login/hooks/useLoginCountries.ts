import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { api } from '../../../lib/api';
import type { CatalogEntry } from '../../../types/auth';
import { labelCountryOptions, normalizeCountryRow, type CountryRow } from '../lib/loginCatalog';

const LAST_SAP_KEY = 'lastSelectedSapCode';
const CATALOG_DEBOUNCE_MS = 300;
const CATALOG_MIN_INTERVAL_MS = 1000;

function optionValue(entry: CatalogEntry): string {
  return entry.sapCode !== '' ? entry.sapCode : entry.countryId;
}

function isCanceled(error: unknown): boolean {
  return axios.isCancel(error) || (axios.isAxiosError(error) && error.code === 'ERR_CANCELED');
}

export function useLoginCountries(companyId: string, enabled: boolean) {
  const [countries, setCountries] = useState<CatalogEntry[]>([]);
  const [sapCode, setSapCode] = useState('');
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const lastStartedAt = useRef(0);

  useEffect(() => {
    if (!enabled || companyId === '') {
      return;
    }

    let alive = true;
    const requestedId = companyId;

    // No abort al cambiar de compañía: la petición vieja termina sola y se ignora.
    setCatalogLoading(true);
    setCatalogError(null);
    setCountries([]);
    setSapCode('');

    const elapsed = Date.now() - lastStartedAt.current;
    const delay =
      lastStartedAt.current === 0 ? 0 : Math.max(CATALOG_DEBOUNCE_MS, CATALOG_MIN_INTERVAL_MS - elapsed);

    const timer = window.setTimeout(() => {
      lastStartedAt.current = Date.now();
      void (async () => {
        try {
          const res = await api.get<{ statusResult?: boolean; dataResult?: CountryRow[]; messageResult?: string }>(
            '/auth/countries',
            { params: { companyId: requestedId } },
          );
          if (!alive) {
            return;
          }
          if (res.data.statusResult === false) {
            throw new Error(res.data.messageResult ?? 'No se obtuvo el catálogo.');
          }
          const rows = Array.isArray(res.data.dataResult) ? res.data.dataResult : [];
          const entries = rows
            .map((row) => normalizeCountryRow(row, 'pipsa'))
            .filter((row): row is CatalogEntry => row !== null);
          const labeled = labelCountryOptions(entries);
          setCountries(labeled);
          const lastSap = window.localStorage.getItem(LAST_SAP_KEY);
          const initial =
            labeled.find((entry) => entry.sapCode === lastSap || entry.countryId === lastSap) ?? labeled[0];
          setSapCode(initial ? optionValue(initial) : '');
          if (labeled.length === 0) {
            setCatalogError('No hay países configurados para esta compañía.');
          }
        } catch (error) {
          if (!alive || isCanceled(error)) {
            return;
          }
          const msg = error instanceof Error ? error.message : 'No fue posible cargar los países.';
          setCatalogError(msg);
        } finally {
          if (alive) {
            setCatalogLoading(false);
          }
        }
      })();
    }, Math.max(0, delay));

    return () => {
      alive = false;
      window.clearTimeout(timer);
    };
  }, [companyId, enabled]);

  return { countries, sapCode, setSapCode, catalogLoading, catalogError };
}
