import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/auth';

const ACTIVITY_EVENTS = ['pointerdown', 'keydown', 'scroll'] as const;
const PING_MS = 5_000;
const WARNING_SECONDS = 20;

type PingPayload = {
  data: {
    valid: boolean;
    time_remaining: number;
  };
};

export type SessionHeartbeat = {
  secondsLeft: number;
  showWarning: boolean;
  extendSession: () => Promise<void>;
};

export function useSessionHeartbeat(): SessionHeartbeat {
  const hasSession = useAuthStore((s) => s.session !== null);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [showWarning, setShowWarning] = useState(false);
  const extendRef = useRef<() => Promise<void>>(async () => {});

  useEffect(() => {
    if (!hasSession) {
      setShowWarning(false);
      setSecondsLeft(0);
      return;
    }

    let dirty = false;
    let remaining = Number.POSITIVE_INFINITY;
    let pinging = false;

    const applyRemaining = (value: number): void => {
      remaining = Math.max(0, value);
      setSecondsLeft(remaining);
      setShowWarning(remaining > 0 && remaining <= WARNING_SECONDS);
    };

    const ping = async (touch: boolean): Promise<void> => {
      if (pinging) {
        return;
      }
      pinging = true;
      try {
        const res = await api.post<PingPayload>('/session/ping', { touch });
        applyRemaining(res.data.data.time_remaining);
      } catch {
        /* 401 lo maneja el interceptor */
      } finally {
        pinging = false;
      }
    };

    const tickPing = (): void => {
      const touch = dirty;
      dirty = false;
      void ping(touch);
    };

    const markActivity = (): void => {
      dirty = true;
    };

    ACTIVITY_EVENTS.forEach((event) => {
      document.addEventListener(event, markActivity, { capture: true, passive: true });
    });

    const onVisible = (): void => {
      if (document.visibilityState === 'visible') {
        tickPing();
      }
    };
    document.addEventListener('visibilitychange', onVisible);

    extendRef.current = async () => {
      dirty = false;
      await ping(true);
    };

    tickPing();
    const pingId = window.setInterval(tickPing, PING_MS);
    const tickId = window.setInterval(() => {
      if (!Number.isFinite(remaining) || remaining <= 0) {
        return;
      }
      applyRemaining(remaining - 1);
    }, 1_000);

    return () => {
      window.clearInterval(pingId);
      window.clearInterval(tickId);
      document.removeEventListener('visibilitychange', onVisible);
      ACTIVITY_EVENTS.forEach((event) => {
        document.removeEventListener(event, markActivity, true);
      });
    };
  }, [hasSession]);

  const extendSession = useCallback(async () => {
    await extendRef.current();
  }, []);

  return { secondsLeft, showWarning, extendSession };
}
