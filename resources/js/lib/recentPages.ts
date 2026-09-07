import type { MenuTarget } from './legacyHref';

const STORAGE_KEY = 'paginasRecientes';
const MAX_RECENT = 5;

export type RecentPage = {
  /** SPA: path `/foo`. Legacy: href absoluto o relativo bajo GSO. */
  url: string;
  titulo: string;
  fecha: string;
  kind: 'spa' | 'legacy';
};

type Listener = () => void;

const listeners = new Set<Listener>();

/** Snapshot estable: useSyncExternalStore exige misma referencia si no cambió el store. */
const EMPTY: RecentPage[] = [];
let cachedRaw: string | null | undefined;
let cachedSnapshot: RecentPage[] = EMPTY;

function notify(): void {
  listeners.forEach((listener) => listener());
}

function parseStored(raw: string | null): RecentPage[] {
  if (raw == null || raw === '') {
    return EMPTY;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return EMPTY;
    }

    const rows = parsed
      .filter((row): row is Record<string, unknown> => row != null && typeof row === 'object')
      .map((row) => {
        const url = String(row.url ?? '');
        const titulo = String(row.titulo ?? url);
        const fecha = String(row.fecha ?? '');
        const kindRaw = row.kind;
        const kind: 'spa' | 'legacy' =
          kindRaw === 'spa' || kindRaw === 'legacy'
            ? kindRaw
            : url.startsWith('/') && !url.includes('.php')
              ? 'spa'
              : 'legacy';

        return { url, titulo, fecha, kind };
      })
      .filter((row) => row.url !== '')
      .slice(0, MAX_RECENT);

    return rows.length === 0 ? EMPTY : rows;
  } catch {
    return EMPTY;
  }
}

function writeSnapshot(pages: RecentPage[]): void {
  const raw = pages.length === 0 ? null : JSON.stringify(pages);
  if (raw === null) {
    window.localStorage.removeItem(STORAGE_KEY);
  } else {
    window.localStorage.setItem(STORAGE_KEY, raw);
  }
  cachedRaw = raw;
  cachedSnapshot = pages.length === 0 ? EMPTY : pages;
  notify();
}

/**
 * getSnapshot para useSyncExternalStore: misma referencia si el JSON no cambió.
 */
export function readRecentPages(): RecentPage[] {
  if (typeof window === 'undefined') {
    return EMPTY;
  }

  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw === cachedRaw) {
    return cachedSnapshot;
  }

  cachedRaw = raw;
  cachedSnapshot = parseStored(raw);

  return cachedSnapshot;
}

export function subscribeRecentPages(listener: Listener): () => void {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

export function pushRecentPage(input: { url: string; titulo: string; kind: 'spa' | 'legacy' }): void {
  const url = input.url.trim();
  const titulo = input.titulo.trim() || url;
  if (url === '' || url === '/login') {
    return;
  }

  const current = readRecentPages();
  // Ya es el primero: no reescribir (evita notify → re-render → useEffect en bucle).
  if (current[0]?.url === url && current[0]?.kind === input.kind) {
    return;
  }

  const next: RecentPage[] = [
    { url, titulo, kind: input.kind, fecha: new Date().toISOString() },
    ...current.filter((page) => page.url !== url),
  ].slice(0, MAX_RECENT);

  writeSnapshot(next);
}

export function recordMenuTarget(titulo: string, target: MenuTarget): void {
  if (target.kind === 'spa') {
    pushRecentPage({ url: target.to, titulo, kind: 'spa' });
    return;
  }

  if (target.kind === 'legacy' || target.kind === 'external') {
    pushRecentPage({ url: target.href, titulo, kind: 'legacy' });
  }
}

/** Paridad Logout.php del GSO legado. */
export function clearRecentPages(): void {
  if (typeof window === 'undefined') {
    return;
  }

  if (cachedSnapshot === EMPTY && (cachedRaw == null || cachedRaw === '')) {
    window.localStorage.removeItem(STORAGE_KEY);
    return;
  }

  writeSnapshot([]);
}
