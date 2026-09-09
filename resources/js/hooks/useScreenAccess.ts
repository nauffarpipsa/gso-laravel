import { canAccessScreen } from '../lib/screenAccess';
import { useAuthStore } from '../stores/auth';

export function useScreenAccess(screen: string): boolean {
  const session = useAuthStore((s) => s.session);
  if (session === null) {
    return false;
  }

  return canAccessScreen(session, screen);
}
