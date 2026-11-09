type KeenInstance = {
  destroy: () => void;
};

type KeenFactory = {
  createInstances: (selector?: string) => void;
  getInstance?: (el: Element) => KeenInstance | undefined | null;
  init?: () => void;
};

declare global {
  interface Window {
    KTMenu?: KeenFactory;
    KTDrawer?: KeenFactory;
    KTScroll?: KeenFactory;
    KTToggle?: KeenFactory;
    KTThemeMode?: {
      init: () => void;
      setMode: (mode: string) => void;
      getMode: () => string;
    };
    KTComponents?: { init: () => void };
    bootstrap?: {
      Modal: {
        getOrCreateInstance: (el: Element) => { show: () => void; hide: () => void };
      };
    };
  }
}

const LG_UP = '(min-width: 992px)';
const SIDEBAR_MINIMIZE_ATTR = 'data-kt-app-sidebar-minimize';

/**
 * KTDrawer pone width/transform inline. En desktop eso anula
 * --bs-app-sidebar-width al minimizar: el main se corre y el menú no se estrecha.
 */
export function releaseDesktopSidebarInlineStyles(): void {
  const el = document.getElementById('kt_app_sidebar');
  if (el == null || !window.matchMedia(LG_UP).matches) {
    return;
  }

  el.style.removeProperty('width');
  el.style.removeProperty('transform');
  el.style.removeProperty('left');
  el.style.removeProperty('top');
  el.style.removeProperty('right');
  el.style.removeProperty('bottom');
  el.style.removeProperty('z-index');
  el.classList.remove('drawer', 'drawer-start', 'drawer-on');
}

export function setSidebarMinimized(minimized: boolean): void {
  const body = document.body;
  const toggle = document.getElementById('kt_app_sidebar_toggle');
  if (minimized) {
    body.setAttribute(SIDEBAR_MINIMIZE_ATTR, 'on');
    toggle?.classList.add('active');
  } else {
    body.removeAttribute(SIDEBAR_MINIMIZE_ATTR);
    toggle?.classList.remove('active');
  }
  releaseDesktopSidebarInlineStyles();
}

export function toggleSidebarMinimize(): void {
  setSidebarMinimized(document.body.getAttribute(SIDEBAR_MINIMIZE_ATTR) !== 'on');
}

export type ThemeMode = 'light' | 'dark';

export function currentThemeMode(): ThemeMode {
  const stored = window.KTThemeMode?.getMode() ?? localStorage.getItem('data-bs-theme') ?? 'light';
  return stored === 'dark' ? 'dark' : 'light';
}

export function applyThemeMode(mode: ThemeMode): void {
  window.KTThemeMode?.setMode(mode);
  document.documentElement.setAttribute('data-bs-theme', mode);
  localStorage.setItem('data-bs-theme', mode);
}

/**
 * Re-init Keen widgets after React paints the shell.
 * scripts.bundle.js must load before the Vite SPA (see spa.blade.php).
 */
export function initKeenShell(): void {
  window.KTDrawer?.createInstances();
  window.KTMenu?.createInstances();
  window.KTScroll?.createInstances();
  window.KTToggle?.createInstances();
  window.KTThemeMode?.init();
  if (window.KTThemeMode?.getMode() === 'system') {
    window.KTThemeMode.setMode('light');
  }
  releaseDesktopSidebarInlineStyles();
}

export function destroyKeenNode(kind: 'menu' | 'drawer' | 'toggle', el: Element | null): void {
  if (el == null) {
    return;
  }

  const factory =
    kind === 'menu' ? window.KTMenu : kind === 'drawer' ? window.KTDrawer : window.KTToggle;
  factory?.getInstance?.(el)?.destroy();
}

export function showBootstrapModal(id: string): void {
  const el = document.getElementById(id);
  if (el == null || window.bootstrap?.Modal == null) {
    return;
  }

  window.bootstrap.Modal.getOrCreateInstance(el).show();
}

export function hideBootstrapModal(id: string): void {
  const el = document.getElementById(id);
  if (el == null || window.bootstrap?.Modal == null) {
    return;
  }

  window.bootstrap.Modal.getOrCreateInstance(el).hide();
}
