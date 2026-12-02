import { useEffect, useState } from 'react';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import { intercompanyApi } from '../lib/intercompanyApi';
import type { Producto } from '../lib/types';

type CatalogEntry = { data: Producto[]; avisoPrecios: string | null };

const catalogCache = new Map<string, CatalogEntry>();

function catalogKey(proveedor: number | null, currency: string): string {
  return `${proveedor ?? 'session'}:${currency}`;
}

type UseProductosArgs = {
  proveedor: number | null;
  currency: string;
  /** Sin permiso de elegir proveedor el catálogo es el de la compañía de sesión. */
  requireProveedor: boolean;
};

export function useProductos({ proveedor, currency, requireProveedor }: UseProductosArgs) {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [avisoPrecios, setAvisoPrecios] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const ready = currency !== '' && (!requireProveedor || proveedor !== null);

  useEffect(() => {
    if (!ready) {
      setLoading(false);
      setError(null);

      return;
    }

    const key = catalogKey(proveedor, currency);
    const hit = catalogCache.get(key);
    if (hit !== undefined) {
      setProductos(hit.data);
      setAvisoPrecios(hit.avisoPrecios);
      setError(null);
      setLoading(false);

      return;
    }

    const ac = new AbortController();
    setLoading(true);
    setError(null);
    intercompanyApi
      .productos({ proveedor: proveedor ?? undefined, moneda: currency }, ac.signal)
      .then((res) => {
        const entry = { data: res.data, avisoPrecios: res.avisoPrecios };
        catalogCache.set(key, entry);
        setProductos(entry.data);
        setAvisoPrecios(entry.avisoPrecios);
      })
      .catch((err: unknown) => {
        if (isRequestCanceled(err)) {
          return;
        }
        setProductos([]);
        setError(apiErrorMessage(err, 'No fue posible cargar el catálogo de productos'));
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      });

    return () => ac.abort();
  }, [currency, proveedor, ready, retryKey]);

  return {
    productos,
    avisoPrecios,
    loading,
    error,
    ready,
    retry: () => {
      catalogCache.delete(catalogKey(proveedor, currency));
      setRetryKey((n) => n + 1);
    },
  };
}
