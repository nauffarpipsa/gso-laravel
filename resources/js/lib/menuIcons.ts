export type MenuIconSpec = {
  className: string;
  paths: number;
};

const DEFAULT_ICON: MenuIconSpec = {
  className: 'ki-duotone ki-element-11 fs-2',
  paths: 4,
};

const ROOT_ICONS: Record<string, MenuIconSpec> = {
  inicio: { className: 'ki-duotone ki-home fs-2', paths: 2 },
  dashboard: { className: 'ki-duotone ki-element-11 fs-2', paths: 4 },
  ventas: { className: 'ki-duotone ki-basket fs-2', paths: 3 },
  aprobador: { className: 'ki-duotone ki-document fs-2', paths: 2 },
  impresiones: { className: 'ki-duotone ki-printer fs-2', paths: 2 },
  'consumo de odatas': { className: 'ki-duotone ki-abstract-26 fs-2', paths: 2 },
  prestamos: { className: 'ki-duotone ki-bank', paths: 2 },
  'import/export': { className: 'ki-duotone ki-ship', paths: 2 },
  creditos: { className: 'ki-duotone ki-wallet fs-2', paths: 2 },
  opciones: { className: 'ki-duotone ki-setting-2 fs-3', paths: 2 },
  'operaciones de inventario': { className: 'ki-duotone ki-document fs-2', paths: 2 },
};

export function normalizeMenuLabel(label: string): string {
  return label.trim().toLowerCase();
}

export function rootMenuIcon(label: string): MenuIconSpec {
  return ROOT_ICONS[normalizeMenuLabel(label)] ?? DEFAULT_ICON;
}

export function countryFlagFile(country: string, company = ''): string {
  const code = country.trim().toUpperCase();
  const isNauffar = company.trim().toUpperCase() === 'DW' || company.trim().toLowerCase().includes('nauffar');

  switch (code) {
    case 'NI':
      if (isNauffar && company.trim().toUpperCase() !== 'DW') {
        return 'honduras.png';
      }
      return 'Nicaragua.png';
    case 'SV':
      return 'ElSalvador.png';
    case 'GT':
      return 'Guatemala.png';
    default:
      return 'honduras.png';
  }
}
