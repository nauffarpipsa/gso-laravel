import { create } from 'zustand';
import type { CanonicalSession, TenantPayload } from '../types/auth';

type AuthState = {
  session: CanonicalSession | null;
  tenant: TenantPayload | null;
  setAuth: (session: CanonicalSession, tenant: TenantPayload) => void;
  clear: () => void;
};

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  tenant: null,
  setAuth: (session, tenant) => set({ session, tenant }),
  clear: () => set({ session: null, tenant: null }),
}));
