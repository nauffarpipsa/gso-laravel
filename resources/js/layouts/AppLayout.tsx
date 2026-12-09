import { useEffect, useLayoutEffect, useState, type ReactNode } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { KeenIcon } from '../components/KeenIcon';
import { KeenMenu } from '../components/KeenMenu';
import { SessionIdleWarning } from '../components/SessionIdleWarning';
import { UserNavbar } from '../components/UserNavbar';
import { UserPreferencesModal } from '../components/UserPreferencesModal';
import { useKeenBody } from '../hooks/useKeenBody';
import { useSessionHeartbeat } from '../hooks/useSessionHeartbeat';
import { publicAsset } from '../lib/assets';
import { companyLogoFolder } from '../lib/companyBranding';
import { appBasePath } from '../lib/config';
import { destroyKeenNode, initKeenShell, releaseDesktopSidebarInlineStyles, toggleSidebarMinimize } from '../lib/keen';
import { countryFlagFile } from '../lib/menuIcons';
import { applyStoredPageLanguage } from '../lib/pageTranslation';
import { clearCompanyCurrencies } from '../lib/companyCurrencies';
import { clearRecentPages } from '../lib/recentPages';
import { api } from '../lib/api';
import { useAuthStore } from '../stores/auth';

export function AppLayout({ children }: { children?: ReactNode }) {
  const session = useAuthStore((s) => s.session);
  const tenant = useAuthStore((s) => s.tenant);
  const clear = useAuthStore((s) => s.clear);
  useKeenBody('app');
  const idle = useSessionHeartbeat();
  const location = useLocation();
  const [showPreferences, setShowPreferences] = useState(false);

  useLayoutEffect(() => {
    initKeenShell();
    const menuEl = document.getElementById('kt_app_sidebar_menu');
    const drawerEl = document.getElementById('kt_app_sidebar');

    const onResize = (): void => releaseDesktopSidebarInlineStyles();
    window.addEventListener('resize', onResize);

    return () => {
      window.removeEventListener('resize', onResize);
      destroyKeenNode('menu', menuEl);
      destroyKeenNode('drawer', drawerEl);
    };
  }, [session?.menu]);

  useEffect(() => {
    const id = window.setTimeout(() => {
      void applyStoredPageLanguage();
    }, 50);

    return () => window.clearTimeout(id);
  }, [location.pathname, session?.menu]);

  async function logout() {
    try {
      await api.post('/auth/logout');
    } finally {
      clear();
      clearCompanyCurrencies();
      clearRecentPages();
      const base = appBasePath() === '/' ? '' : appBasePath();
      window.location.assign(`${base}/login`);
    }
  }

  const flag = publicAsset(
    `media/logos/companies/${companyLogoFolder(tenant?.id ?? session?.company)}/${countryFlagFile(session?.country ?? '', session?.company ?? '')}`,
  );
  const menuLogo = publicAsset(tenant?.branding.menu_logo_asset ?? 'media/logos/companies/pipsa/menu.svg');
  const year = new Date().getFullYear();

  return (
    <div className="d-flex flex-column flex-root app-root" id="kt_app_root">
      {showPreferences ? <UserPreferencesModal onClose={() => setShowPreferences(false)} /> : null}
      {idle.showWarning ? (
        <SessionIdleWarning
          secondsLeft={idle.secondsLeft}
          onExtend={() => void idle.extendSession()}
          onLogout={() => void logout()}
        />
      ) : null}
      <div className="app-page flex-column flex-column-fluid" id="kt_app_page">
        <div id="kt_app_header" className="app-header">
          <div
            className="app-container container-fluid d-flex align-items-stretch justify-content-between"
            id="kt_app_header_container"
          >
            <div className="d-flex align-items-center d-lg-none ms-n3 me-2" title="Show sidebar menu">
              <div className="btn btn-icon btn-active-color-primary w-35px h-35px" id="kt_app_sidebar_mobile_toggle">
                <KeenIcon className="ki-duotone ki-abstract-14 fs-1" paths={2} />
              </div>
            </div>
            {/* Solo móvil (legado MobileLogo): logo compañía. Desktop usa bandera en sidebar. */}
            <div className="d-flex align-items-center flex-grow-1 flex-lg-grow-0">
              <Link to="/" className="d-lg-none">
                <img alt="Logo" src={menuLogo} className="theme-light-show h-30px" />
                <img alt="Logo" src={menuLogo} className="theme-dark-show h-30px" />
              </Link>
            </div>
            <div className="d-flex align-items-stretch justify-content-between flex-lg-grow-1" id="kt_app_header_wrapper">
              <div className="app-header-menu app-header-mobile-drawer align-items-stretch"></div>
              <UserNavbar onLogout={() => void logout()} onPreferences={() => setShowPreferences(true)} />
            </div>
          </div>
        </div>
        <div className="app-wrapper flex-column flex-row-fluid" id="kt_app_wrapper">
          <div
            id="kt_app_sidebar"
            className="app-sidebar flex-column"
            data-kt-drawer="true"
            data-kt-drawer-name="app-sidebar"
            data-kt-drawer-activate="{default: true, lg: false}"
            data-kt-drawer-overlay="true"
            data-kt-drawer-width="265px"
            data-kt-drawer-direction="start"
            data-kt-drawer-toggle="#kt_app_sidebar_mobile_toggle"
          >
            {/* Solo desktop (legado Logo.html): bandera país + minimize */}
            <div className="app-sidebar-logo px-6" id="kt_app_sidebar_logo">
              <Link to="/">
                <img alt="País" src={flag} className="h-30px app-sidebar-logo-default" />
              </Link>
              <button
                type="button"
                id="kt_app_sidebar_toggle"
                className="app-sidebar-toggle btn btn-icon btn-sm h-30px w-30px rotate"
                onClick={() => toggleSidebarMinimize()}
                aria-label="Ocultar menú"
              >
                <KeenIcon className="ki-duotone ki-double-left fs-2 rotate-180" paths={2} />
              </button>
            </div>
            <div className="app-sidebar-menu overflow-hidden flex-column-fluid">
              <div id="kt_app_sidebar_menu_wrapper" className="app-sidebar-wrapper">
                <div
                  id="kt_app_sidebar_menu_scroll"
                  className="hover-scroll-y my-5 mx-3"
                  data-kt-scroll="true"
                  data-kt-scroll-activate="true"
                  data-kt-scroll-height="auto"
                  data-kt-scroll-dependencies="#kt_app_sidebar_logo, #kt_app_sidebar_footer"
                  data-kt-scroll-wrappers="#kt_app_sidebar_menu"
                  data-kt-scroll-offset="5px"
                  data-kt-scroll-save-state="true"
                >
                  <div
                    className="menu menu-column menu-rounded menu-sub-indention fw-semibold"
                    id="kt_app_sidebar_menu"
                    data-kt-menu="true"
                    data-kt-menu-expand="false"
                  >
                    <KeenMenu items={session?.menu ?? []} />
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="app-main flex-column flex-row-fluid" id="kt_app_main">
            <div className="d-flex flex-column flex-column-fluid flex-grow-1">
              {children ?? <Outlet />}
            </div>
            <div id="kt_app_footer" className="app-footer">
              <div className="app-container container-fluid d-flex flex-column flex-md-row flex-center flex-md-stack py-3">
                <div className="text-gray-900 order-2 order-md-1">
                  <span className="text-muted fw-semibold me-1">{year}&copy;</span>
                  <span className="text-gray-800">{tenant?.branding.title ?? tenant?.name ?? 'GSO'}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
