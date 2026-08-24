function meta(name: string): string {
  return document.querySelector(`meta[name="${name}"]`)?.getAttribute('content') ?? '';
}

/** Origin + subdirectory (WAMP public vs artisan serve). */
export function appBase(): string {
  return meta('app-base').replace(/\/$/, '');
}

/** Path for React Router basename. */
export function appBasePath(): string {
  const fromMeta = meta('app-base-path').replace(/\/$/, '');
  if (fromMeta !== '') {
    return fromMeta;
  }

  try {
    const path = new URL(appBase() || window.location.origin).pathname.replace(/\/$/, '');
    return path === '' ? '/' : path;
  } catch {
    return '/';
  }
}
