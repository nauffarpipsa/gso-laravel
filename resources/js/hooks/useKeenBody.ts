import { useLayoutEffect } from 'react';

const APP_ATTRS: Record<string, string> = {
  'data-kt-app-layout': 'light-sidebar',
  'data-kt-app-header-fixed': 'true',
  'data-kt-app-sidebar-enabled': 'true',
  'data-kt-app-sidebar-fixed': 'true',
  'data-kt-app-sidebar-hoverable': 'true',
  'data-kt-app-sidebar-push-header': 'true',
  'data-kt-app-sidebar-push-toolbar': 'true',
  'data-kt-app-sidebar-push-footer': 'true',
  'data-kt-app-toolbar-enabled': 'true',
};

export function useKeenBody(mode: 'login' | 'app'): void {
  useLayoutEffect(() => {
    const body = document.body;
    const keys = Object.keys(APP_ATTRS);

    if (mode === 'login') {
      body.id = 'kt_body';
      body.className = 'app-blank';
      keys.forEach((key) => body.removeAttribute(key));
      return;
    }

    body.id = 'kt_app_body';
    body.className = 'app-default';
    for (const [key, value] of Object.entries(APP_ATTRS)) {
      body.setAttribute(key, value);
    }
  }, [mode]);
}
