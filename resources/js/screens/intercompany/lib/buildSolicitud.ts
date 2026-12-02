import type { DetalleNuevo, OrigenPedido, Pedido, Producto, ProductoPeso } from './types';

export function detailsFromCatalog(catalog: Producto[], qty: Map<string, number>): DetalleNuevo[] {
  return catalog.flatMap((product) => {
    const quantityRequested = qty.get(product.productId) ?? 0;
    if (quantityRequested <= 0) {
      return [];
    }

    return [
      {
        itemCode: product.productId,
        itemDscription: product.productDescription,
        quantityRequested,
        weight: product.netWeightKg,
        buyerItemId: product.buyerItemId,
        buyerItemDescription: product.buyerItemDescription,
      },
    ];
  });
}

export type PedidoSeleccion = {
  key: string;
  orderId: string;
  customerId: string;
  customerName: string;
  documentDescription: string;
  createdOnDate: string;
  productCode: string;
  productDescription: string;
  requestedQuantity: number;
};

export function pedidoLineKey(orderId: string, linea: { orderLineCode: string; productCode: string }): string {
  return `${orderId}|${linea.orderLineCode}|${linea.productCode}`;
}

export function flattenPedidos(pedidos: Pedido[]): PedidoSeleccion[] {
  return pedidos.flatMap((pedido) =>
    pedido.lineas.map((linea) => ({
      key: pedidoLineKey(pedido.orderId, linea),
      orderId: pedido.orderId,
      customerId: pedido.accountCode,
      customerName: pedido.accountDescription,
      documentDescription: pedido.documentDescription,
      createdOnDate: pedido.createdOnDate,
      productCode: linea.productCode,
      productDescription: linea.productDescription,
      requestedQuantity: linea.requestedQuantity,
    })),
  );
}

export function detailsFromPedidos(
  selected: PedidoSeleccion[],
  qty: Map<string, number>,
  weights: Record<string, ProductoPeso>,
): DetalleNuevo[] {
  const byCode = new Map<string, DetalleNuevo>();
  selected.forEach((row) => {
    const quantityRequested = qty.get(row.key) ?? 0;
    if (quantityRequested <= 0) {
      return;
    }
    const weight = weights[row.productCode];
    const current = byCode.get(row.productCode) ?? {
      itemCode: row.productCode,
      itemDscription: weight?.productDescription || row.productDescription,
      quantityRequested: 0,
      weight: weight?.netWeightKg ?? 0,
      buyerItemId: weight?.buyerItemId ?? null,
      buyerItemDescription: weight?.buyerItemDescription ?? null,
    };
    current.quantityRequested += quantityRequested;
    byCode.set(row.productCode, current);
  });

  return [...byCode.values()];
}

export function originFromPedidos(selected: PedidoSeleccion[], qty: Map<string, number>): OrigenPedido[] {
  const byOrder = new Map<string, OrigenPedido>();
  selected.forEach((row) => {
    const quantity = qty.get(row.key) ?? 0;
    if (quantity <= 0) {
      return;
    }
    const current = byOrder.get(row.orderId) ?? { orderId: row.orderId, customerId: row.customerId, items: [] };
    const item = current.items.find((entry) => entry.productId === row.productCode);
    if (item !== undefined) {
      item.quantity += quantity;
    } else {
      current.items.push({ productId: row.productCode, quantity });
    }
    byOrder.set(row.orderId, current);
  });

  return [...byOrder.values()];
}

export function selectedCount(qty: Map<string, number>): number {
  let count = 0;
  qty.forEach((value) => {
    if (value > 0) {
      count += 1;
    }
  });

  return count;
}

export function setQuantity(prev: Map<string, number>, key: string, value: number): Map<string, number> {
  const next = new Map(prev);
  if (value > 0) {
    next.set(key, value);
  } else {
    next.delete(key);
  }

  return next;
}
