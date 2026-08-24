type KeenInstance = {
  destroy: () => void;
};

type KeenFactory = {
  createInstances: (selector?: string) => void;
  getInstance?: (el: Element) => KeenInstance | undefined | null;
};

declare global {
  interface Window {
    KTMenu?: KeenFactory;
    KTDrawer?: KeenFactory;
    KTScroll?: KeenFactory;
    KTToggle?: KeenFactory;
    KTComponents?: { init: () => void };
    bootstrap?: {
      Modal: {
        getOrCreateInstance: (el: Element) => { show: () => void; hide: () => void };
      };
    };
  }
}

export function initKeenShell(): void {
  window.KTDrawer?.createInstances();
  window.KTMenu?.createInstances();
  window.KTScroll?.createInstances();
  window.KTToggle?.createInstances();
}

export function destroyKeenNode(kind: 'menu' | 'drawer', el: Element | null): void {
  if (el == null) {
    return;
  }

  const factory = kind === 'menu' ? window.KTMenu : window.KTDrawer;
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
