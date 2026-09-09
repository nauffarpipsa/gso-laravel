import type { AuthorizationDetail, DocumentoRow, DocumentoStatus } from './types';

export function isFlag(value: unknown): boolean {
  return value === true || value === 'true';
}

export function documentoStatus(details: AuthorizationDetail[] | undefined): DocumentoStatus {
  if (details == null || details.length === 0) {
    return 'pendiente';
  }

  let hayPendientes = false;
  let todasAutorizadas = true;
  let todasRechazadas = true;

  for (const auth of details) {
    if (isFlag(auth.autorized)) {
      todasRechazadas = false;
    } else if (isFlag(auth.refused)) {
      todasAutorizadas = false;
    } else {
      hayPendientes = true;
      todasAutorizadas = false;
      todasRechazadas = false;
    }
  }

  if (hayPendientes) {
    return 'pendiente';
  }
  if (todasAutorizadas) {
    return 'autorizado';
  }

  return todasRechazadas ? 'rechazado' : 'rechazado';
}

export function isPendingRow(row: DocumentoRow): boolean {
  return documentoStatus(row.authorization_detail) === 'pendiente';
}

export function todayIso(): string {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');

  return `${d.getFullYear()}-${mm}-${dd}`;
}

export function formatDateEs(value: string): string {
  if (value === '') {
    return '';
  }

  const d = new Date(value);
  if (Number.isNaN(d.getTime())) {
    return value;
  }

  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');

  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function formatMoney(value: number): string {
  return Number.isFinite(value) ? value.toFixed(2) : '0.00';
}

export function formatDecimal(value: number | undefined, digits: number): string {
  if (value == null || !Number.isFinite(Number(value))) {
    return '';
  }

  return Number(value).toFixed(digits);
}

export function authTypeOf(auth: AuthorizationDetail): number {
  return Number(auth.authorization_type);
}
