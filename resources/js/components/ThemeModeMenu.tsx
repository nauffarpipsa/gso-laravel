import { KeenIcon } from './KeenIcon';

/**
 * Menú Keen light / dark / system (data-kt-element="theme-mode-menu").
 * KTThemeMode.init() lo enlaza tras el mount (initKeenShell).
 */
export function ThemeModeMenu() {
  return (
    <div className="app-navbar-item ms-1 ms-lg-3">
      <a
        href="#"
        className="btn btn-icon btn-custom btn-icon-muted btn-active-light btn-active-color-primary w-35px h-35px w-md-40px h-md-40px"
        data-kt-menu-trigger="{default:'click', lg: 'hover'}"
        data-kt-menu-attach="parent"
        data-kt-menu-placement="bottom-end"
        onClick={(event) => event.preventDefault()}
        aria-label="Tema"
      >
        <KeenIcon className="ki-duotone ki-night-day theme-light-show fs-1" paths={10} />
        <KeenIcon className="ki-duotone ki-moon theme-dark-show fs-1" paths={2} />
      </a>
      <div
        className="menu menu-sub menu-sub-dropdown menu-column menu-rounded menu-title-gray-700 menu-icon-gray-500 menu-active-bg menu-state-color fw-semibold py-4 fs-base w-150px"
        data-kt-menu="true"
        data-kt-element="theme-mode-menu"
      >
        <div className="menu-item px-3 my-0">
          <a href="#" className="menu-link px-3 py-2" data-kt-element="mode" data-kt-value="light">
            <span className="menu-icon" data-kt-element="icon">
              <KeenIcon className="ki-duotone ki-night-day fs-2" paths={10} />
            </span>
            <span className="menu-title">Claro</span>
          </a>
        </div>
        <div className="menu-item px-3 my-0">
          <a href="#" className="menu-link px-3 py-2" data-kt-element="mode" data-kt-value="dark">
            <span className="menu-icon" data-kt-element="icon">
              <KeenIcon className="ki-duotone ki-moon fs-2" paths={2} />
            </span>
            <span className="menu-title">Oscuro</span>
          </a>
        </div>
        <div className="menu-item px-3 my-0">
          <a href="#" className="menu-link px-3 py-2" data-kt-element="mode" data-kt-value="system">
            <span className="menu-icon" data-kt-element="icon">
              <KeenIcon className="ki-duotone ki-screen fs-2" paths={4} />
            </span>
            <span className="menu-title">Sistema</span>
          </a>
        </div>
      </div>
    </div>
  );
}
