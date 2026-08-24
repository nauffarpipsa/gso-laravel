# React 19 — Examples (GSO SPA)

Illustrative TypeScript. Adjust paths to the final tree under `resources/js/`.

## 1. Axios instance (Sanctum same-origin)

```ts
// lib/api.ts
import axios from 'axios';

export const api = axios.create({
  baseURL: '/',
  withCredentials: true,
  headers: {
    Accept: 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
});

api.interceptors.response.use(
  (r) => r,
  (error) => {
    if (error.response?.status === 401) {
      window.location.href = '/login';
    }
    return Promise.reject(error);
  },
);
```

## 2. Permission hook

```ts
// hooks/usePermission.ts
import { useAuthStore } from '../stores/auth';

export function usePermission(path: string): boolean {
  const active = useAuthStore((s) => s.permissionPathActive);
  const key = path.trim().toLowerCase();
  return Boolean(active[key]);
}
```

```tsx
function UserToolbar() {
  const canAdd = usePermission('btn_add_user');
  return canAdd ? <button type="button">Agregar</button> : null;
}
```

## 3. Syncfusion license bootstrap

```ts
// lib/syncfusion.ts
import { registerLicense, setCulture, L10n } from '@syncfusion/ej2-base';

export function initSyncfusion(): void {
  const key = import.meta.env.VITE_SYNCFUSION_LICENSE;
  if (key) {
    registerLicense(key);
  }
  setCulture('es-ES');
  L10n.load({
    'es-ES': {
      grid: {
        EmptyRecord: 'No hay registros para mostrar',
      },
    },
  });
}
```

## 4. Grid talking to BFF only

```tsx
// screens/users/UsersScreen.tsx
import { ColumnDirective, ColumnsDirective, GridComponent } from '@syncfusion/ej2-react-grids';
import { useEffect, useState } from 'react';
import { api } from '../../lib/api';
import type { UserRow } from '../../types/api';

export function UsersScreen() {
  const [rows, setRows] = useState<UserRow[]>([]);

  useEffect(() => {
    const ac = new AbortController();
    api
      .get<{ data: UserRow[] }>('/api/users', { signal: ac.signal })
      .then((res) => setRows(res.data.data))
      .catch(() => {/* toast from BFF message */});
    return () => ac.abort();
  }, []);

  return (
    <GridComponent dataSource={rows} allowPaging>
      <ColumnsDirective>
        <ColumnDirective field="userName" headerText="Usuario" width="160" />
        <ColumnDirective field="email" headerText="Email" width="200" />
      </ColumnsDirective>
    </GridComponent>
  );
}
```

## 5. Mixed menu link (SPA vs legacy, markup Keen)

```tsx
import { NavLink } from 'react-router';
import { resolveMenuTarget } from '../lib/legacyHref';
import type { MenuNode } from '../types/auth';

function MenuLink({ item, legacyBase }: { item: MenuNode; legacyBase: string }) {
  const target = resolveMenuTarget(item, legacyBase);
  if (target.kind === 'spa') {
    return (
      <NavLink to={target.to} className={({ isActive }) => (isActive ? 'menu-link active' : 'menu-link')}>
        <span className="menu-title">{item.label}</span>
      </NavLink>
    );
  }
  if (target.kind === 'legacy' || target.kind === 'external') {
    return (
      <a className="menu-link" href={target.href}>
        <span className="menu-title">{item.label}</span>
      </a>
    );
  }
  return <span className="menu-link">{item.label}</span>;
}
```

After painting `#kt_app_sidebar_menu`, init Keen (not on every inner page navigation):

```ts
useLayoutEffect(() => {
  window.KTMenu?.createInstances();
  window.KTDrawer?.createInstances();
}, [session?.menu]);
```

## 6. Heartbeat cleanup

```ts
useEffect(() => {
  const id = window.setInterval(() => {
    void api.post('/api/session/ping');
  }, 60_000);
  return () => window.clearInterval(id);
}, []);
```

## 7. What NOT to do

```ts
// BAD: call SAP/Nest from the browser
await fetch('http://192.168.10.81:8021/api/RequestHeader');

// BAD: untyped any dump
const data: any = await api.get('/api/users');

// BAD: license in source
registerLicense('Ngo9BigBOggj...');
```
