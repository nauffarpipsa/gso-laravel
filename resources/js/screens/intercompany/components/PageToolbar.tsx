import type { ReactNode } from 'react';

type PageToolbarProps = {
  title: ReactNode;
  crumb: string;
  actions?: ReactNode;
  /** false: panel deslizante (evita ids duplicados de Keen mientras anima). */
  shell?: boolean;
};

export function PageToolbar({ title, crumb, actions, shell = true }: PageToolbarProps) {
  return (
    <div id={shell ? 'kt_app_toolbar' : undefined} className="app-toolbar py-3 py-lg-6">
      <div
        id={shell ? 'kt_app_toolbar_container' : undefined}
        className="app-container container-fluid d-flex flex-stack flex-wrap gap-3"
      >
        <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
          <h1 className="page-heading d-flex align-items-center text-gray-900 fw-bold fs-3 my-0">{title}</h1>
          <ul className="breadcrumb breadcrumb-separatorless fw-semibold fs-7 my-0 pt-1">
            <li className="breadcrumb-item text-muted">Import/Export</li>
            <li className="breadcrumb-item">
              <span className="bullet bg-gray-500 w-5px h-2px"></span>
            </li>
            <li className="breadcrumb-item text-muted">{crumb}</li>
          </ul>
        </div>
        {actions != null ? <div className="d-flex align-items-center flex-wrap gap-2">{actions}</div> : null}
      </div>
    </div>
  );
}
