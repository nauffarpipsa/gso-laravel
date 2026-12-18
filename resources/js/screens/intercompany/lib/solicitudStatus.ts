import type { Linea, Solicitud } from './types';

export type Workflow = 'SENT' | 'CONFIRMED' | 'REJECTED' | 'CANCELLED';

export type Proceso = { key: string; label: string; badge: string };

/** Rechazada = anulada antes de confirmar; cancelada = anulada ya confirmada (conserva cantidades). */
export function workflowOf(s: Solicitud): Workflow {
  if (!s.status) {
    return s.confirmed ? 'CANCELLED' : 'REJECTED';
  }

  return s.confirmed ? 'CONFIRMED' : 'SENT';
}

const WORKFLOW: Record<Workflow, Proceso> = {
  SENT: { key: 'SENT', label: 'Sin Confirmar', badge: 'badge-light-warning' },
  CONFIRMED: { key: 'CONFIRMED', label: 'Confirmada', badge: 'badge-light-success' },
  REJECTED: { key: 'REJECTED', label: 'Rechazada', badge: 'badge-light-danger' },
  CANCELLED: { key: 'CANCELLED', label: 'Cancelada', badge: 'badge-light-dark' },
};

export function workflowBadge(s: Solicitud): Proceso {
  return WORKFLOW[workflowOf(s)];
}

export const hasInvoice = (s: Solicitud) => s.hasOv || s.ovId !== '';
export const hasPurchaseOrder = (s: Solicitud) => s.hasOc || s.ocId !== '';
export const hasInboundDelivery = (s: Solicitud) => s.deliveryInId !== '';
export const hasSupplierInvoice = (s: Solicitud) => s.supplierInvoceId !== '';

/** OV creada y marcada inconsistente sin pedido: se puede reconsultar la entrega saliente. */
export function pendingOutbound(s: Solicitud): boolean {
  return !hasPurchaseOrder(s) && s.isInconsistent && s.ovId !== '' && s.ovId !== '0';
}

/** Avance operativo después de confirmar: venta directa → pedido → entrega → factura proveedor. */
export function procesoOf(s: Solicitud): Proceso {
  const wf = workflowOf(s);
  if (wf !== 'CONFIRMED') {
    return WORKFLOW[wf];
  }
  if (hasSupplierInvoice(s)) {
    return { key: 'FACT_PROV', label: 'Fact. proveedor', badge: 'badge-success' };
  }
  if (hasInboundDelivery(s)) {
    return { key: 'ENTREGA_IN', label: 'Entrega entrante', badge: 'badge-light-success' };
  }
  if (s.ndeliveryInId !== '') {
    return { key: 'ENTREGA_NOTIF', label: 'Entrega (notificación)', badge: 'badge-light-warning' };
  }
  if (hasPurchaseOrder(s)) {
    return { key: 'PEDIDO', label: 'Pedido de compra', badge: 'badge-light-info' };
  }
  if (hasInvoice(s)) {
    if (s.isInconsistent) {
      return pendingOutbound(s)
        ? { key: 'OV_PEND_OUT', label: 'Entrega saliente pend.', badge: 'badge-light-warning' }
        : { key: 'OV_INCONS', label: 'Venta directa inconsistente', badge: 'badge-light-danger' };
    }
    return { key: 'OV', label: 'Venta directa', badge: 'badge-light-primary' };
  }

  return WORKFLOW.CONFIRMED;
}

export function sapHint(s: Solicitud): string {
  if (!hasInvoice(s)) {
    return s.isInconsistent
      ? 'Venta directa inconsistente: no reenviar. Revise en SAP o con soporte.'
      : 'Solicitud confirmada. Cree la factura en SAP (paso 1 de 4).';
  }
  if (!s.purchaseOrderPossible) {
    return 'Factura creada. Esta solicitud no admite pedido de compra, entrega ni factura de proveedor.';
  }
  if (pendingOutbound(s)) {
    return `Factura ${s.ovId} creada, pero la entrega saliente no está liberada. El pedido de compra está bloqueado; use «Reintentar entrega saliente».`;
  }
  if (s.isInconsistent) {
    return s.ovId !== ''
      ? `Venta directa ${s.ovId} inconsistente: no se puede continuar. Revise en SAP.`
      : 'Solicitud inconsistente: no se puede continuar. Revise en SAP o con soporte.';
  }
  if (!hasPurchaseOrder(s)) {
    return 'Factura creada. Continúe con el pedido de compra en SAP (paso 2 de 4).';
  }
  if (!hasInboundDelivery(s)) {
    return s.ndeliveryInId !== ''
      ? 'Notificación de entrega registrada. Reintente para confirmar la tarea logística.'
      : 'Pedido creado. Continúe con la entrega entrante en SAP (paso 3 de 4).';
  }
  if (!hasSupplierInvoice(s)) {
    return 'Entrega entrante lista. Continúe con la factura de proveedor en SAP (paso 4 de 4).';
  }

  return 'Proceso SAP completado: factura, pedido, entrega entrante y factura de proveedor.';
}

/** Código del lado comprador (homologado o mapping de costo). */
export function alternateCode(l: Linea): { code: string; description: string } {
  if (l.itemCodeHomolocated) {
    return { code: l.itemCodeHomolocated, description: l.dscriptionCodeHomolocated ?? '' };
  }
  if (l.itemCodeMapping) {
    return { code: l.itemCodeMapping, description: l.dscriptionCodeMapping ?? '' };
  }

  return { code: '', description: '' };
}

const money = new Intl.NumberFormat('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat('es-HN', { maximumFractionDigits: 0 });
const tons = new Intl.NumberFormat('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 4 });

export const formatMoney = (value: number) => money.format(value);
export const formatInteger = (value: number) => integer.format(value);

export function formatWeight(kg: number): string {
  return kg > 0 ? `${tons.format(kg / 1000)} Ton (${money.format(kg)} KG)` : '—';
}

/** `weight` de la línea es unitario (KG). */
export function totalWeightKg(items: { weight: number; quantity: number }[]): number {
  return items.reduce((acc, item) => acc + item.weight * item.quantity, 0);
}

export function formatDateTime(iso: string): string {
  if (iso === '') {
    return '—';
  }
  const date = new Date(/[zZ]|[+-]\d{2}:?\d{2}$/.test(iso) ? iso : `${iso}Z`);
  if (Number.isNaN(date.getTime())) {
    return iso;
  }

  return date.toLocaleString('es-HN', { dateStyle: 'short', timeStyle: 'short' });
}

export function todayIso(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;

  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

export function addDaysIso(iso: string, days: number): string {
  const date = new Date(`${iso}T12:00:00`);
  date.setDate(date.getDate() + days);

  return date.toISOString().slice(0, 10);
}
