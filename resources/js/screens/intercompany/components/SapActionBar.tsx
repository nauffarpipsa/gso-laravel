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
import { CopyIdButton } from './CopyIdButton';

export type SapKind = 'factura' | 'entregaSaliente' | 'pedidoCompra' | 'entregaEntrante' | 'facturaProveedor';

type SapActionBarProps = {
  solicitud: Solicitud;
  busy: boolean;
  onRequest: (kind: SapKind) => void;
};

type SapButton = {
  kind: SapKind;
  label: string;
  done: boolean;
  enabled: boolean;
  visible: boolean;
  copyId: string;
};

function sapDocId(value: string): string {
  const id = value.trim();
  return id === '' || id === '0' ? '' : id;
}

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
      copyId: sapDocId(s.ovId),
    },
    {
      kind: 'entregaSaliente',
      label: 'Reintentar entrega saliente',
      done: false,
      enabled: true,
      visible: perms.entregaSaliente && pendingOutbound(s),
      copyId: sapDocId(s.outboundId) || sapDocId(s.ovId),
    },
    {
      kind: 'pedidoCompra',
      label: pedido ? `Pedido (${s.ocId || 's/n'})` : 'Crear pedido de compra',
      done: pedido,
      enabled: factura && !pedido && !bloqueado,
      visible: perms.pedidoCompra && continua,
      copyId: sapDocId(s.ocId),
    },
    {
      kind: 'entregaEntrante',
      label: entrega ? `Entrega (${s.deliveryInId})` : s.ndeliveryInId !== '' ? 'Reintentar entrega' : 'Crear entrega entrante',
      done: entrega,
      enabled: pedido && !entrega && !bloqueado,
      visible: perms.entregaEntrante && continua,
      copyId: sapDocId(s.deliveryInId) || sapDocId(s.ndeliveryInId),
    },
    {
      kind: 'facturaProveedor',
      label: facturaProv ? `Fact. Prov. (${s.supplierInvoceId})` : 'Crear factura de proveedor',
      done: facturaProv,
      enabled: entrega && !facturaProv && !bloqueado,
      visible: perms.facturaProveedor && continua,
      copyId: sapDocId(s.supplierInvoceId),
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
              <div key={b.kind} className="btn-group">
                <button
                  type="button"
                  className={`btn btn-sm ${b.done ? 'btn-light-success' : b.enabled ? 'btn-primary' : 'btn-light'}`}
                  disabled={busy || b.done || !b.enabled}
                  onClick={() => onRequest(b.kind)}
                >
                  {b.label}
                </button>
                {b.copyId !== '' ? (
                  <CopyIdButton
                    id={b.copyId}
                    className={`btn btn-sm btn-icon ${b.done ? 'btn-light-success' : 'btn-light'}`}
                  />
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
