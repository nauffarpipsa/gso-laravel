import { isAxiosError } from 'axios';

/** Mensaje `{message}` del BFF (SolicitudException, validación 422, etc.) o el fallback. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown } | undefined;
    if (typeof data?.message === 'string' && data.message !== '') {
      return data.message;
    }
  }

  return fallback;
}

/** Campo extra del cuerpo de error (ej. `allowReassignLots`, `isInconsistent`). */
export function apiErrorFlag(error: unknown, key: string): boolean {
  if (!isAxiosError(error)) {
    return false;
  }
  const data = error.response?.data as Record<string, unknown> | undefined;

  return data?.[key] === true;
}
