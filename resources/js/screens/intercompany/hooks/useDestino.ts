import { useEffect, useState } from 'react';
import { isRequestCanceled } from '../../../lib/api';
import { apiErrorMessage } from '../../../lib/apiError';
import { intercompanyApi } from '../lib/intercompanyApi';
import type { Compania, Contexto, IntercompanyConfig, Sede, UnidadVenta } from '../lib/types';

export type Destino = { proveedor: number | null; headSapcode: string; currency: string };

type UseDestinoOptions = {
  /** Catálogo de todas las proveedoras (permiso de elegir proveedor en paso 1). */
  todas: boolean;
  /** Desde pedido el almacén es obligatorio; en manual depende de la compañía solicitante. */
  almacenObligatorio: boolean;
};

/** Catálogos y selección de proveedora/unidad de venta/almacén/moneda para crear solicitudes. */
export function useDestino(config: IntercompanyConfig | null, { todas, almacenObligatorio }: UseDestinoOptions) {
  const [contexto, setContexto] = useState<Contexto | null>(null);
  const [sedes, setSedes] = useState<Sede[]>([]);
  const [companias, setCompanias] = useState<Compania[] | null>(null);
  const [grupo, setGrupo] = useState('');
  const [unidadVenta, setUnidadVenta] = useState<UnidadVenta | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [destino, setDestino] = useState<Destino>({ proveedor: null, headSapcode: '', currency: '' });

  useEffect(() => {
    if (config === null) {
      return;
    }
    const ac = new AbortController();
    Promise.all([intercompanyApi.contexto(ac.signal), intercompanyApi.sedes(ac.signal)])
      .then(([ctx, rows]) => {
        setContexto(ctx);
        setSedes(rows);
        setDestino((d) => ({
          ...d,
          currency: d.currency || config.defaultCurrency,
          headSapcode: d.headSapcode || (rows.some((r) => r.sapCode === config.defaultHeadSapcode) ? config.defaultHeadSapcode : ''),
        }));
      })
      .catch((err: unknown) => {
        if (!isRequestCanceled(err)) {
          setError(apiErrorMessage(err, 'No fue posible cargar la compañía solicitante y los almacenes'));
        }
      });

    return () => ac.abort();
  }, [config]);

  useEffect(() => {
    const ac = new AbortController();
    setCompanias(null);
    intercompanyApi
      .companias({ grupo: grupo || undefined, todas }, ac.signal)
      .then((rows) => {
        setCompanias(rows);
        setDestino((d) => {
          if (d.proveedor !== null && rows.some((r) => r.companyId === d.proveedor)) {
            return d;
          }
          return { ...d, proveedor: rows.length === 1 ? (rows[0]?.companyId ?? null) : null };
        });
      })
      .catch((err: unknown) => {
        if (!isRequestCanceled(err)) {
          setError(apiErrorMessage(err, 'No fue posible cargar las compañías proveedoras'));
        }
      });

    return () => ac.abort();
  }, [grupo, todas]);

  useEffect(() => {
    setUnidadVenta(null);
    if (destino.proveedor === null) {
      return;
    }
    const ac = new AbortController();
    intercompanyApi
      .unidadesVenta(destino.proveedor, ac.signal)
      .then((rows) => setUnidadVenta(rows[0] ?? null))
      .catch((err: unknown) => {
        if (!isRequestCanceled(err)) {
          setError(apiErrorMessage(err, 'No fue posible cargar la unidad de venta de la proveedora'));
        }
      });

    return () => ac.abort();
  }, [destino.proveedor]);

  const requiereAlmacen = almacenObligatorio || contexto?.requiereAlmacen === true;
  const blocker =
    destino.proveedor === null
      ? 'Seleccione la compañía proveedora.'
      : unidadVenta === null
        ? 'La proveedora no tiene unidad de venta configurada.'
        : requiereAlmacen && destino.headSapcode === ''
          ? 'Seleccione el almacén destino.'
          : destino.currency === ''
            ? 'Seleccione la moneda.'
            : null;

  return {
    contexto,
    sedes,
    companias,
    grupo,
    setGrupo: (value: string) => {
      setGrupo(value);
      setDestino((d) => ({ ...d, proveedor: null }));
    },
    unidadVenta,
    requiereAlmacen,
    destino,
    setDestino: (patch: Partial<Destino>) => setDestino((d) => ({ ...d, ...patch })),
    error,
    blocker,
  };
}

export type DestinoState = ReturnType<typeof useDestino>;
