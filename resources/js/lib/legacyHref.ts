import type { MenuNode } from '../types/auth';
import { normalizeMenuLabel } from './menuIcons';

const SPA_LABEL_TO: Record<string, string> = {
  documentos: '/documentos',
};

const LABEL_HREF: Record<string, string> = {
  cotizaciones: 'apps/Cotizaciones/Cotizaciones.php',
  clientes: 'authentication/general/maintenance.html',
  'pedidos de venta': 'authentication/general/maintenance.html',
  'pedido de venta contra entrega': 'authentication/general/maintenance.html',
  'aplicar pago': 'authentication/general/maintenance.html',
  depositos: 'authentication/general/maintenance.html',
  'gestion de anulacion': 'authentication/general/maintenance.html',
  'configuracion de rutas': 'authentication/general/maintenance.html',
  etiquetas: 'apps/Impresiones/Etiquetas/Etiquetas.php',
  reimpresion: 'apps/Impresiones/Reimpresion/Documentos.php',
  'consumir odata': 'apps/OData/ODatas.php',
  'maestro prestamos': 'apps/Prestamos/Maestro_Prestamos/Prestamos.php',
  'configuracion general': 'apps/Prestamos/Configuracion_General/index.php',
  'prestamos atrasados': 'apps/Prestamos/Reportes/PrestamosAtrasados.php',
  'prestamo cuota del mes': 'apps/Prestamos/Reportes/CuotaDelMes.php',
  'saldos lineas de creditos': 'apps/Prestamos/Reportes/SaldosLineasCreditos.php',
  'reporte por condicion de prestamo': 'apps/Prestamos/Reportes/CapitalInteresPrestamo.php',
  'facturas pendientes de pago': 'apps/Prestamos/Reportes/FacturasPendientesPago.php',
  'facturas interes no provisionado': 'apps/Prestamos/Reportes/FacturasInteresNoProvisionado.php',
  'saldo capital': 'apps/Prestamos/Reportes/Saldos.php',
  'detalle de pagos': 'apps/Prestamos/Reportes/DetallePagos.php',
  'solicitud intercompany': 'apps/import_export/solicitud/index.php',
  'contribucion por categorias': 'apps/import_export/contribution_category/index.php',
  'contribucion por producto': 'apps/import_export/contribution_product/index.php',
  'estados de cuenta': 'apps/Creditos/Reportes/report-selector.php?accessName=Estados de Cuenta',
  'configuraciones generales': 'apps/configuraciones/configuracion_general/configuracion_general.php',
  'sesiones activas': 'admin/sesiones-activas.php',
  anuncios: 'admin/anuncios.php',
  combinaciones: 'apps/Operaciones/Combinaciones/index.php',
  'movimientos de inventario': 'apps/Operaciones/movimientos_inventario/index.php',
};

export type MenuTarget =
  | { kind: 'spa'; to: string }
  | { kind: 'legacy'; href: string }
  | { kind: 'external'; href: string }
  | { kind: 'none' };

function joinLegacy(base: string, rel: string): string {
  const prefix = base.replace(/\/+$/, '');
  const path = rel.replace(/^\/+/, '');
  if (prefix === '') {
    return `/${path}`;
  }

  return `${prefix}/${path}`;
}

function isPhpOrHtml(value: string): boolean {
  return /\.(php|html)([?#].*)?$/i.test(value);
}

function isLegacyAppPath(value: string): boolean {
  const v = value.replace(/^\/+/, '');

  return (
    isPhpOrHtml(v) ||
    v.startsWith('apps/') ||
    v.startsWith('admin/') ||
    v.startsWith('authentication/')
  );
}

function isSpaPath(value: string): boolean {
  if (!value.startsWith('/')) {
    return false;
  }

  return !isLegacyAppPath(value);
}

function asSpaTo(value: string): string {
  return value.startsWith('/') ? value : `/${value}`;
}

export function resolveMenuTarget(node: MenuNode, legacyBase: string): MenuTarget {
  const spaMapped = SPA_LABEL_TO[normalizeMenuLabel(node.label)];
  const router = (node.routerLink ?? node.route ?? '').trim();
  if (router === '/') {
    return { kind: 'spa', to: '/' };
  }

  if (router !== '') {
    const spaCandidate = asSpaTo(router);
    if (isSpaPath(spaCandidate)) {
      return { kind: 'spa', to: spaCandidate };
    }
    if (isLegacyAppPath(router)) {
      return spaMapped ? { kind: 'spa', to: spaMapped } : { kind: 'legacy', href: joinLegacy(legacyBase, router) };
    }
  }

  const path = (node.path ?? '').trim();
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return { kind: 'external', href: path };
  }

  if (spaMapped) {
    return { kind: 'spa', to: spaMapped };
  }

  const legacy = (node.legacyPath ?? node.href ?? path).trim();
  if (legacy !== '' && legacy !== '#') {
    if (legacy.startsWith('http://') || legacy.startsWith('https://')) {
      return { kind: 'external', href: legacy };
    }

    return { kind: 'legacy', href: joinLegacy(legacyBase, legacy) };
  }

  const mapped = LABEL_HREF[normalizeMenuLabel(node.label)];
  if (mapped) {
    return { kind: 'legacy', href: joinLegacy(legacyBase, mapped) };
  }

  return { kind: 'none' };
}
