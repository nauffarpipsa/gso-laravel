import type { Producto } from './types';

export type ExcelPreviewRow =
  | { status: 'ok'; productId: string; productDescription: string; cantidad: number; netWeightKg: number; message: string }
  | { status: 'error'; rowNum: number; productId: string; cantidad: string; message: string };

const PRODUCT_ALIASES = ['idproducto', 'productid', 'productcode', 'codigo', 'codigoproducto', 'producto', 'sku', 'item', 'articulo', 'articuloid'];
const QTY_ALIASES = ['cantidad', 'cant', 'qty', 'quantity', 'quantityrequested', 'cantidadasolicitar', 'qtyrequest'];

const loadSheetJs = () => import('xlsx');

function normHeader(header: string): string {
  return header
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\s_-]+/g, '');
}

function toQuantity(value: unknown): number {
  if (typeof value === 'number') {
    return value;
  }
  const n = Number.parseFloat(String(value ?? '').trim().replace(/,/g, ''));

  return Number.isFinite(n) ? n : Number.NaN;
}

export async function downloadExcelTemplate(): Promise<void> {
  const XLSX = await loadSheetJs();
  const ws = XLSX.utils.aoa_to_sheet([
    ['id_producto', 'cantidad'],
    ['PROD-001', 10],
    ['PROD-002', 5],
  ]);
  ws['!cols'] = [{ wch: 18 }, { wch: 12 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Articulos');
  XLSX.writeFile(wb, 'Plantilla_Solicitud_Manual.xlsx');
}

/**
 * Lee la primera hoja (xlsx/xls/csv) y la cruza con el catálogo por productId o buyerItemId;
 * códigos repetidos acumulan cantidad. Sin encabezados reconocidos: col. 1 = código, col. 2 = cantidad.
 */
export async function parseExcelAgainstCatalog(file: File, catalog: Producto[]): Promise<ExcelPreviewRow[]> {
  const XLSX = await loadSheetJs();
  const workbook = XLSX.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  if (sheet === undefined) {
    throw new Error('El archivo no contiene hojas');
  }
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false });
  if (rows.length === 0) {
    throw new Error('El archivo no tiene filas de datos');
  }

  const byId = new Map(catalog.map((p) => [p.productId.trim().toUpperCase(), p]));
  const byBuyerItem = new Map<string, Producto>();
  catalog.forEach((p) => {
    const buyer = (p.buyerItemId ?? '').trim().toUpperCase();
    if (buyer !== '' && !byBuyerItem.has(buyer)) {
      byBuyerItem.set(buyer, p);
    }
  });

  const ok = new Map<string, Extract<ExcelPreviewRow, { status: 'ok' }>>();
  const errors: ExcelPreviewRow[] = [];

  rows.forEach((row, index) => {
    let code = '';
    let rawQty: unknown = '';
    Object.entries(row).forEach(([header, value]) => {
      const key = normHeader(header);
      if (PRODUCT_ALIASES.includes(key)) {
        code = String(value ?? '').trim();
      } else if (QTY_ALIASES.includes(key)) {
        rawQty = value;
      }
    });
    if (code === '') {
      const values = Object.values(row);
      code = String(values[0] ?? '').trim();
      if (rawQty === '' && values.length >= 2) {
        rawQty = values[1];
      }
    }

    const rowNum = index + 2;
    const qty = toQuantity(rawQty);
    if (code === '') {
      errors.push({ status: 'error', rowNum, productId: '—', cantidad: String(rawQty), message: 'Fila sin id_producto' });
      return;
    }
    if (!(qty > 0)) {
      errors.push({ status: 'error', rowNum, productId: code, cantidad: String(rawQty), message: 'Cantidad inválida (debe ser > 0)' });
      return;
    }
    const product = byId.get(code.toUpperCase()) ?? byBuyerItem.get(code.toUpperCase());
    if (product === undefined) {
      errors.push({ status: 'error', rowNum, productId: code, cantidad: String(qty), message: 'No existe en el catálogo de la compañía' });
      return;
    }

    const previous = ok.get(product.productId);
    ok.set(product.productId, {
      status: 'ok',
      productId: product.productId,
      productDescription: product.productDescription,
      cantidad: (previous?.cantidad ?? 0) + qty,
      netWeightKg: product.netWeightKg,
      message: previous !== undefined ? 'OK (cantidad acumulada)' : 'OK',
    });
  });

  return [...ok.values(), ...errors];
}
