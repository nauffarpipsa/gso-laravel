import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router';
import { api, isRequestCanceled } from './lib/api';
import { appBasePath } from './lib/config';
import { AppLayout } from './layouts/AppLayout';
import { HomeScreen } from './screens/home/HomeScreen';
import { LoginScreen } from './screens/login/LoginScreen';
import { RoleFormScreen } from './screens/roles/RoleFormScreen';
import { RolesScreen } from './screens/roles/RolesScreen';
import { UsuarioFormScreen } from './screens/usuarios/UsuarioFormScreen';
import { UsuariosScreen } from './screens/usuarios/UsuariosScreen';
import { useAuthStore } from './stores/auth';
import type { CanonicalSession, TenantPayload } from './types/auth';

const DocumentosScreen = lazy(async () => {
  const mod = await import('./screens/documentos/DocumentosScreen');

  return { default: mod.DocumentosScreen };
});

const HomologacionIntercompanyScreen = lazy(async () => {
  const mod = await import('./screens/homologacion-intercompany/HomologacionIntercompanyScreen');

  return { default: mod.HomologacionIntercompanyScreen };
});

const ContribucionProductoScreen = lazy(async () => {
  const mod = await import('./screens/contribucion-producto/ContribucionProductoScreen');

  return { default: mod.ContribucionProductoScreen };
});

const ContribucionCategoriasScreen = lazy(async () => {
  const mod = await import('./screens/contribucion-categorias/ContribucionCategoriasScreen');

  return { default: mod.ContribucionCategoriasScreen };
});

const HomologacionAfiliadasScreen = lazy(async () => {
  const mod = await import('./screens/homologacion-afiliadas/HomologacionAfiliadasScreen');

  return { default: mod.HomologacionAfiliadasScreen };
});

const IntercompanyScreen = lazy(async () => {
  const mod = await import('./screens/intercompany/IntercompanyScreen');

  return { default: mod.IntercompanyScreen };
});

const NuevaSolicitudScreen = lazy(async () => {
  const mod = await import('./screens/intercompany/NuevaSolicitudScreen');

  return { default: mod.NuevaSolicitudScreen };
});

const DesdePedidoScreen = lazy(async () => {
  const mod = await import('./screens/intercompany/DesdePedidoScreen');

  return { default: mod.DesdePedidoScreen };
});

const SolicitudDetalleScreen = lazy(async () => {
  const mod = await import('./screens/intercompany/SolicitudDetalleScreen');

  return { default: mod.SolicitudDetalleScreen };
});

function ScreenFallback({ label }: { label: string }) {
  return (
    <div className="d-flex flex-column flex-center py-20">
      <span className="spinner-border text-primary" role="status" aria-hidden="true"></span>
      <span className="text-muted mt-3">Cargando {label}…</span>
    </div>
  );
}

function GuardedLayout() {
  const session = useAuthStore((s) => s.session);
  const location = useLocation();
  if (session === null) {
    return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />;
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
        if (ac.signal.aborted) {
          return;
        }
        setAuth(res.data.data.session, res.data.data.tenant);
      })
      .catch((error: unknown) => {
        if (isRequestCanceled(error) || ac.signal.aborted) {
          return;
        }
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setReady(true);
        }
      });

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
          <Route
            path="/documentos"
            element={
              <Suspense fallback={<ScreenFallback label="documentos" />}>
                <DocumentosScreen />
              </Suspense>
            }
          />
          <Route path="/roles" element={<RolesScreen />} />
          <Route path="/roles/nuevo" element={<RoleFormScreen />} />
          <Route path="/roles/:roleId" element={<RoleFormScreen />} />
          <Route path="/usuarios" element={<UsuariosScreen />} />
          <Route path="/usuarios/nuevo" element={<UsuarioFormScreen />} />
          <Route path="/usuarios/:userId" element={<UsuarioFormScreen />} />
          <Route
            path="/homologacion-intercompany"
            element={
              <Suspense fallback={<ScreenFallback label="homologación" />}>
                <HomologacionIntercompanyScreen />
              </Suspense>
            }
          />
          <Route
            path="/contribucion-producto"
            element={
              <Suspense fallback={<ScreenFallback label="contribución" />}>
                <ContribucionProductoScreen />
              </Suspense>
            }
          />
          <Route
            path="/contribucion-categorias"
            element={
              <Suspense fallback={<ScreenFallback label="categorías" />}>
                <ContribucionCategoriasScreen />
              </Suspense>
            }
          />
          <Route
            path="/homologacion-afiliadas"
            element={
              <Suspense fallback={<ScreenFallback label="afiliadas" />}>
                <HomologacionAfiliadasScreen />
              </Suspense>
            }
          />
          <Route
            path="/intercompany"
            element={
              <Suspense fallback={<ScreenFallback label="solicitudes" />}>
                <IntercompanyScreen />
              </Suspense>
            }
          />
          <Route
            path="/intercompany/nueva"
            element={
              <Suspense fallback={<ScreenFallback label="nueva solicitud" />}>
                <NuevaSolicitudScreen />
              </Suspense>
            }
          />
          <Route
            path="/intercompany/desde-pedido"
            element={
              <Suspense fallback={<ScreenFallback label="solicitud desde pedido" />}>
                <DesdePedidoScreen />
              </Suspense>
            }
          />
          <Route
            path="/intercompany/:id"
            element={
              <Suspense fallback={<ScreenFallback label="solicitud" />}>
                <SolicitudDetalleScreen />
              </Suspense>
            }
          />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
