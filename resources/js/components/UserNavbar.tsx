import { KeenIcon } from './KeenIcon';
import { publicAsset } from '../lib/assets';
import { useAuthStore } from '../stores/auth';

type UserNavbarProps = {
  onLogout: () => void;
  onPreferences: () => void;
};

export function UserNavbar({ onLogout, onPreferences }: UserNavbarProps) {
  const session = useAuthStore((s) => s.session);
  const avatar = publicAsset('media/avatars/NFPerson.jpeg');

  return (
    <div className="app-navbar flex-shrink-0">
      <div className="app-navbar-item ms-2 ms-1 ms-lg-3" id="kt_header_user_menu_toggle">
        <div
          className="cursor-pointer symbol symbol-35px symbol-md-40px"
          data-kt-menu-trigger="{default: 'click', lg: 'hover'}"
          data-kt-menu-attach="parent"
          data-kt-menu-placement="bottom-end"
        >
          <img src={avatar} alt="user" />
        </div>
        <div
          className="menu menu-sub menu-sub-dropdown menu-column menu-rounded menu-gray-800 menu-state-bg menu-state-color fw-semibold py-4 fs-6 w-275px"
          data-kt-menu="true"
        >
          <div className="menu-item px-3">
            <div className="menu-content d-flex align-items-center px-3">
              <div className="symbol symbol-50px me-5">
                <img alt="Usuario" src={avatar} />
              </div>
              <div className="d-flex flex-column" data-no-translate>
                <div className="fw-bold d-flex align-items-center fs-5">{session?.userName}</div>
                <span className="fw-semibold text-muted fs-7">{String(session?.employeeCode ?? '')}</span>
                <span className="fw-semibold text-muted fs-7">{session?.company}</span>
                <span className="fw-semibold text-muted fs-7">{session?.companyCode}</span>
              </div>
            </div>
          </div>
          <div className="separator my-2"></div>
          <div className="menu-item px-5">
            <a
              href="#"
              className="menu-link px-5"
              onClick={(event) => {
                event.preventDefault();
                onPreferences();
              }}
            >
              <KeenIcon className="ki-duotone ki-setting-2 fs-2 me-2" paths={2} />
              Mis Preferencias
            </a>
          </div>
          <div className="separator my-2"></div>
          <div className="menu-item px-5">
            <a
              href="#"
              className="menu-link px-5"
              onClick={(event) => {
                event.preventDefault();
                onLogout();
              }}
            >
              Cerrar Sesión
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
