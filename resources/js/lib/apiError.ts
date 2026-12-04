import { isAxiosError } from 'axios';

/** Mensaje del BFF (`message` o `messageResult`). Un 503 sin texto es el servicio que no alcanzó a responder. */
export function apiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError(error)) {
    const data = error.response?.data as { message?: unknown; messageResult?: unknown } | undefined;
    if (typeof data?.message === 'string' && data.message !== '') {
      return data.message;
    }
    if (typeof data?.messageResult === 'string' && data.messageResult !== '') {
      return data.messageResult;
    }
    if (error.code === 'ECONNABORTED' || error.response?.status === 503) {
      return 'El servicio tardó demasiado en responder. Intenta de nuevo.';
    }
  }

  return fallback;
}

/** Fallos de contacto/timeout del BFF: el usuario puede reintentar la misma consulta. */
export function isRetryableApiError(message: string): boolean {
  return (
    message.includes('No fue posible contactar la API intercompany') ||
    message.includes('El servicio tardó demasiado en responder')
  );
}

/** Campo extra del cuerpo de error (ej. `allowReassignLots`, `isInconsistent`). */
export function apiErrorFlag(error: unknown, key: string): boolean {
  if (!isAxiosError(error)) {
    return false;
  }
  const data = error.response?.data as Record<string, unknown> | undefined;

  const value = data?.[key];

  return value === true || value === 1 || value === 'true';
}
