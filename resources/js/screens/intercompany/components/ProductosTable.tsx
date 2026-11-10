import { useMemo } from 'react';
import { formatInteger, formatMoney, formatWeight } from '../lib/solicitudStatus';
import type { Producto } from '../lib/types';

type ProductosTableProps = {
  productos: Producto[];
  qty: Map<string, number>;
  search: string;
  currency: string;
  onQuantity: (productId: string, quantity: number) => void;
};

const PAGE_SIZE = 80;

export function ProductosTable({ productos, qty, search, currency, onQuantity }: ProductosTableProps) {
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q === '') {
      return productos;
    }

    return productos.filter(
      (p) =>
        p.productId.toLowerCase().includes(q) ||
        p.productDescription.toLowerCase().includes(q) ||
        (p.buyerItemId ?? '').toLowerCase().includes(q),
    );
  }, [productos, search]);

  const visible = filtered.slice(0, PAGE_SIZE);
  const truncated = filtered.length > PAGE_SIZE;

  if (productos.length === 0) {
    return <p className="text-muted text-center py-10 mb-0">No hay productos en el catálogo.</p>;
  }

  return (
    <>
      {truncated ? (
        <div className="text-muted fs-7 mb-3">
          Mostrando {PAGE_SIZE} de {filtered.length} coincidencias. Afine la búsqueda para ver el resto.
        </div>
      ) : (
        <div className="text-muted fs-7 mb-3">{filtered.length} artículo(s)</div>
      )}
      <div className="table-responsive" style={{ maxHeight: '28rem' }}>
        <table className="table table-row-dashed table-row-gray-300 align-middle fs-6 gy-3 mb-0">
          <thead className="position-sticky top-0 bg-body">
            <tr className="text-start text-muted fw-bold fs-7 text-uppercase gs-0">
              <th>Código</th>
              <th className="min-w-200px">Descripción</th>
              <th>Homologado</th>
              <th className="text-end">Peso unit.</th>
              <th className="text-end">Precio ref. ({currency})</th>
              <th className="text-end min-w-125px">Cant. a solicitar</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((p) => {
              const amount = qty.get(p.productId) ?? 0;
              const price = currency === 'USD' ? p.salesPriceUsd : p.salesPrice;
              return (
                <tr key={p.productId} className={amount > 0 ? 'bg-light-primary' : undefined}>
                  <td className="fw-semibold">{p.productId}</td>
                  <td>{p.productDescription}</td>
                  <td>{p.buyerItemId ?? <span className="text-muted">—</span>}</td>
                  <td className="text-end fs-7">{formatWeight(p.netWeightKg)}</td>
                  <td className="text-end">{price > 0 ? formatMoney(price) : <span className="text-muted">—</span>}</td>
                  <td className="text-end">
                    <input
                      type="number"
                      min={0}
                      step={1}
                      className="form-control form-control-sm form-control-solid text-end"
                      aria-label={`Cantidad de ${p.productId}`}
                      value={amount === 0 ? '' : amount}
                      placeholder="0"
                      onChange={(e) => onQuantity(p.productId, Math.max(0, Math.floor(Number(e.target.value)) || 0))}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {visible.length === 0 ? (
        <p className="text-muted text-center py-8 mb-0">Ningún artículo coincide con «{search}».</p>
      ) : (
        <div className="text-muted fs-8 mt-2 text-end">{formatInteger(visible.length)} fila(s) visibles</div>
      )}
    </>
  );
}
