import { useEffect } from 'react';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/auth';

export function useSessionHeartbeat(): void {
  const hasSession = useAuthStore((s) => s.session !== null);

  useEffect(() => {
    if (!hasSession) {
      return;
    }

    const id = window.setInterval(() => {
      void api.post('/session/ping').catch(() => {
        /* 401 lo maneja el interceptor */
      });
    }, 60_000);

    return () => window.clearInterval(id);
  }, [hasSession]);
}
