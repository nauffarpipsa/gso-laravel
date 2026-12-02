import { useAuthStore } from '../../stores/auth';

export function HomeScreen() {
  const session = useAuthStore((s) => s.session);
  const tenant = useAuthStore((s) => s.tenant);

  return (
    <>
      <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
        <div id="kt_app_toolbar_container" className="app-container container-fluid d-flex flex-stack">
          <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
            <h1 className="page-heading d-flex text-gray-900 fw-bold fs-3 flex-column justify-content-center my-0">
              Inicio
            </h1>
            <ul className="breadcrumb breadcrumb-separatorless fw-semibold fs-7 my-0 pt-1">
              <li className="breadcrumb-item text-muted">GSO</li>
              <li className="breadcrumb-item">
                <span className="bullet bg-gray-500 w-5px h-2px"></span>
              </li>
              <li className="breadcrumb-item text-muted">{tenant?.branding.title ?? tenant?.name}</li>
            </ul>
          </div>
        </div>
      </div>
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-fluid">
          <div className="card card-flush">
            <div className="card-body py-10">
              <h2 className="fw-bold text-gray-900 mb-3">Bienvenido</h2>
              <p className="text-gray-600 fs-6">
                Hola, <span data-no-translate>{session?.userName}</span>. Usa el menú para abrir los módulos.
              </p>
              <p className="text-muted fs-7 mb-0" data-no-translate>
                {session?.company} · {session?.country} · {session?.companyCode} · {session?.companyNumber}
                {session?.currency ? ` · ${session.currency}` : ''}
              </p>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
