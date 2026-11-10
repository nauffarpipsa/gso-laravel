import type { ReactNode } from 'react';

type PageToolbarProps = {
  title: ReactNode;
  crumb: string;
  actions?: ReactNode;
};

export function PageToolbar({ title, crumb, actions }: PageToolbarProps) {
  return (
    <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
      <div id="kt_app_toolbar_container" className="app-container container-fluid d-flex flex-stack flex-wrap gap-3">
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
