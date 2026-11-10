import { usePermission } from '../../../hooks/usePermission';
import { PERM } from '../lib/permissions';
import {
  hasInboundDelivery,
  hasInvoice,
  hasPurchaseOrder,
  hasSupplierInvoice,
  pendingOutbound,
  sapHint,
} from '../lib/solicitudStatus';
import type { Solicitud } from '../lib/types';

export type SapKind = 'factura' | 'entregaSaliente' | 'pedidoCompra' | 'entregaEntrante' | 'facturaProveedor';

type SapActionBarProps = {
  solicitud: Solicitud;
  busy: boolean;
  onRequest: (kind: SapKind) => void;
};

type SapButton = { kind: SapKind; label: string; done: boolean; enabled: boolean; visible: boolean };

function buttons(s: Solicitud, perms: Record<SapKind, boolean>): SapButton[] {
  const factura = hasInvoice(s);
  const pedido = hasPurchaseOrder(s);
  const entrega = hasInboundDelivery(s);
  const facturaProv = hasSupplierInvoice(s);
  const bloqueado = s.isInconsistent;
  const continua = s.purchaseOrderPossible;

  return [
    {
      kind: 'factura',
      label: factura
        ? `Factura (${s.ovId || 's/n'})${pendingOutbound(s) ? ' — entrega pendiente' : ''}`
        : bloqueado
          ? 'Factura inconsistente'
          : 'Crear factura',
      done: factura,
      enabled: !factura && !bloqueado,
      visible: perms.factura,
    },
    {
      kind: 'entregaSaliente',
      label: 'Reintentar entrega saliente',
      done: false,
      enabled: true,
      visible: perms.entregaSaliente && pendingOutbound(s),
    },
    {
      kind: 'pedidoCompra',
      label: pedido ? `Pedido (${s.ocId || 's/n'})` : 'Crear pedido de compra',
      done: pedido,
      enabled: factura && !pedido && !bloqueado,
      visible: perms.pedidoCompra && continua,
    },
    {
      kind: 'entregaEntrante',
      label: entrega ? `Entrega (${s.deliveryInId})` : s.ndeliveryInId !== '' ? 'Reintentar entrega' : 'Crear entrega entrante',
      done: entrega,
      enabled: pedido && !entrega && !bloqueado,
      visible: perms.entregaEntrante && continua,
    },
    {
      kind: 'facturaProveedor',
      label: facturaProv ? `Fact. Prov. (${s.supplierInvoceId})` : 'Crear factura de proveedor',
      done: facturaProv,
      enabled: entrega && !facturaProv && !bloqueado,
      visible: perms.facturaProveedor && continua,
    },
  ];
}

export function SapActionBar({ solicitud, busy, onRequest }: SapActionBarProps) {
  const canFactura = usePermission(PERM.crearFactura);
  const canPedido = usePermission(PERM.crearPedidoCompra);
  const canEntrega = usePermission(PERM.crearEntregaEntrante);
  const canFacturaProveedor = usePermission(PERM.crearFacturaProveedor);
  const perms: Record<SapKind, boolean> = {
    factura: canFactura,
    entregaSaliente: canFactura || canPedido,
    pedidoCompra: canPedido,
    entregaEntrante: canEntrega,
    facturaProveedor: canFacturaProveedor,
  };
  const visible = buttons(solicitud, perms).filter((b) => b.visible);

  return (
    <div className="card mb-5">
      <div className="card-header min-h-50px">
        <h3 className="card-title fw-bold fs-5">Proceso en SAP</h3>
      </div>
      <div className="card-body py-5">
        <div className={`alert ${solicitud.isInconsistent ? 'alert-light-danger' : 'alert-light-primary'} py-3 mb-5`}>
          {sapHint(solicitud)}
        </div>
        {visible.length === 0 ? (
          <span className="text-muted">No tiene permisos para ejecutar acciones SAP en esta solicitud.</span>
        ) : (
          <div className="d-flex flex-wrap gap-3">
            {visible.map((b) => (
              <button
                key={b.kind}
                type="button"
                className={`btn btn-sm ${b.done ? 'btn-light-success' : b.enabled ? 'btn-primary' : 'btn-light'}`}
                disabled={busy || b.done || !b.enabled}
                onClick={() => onRequest(b.kind)}
              >
                {b.label}
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
