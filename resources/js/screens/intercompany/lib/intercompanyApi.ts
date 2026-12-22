import { api } from '../../../lib/api';
import type {
  Compania,
  Contexto,
  IntercompanyConfig,
  LineaMargen,
  LoteAsignado,
  LoteDisponible,
  LotesMeta,
  NuevaSolicitud,
  Pedido,
  Producto,
  ProductoPeso,
  Reserva,
  SapResult,
  Sede,
  Solicitud,
  SolicitudDetalle,
  UnidadInventario,
  UnidadVenta,
  Vista,
} from './types';

type Envelope<T> = { data: T };

/** Las acciones SAP pueden tardar varios minutos (DirectSales espera la entrega saliente). */
const SAP_TIMEOUT_MS = 12 * 60 * 1000;

async function get<T>(url: string, params?: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
  const res = await api.get<Envelope<T>>(url, { params, signal });
  return res.data.data;
}

async function send<T>(method: 'post' | 'put', url: string, body?: unknown, timeout?: number): Promise<T> {
  const res = await api.request<T>({ method, url, data: body, timeout });
  return res.data;
}

/** Tasas por 1 USD que pide el BFF cuando PurchaseOrders responde que faltan. */
export type TasasCambio = {
  exchangeRate?: number;
  usdExchangeRate?: number;
};

export type LineaConfirmacion = {
  id: number;
  quantityConfirmed: number;
  lotes: Pick<LoteAsignado, 'id' | 'lote' | 'quantity'>[];
};

export const intercompanyApi = {
  config: (signal?: AbortSignal) => get<IntercompanyConfig>('/intercompany/config', undefined, signal),
  contexto: (signal?: AbortSignal) => get<Contexto>('/intercompany/contexto', undefined, signal),
  companias: (params: { grupo?: string; todas?: boolean }, signal?: AbortSignal) =>
    get<Compania[]>('/intercompany/companias', { grupo: params.grupo, todas: params.todas ? 1 : undefined }, signal),
  sedes: (signal?: AbortSignal) => get<Sede[]>('/intercompany/sedes', undefined, signal),
  unidadesVenta: (proveedor: number, signal?: AbortSignal) =>
    get<UnidadVenta[]>('/intercompany/unidades-venta', { proveedor }, signal),
  unidadesInventario: (signal?: AbortSignal) => get<UnidadInventario[]>('/intercompany/unidades-inventario', undefined, signal),
  async productos(params: { proveedor?: number; moneda: string }, signal?: AbortSignal) {
    const res = await api.get<{ data: Producto[]; avisoPrecios: string | null }>('/intercompany/productos', { params, signal });
    return res.data;
  },
  pesos: (proveedor: number, productIds: string[]) =>
    send<Envelope<Record<string, ProductoPeso>>>('post', '/intercompany/productos/pesos', { proveedor, productIds }).then((r) => r.data),
  async pedidos(desde: string, hasta: string, signal?: AbortSignal) {
    const res = await api.get<{ data: Pedido[]; advertencias: string[] }>('/intercompany/pedidos', { params: { desde, hasta }, signal });
    return res.data;
  },
  async lotes(productId: string, signal?: AbortSignal) {
    const res = await api.get<{ data: LoteDisponible[]; meta: LotesMeta }>(
      `/intercompany/lotes/${encodeURIComponent(productId)}`,
      { signal },
    );
    return { lotes: res.data.data, meta: res.data.meta };
  },

  solicitudes: (params: { vista: Vista; desde?: string; hasta?: string }, signal?: AbortSignal) =>
    get<Solicitud[]>('/intercompany/solicitudes', params, signal),
  detalle: (id: number, signal?: AbortSignal) => get<SolicitudDetalle>(`/intercompany/solicitudes/${id}`, undefined, signal),
  crear: (body: NuevaSolicitud, desdePedido: boolean) =>
    send<{ data: { id: number | null }; message: string }>(
      'post',
      desdePedido ? '/intercompany/solicitudes/desde-pedido' : '/intercompany/solicitudes',
      body,
    ),
  confirmar: (id: number, invSapcode: string, details: LineaConfirmacion[]) =>
    send<SapResult>('put', `/intercompany/solicitudes/${id}/confirmar`, { invSapcode, details }),
  rechazar: (id: number) => send<SapResult>('put', `/intercompany/solicitudes/${id}/rechazar`),
  reasignarLotes: (id: number, details: Omit<LineaConfirmacion, 'quantityConfirmed'>[]) =>
    send<SapResult>('put', `/intercompany/solicitudes/${id}/lotes`, { details }),
  editarMargen: (id: number, details: LineaMargen[]) =>
    send<SapResult>('put', `/intercompany/solicitudes/${id}/margen`, { details }),

  factura: (id: number, freight: number) =>
    send<SapResult>('post', `/intercompany/solicitudes/${id}/factura`, { freight }, SAP_TIMEOUT_MS),
  entregaSaliente: (id: number) => send<SapResult>('post', `/intercompany/solicitudes/${id}/entrega-saliente`, undefined, SAP_TIMEOUT_MS),
  pedidoCompra: (id: number, currency: string, freightUsd: number | null, rates: TasasCambio | null = null) =>
    send<SapResult>('post', `/intercompany/solicitudes/${id}/pedido-compra`, { currency, freightUsd, ...rates }, SAP_TIMEOUT_MS),
  entregaEntrante: (id: number) => send<SapResult>('post', `/intercompany/solicitudes/${id}/entrega-entrante`, undefined, SAP_TIMEOUT_MS),
  facturaProveedor: (id: number, date: string, currency: string | null) =>
    send<SapResult>('post', `/intercompany/solicitudes/${id}/factura-proveedor`, { date, currency }, SAP_TIMEOUT_MS),

  reservas: (id: number, articulo: string, signal?: AbortSignal) =>
    get<Reserva[]>(`/intercompany/solicitudes/${id}/reservas`, { articulo }, signal),
  reservar: (id: number, body: { articulo: string; lote: string; cantidad: number; disponible: number }) =>
    send<Envelope<{ reservationId: string }>>('post', `/intercompany/solicitudes/${id}/reservas`, body).then((r) => r.data.reservationId),
  async liberar(id: number, reservationId: string, articulo: string): Promise<void> {
    await api.delete(`/intercompany/solicitudes/${id}/reservas/${encodeURIComponent(reservationId)}`, { params: { articulo } });
  },
  heartbeat: (id: number, reservationIds: string[]) =>
    send<void>('post', `/intercompany/solicitudes/${id}/reservas/heartbeat`, { reservationIds }),
};
