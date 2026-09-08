import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router';
import { api } from './lib/api';
import { appBasePath } from './lib/config';
import { AppLayout } from './layouts/AppLayout';
import { HomeScreen } from './screens/home/HomeScreen';
import { LoginScreen } from './screens/login/LoginScreen';
import { RoleFormScreen } from './screens/roles/RoleFormScreen';
import { RolesScreen } from './screens/roles/RolesScreen';
import { useAuthStore } from './stores/auth';
import type { CanonicalSession, TenantPayload } from './types/auth';

function GuardedLayout() {
  const session = useAuthStore((s) => s.session);
  if (session === null) {
    return <Navigate to="/login" replace />;
  }

  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}

export function App() {
  const setAuth = useAuthStore((s) => s.setAuth);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ac = new AbortController();
    api
      .get<{ data: { session: CanonicalSession; tenant: TenantPayload } }>('/auth/me', { signal: ac.signal })
      .then((res) => {
        setAuth(res.data.data.session, res.data.data.tenant);
      })
      .catch(() => {
        /* sin sesión */
      })
      .finally(() => setReady(true));

    return () => ac.abort();
  }, [setAuth]);

  useEffect(() => {
    const interceptor = api.interceptors.response.use(
      (r) => r,
      (error) => {
        const status = error.response?.status;
        const expired = error.response?.data?.expired === true;
        if (status === 401 && expired && !window.location.pathname.endsWith('/login')) {
          const expiredQs = error.response?.data?.message?.includes('inactividad') ? '?expirado=1' : '';
          window.location.assign(`${appBasePath() === '/' ? '' : appBasePath()}/login${expiredQs}`);
        }
        return Promise.reject(error);
      },
    );

    return () => api.interceptors.response.eject(interceptor);
  }, []);

  if (!ready) {
    return (
      <div className="d-flex flex-column flex-center min-vh-100">
        <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
        <span className="text-muted mt-3">Cargando GSO…</span>
      </div>
    );
  }

  return (
    <BrowserRouter basename={appBasePath()}>
      <Routes>
        <Route path="/login" element={<LoginScreen />} />
        <Route element={<GuardedLayout />}>
          <Route path="/" element={<HomeScreen />} />
          <Route path="/roles" element={<RolesScreen />} />
          <Route path="/roles/nuevo" element={<RoleFormScreen />} />
          <Route path="/roles/:roleId" element={<RoleFormScreen />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
