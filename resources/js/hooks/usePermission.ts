import { useAuthStore } from '../stores/auth';

export function usePermission(path: string): boolean {
  const active = useAuthStore((s) => s.session?.permissionPathActive ?? {});
  const key = path.trim().toLowerCase();

  return Boolean(active[key]);
}
