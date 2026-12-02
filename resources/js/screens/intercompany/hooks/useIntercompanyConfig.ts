import { useEffect, useState } from 'react';
import { apiErrorMessage } from '../../../lib/apiError';
import { intercompanyApi } from '../lib/intercompanyApi';
import type { IntercompanyConfig } from '../lib/types';

let cached: Promise<IntercompanyConfig> | null = null;

/** Config del módulo (`.env` del BFF); se pide una vez por carga del SPA. */
export function useIntercompanyConfig(): { config: IntercompanyConfig | null; error: string | null; retry: () => void } {
  const [config, setConfig] = useState<IntercompanyConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let active = true;
    cached ??= intercompanyApi.config();
    cached
      .then((value) => {
        if (active) {
          setConfig(value);
        }
      })
      .catch((err: unknown) => {
        cached = null;
        if (active) {
          setError(apiErrorMessage(err, 'No fue posible cargar la configuración del módulo'));
        }
      });

    return () => {
      active = false;
    };
  }, [retryKey]);

  return {
    config,
    error,
    retry: () => {
      cached = null;
      setError(null);
      setRetryKey((n) => n + 1);
    },
  };
}
