import { isAxiosError } from 'axios';
import { useEffect, useState } from 'react';
import { api, isRequestCanceled } from '../lib/api';

export type PdfBlobState =
  | { status: 'loading' }
  | { status: 'ready'; url: string }
  | { status: 'error'; message: string };

const FALLBACK_MESSAGE = 'No fue posible cargar el PDF';

async function pdfErrorMessage(error: unknown): Promise<string> {
  if (isAxiosError(error) && error.response?.data instanceof Blob) {
    try {
      const body = JSON.parse(await error.response.data.text()) as { message?: string };
      if (body.message != null && body.message !== '') {
        return body.message;
      }
    } catch {
      return FALLBACK_MESSAGE;
    }
  }

  return FALLBACK_MESSAGE;
}

/** Descarga el PDF por el BFF como blob; así los errores se muestran en la UI y no dentro del iframe. */
export function usePdfBlob(src: string, params?: Record<string, string>): PdfBlobState {
  const [state, setState] = useState<PdfBlobState>({ status: 'loading' });
  const paramsKey = JSON.stringify(params ?? {});

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl: string | null = null;
    setState({ status: 'loading' });

    api
      .get<Blob>(src, { params: JSON.parse(paramsKey) as Record<string, string>, responseType: 'blob', signal: controller.signal })
      .then((response) => {
        objectUrl = URL.createObjectURL(response.data);
        setState({ status: 'ready', url: objectUrl });
      })
      .catch(async (error: unknown) => {
        if (isRequestCanceled(error)) {
          return;
        }
        setState({ status: 'error', message: await pdfErrorMessage(error) });
      });

    return () => {
      controller.abort();
      if (objectUrl !== null) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src, paramsKey]);

  return state;
}
