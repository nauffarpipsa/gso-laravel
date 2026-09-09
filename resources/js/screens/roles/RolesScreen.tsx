import {
  ColumnDirective,
  ColumnsDirective,
  Filter,
  GridComponent,
  Inject,
  Page,
  Search,
  Sort,
} from '@syncfusion/ej2-react-grids';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { fetchRoles } from './lib/rolesApi';
import type { RoleRow } from './types';

function CompanyCell(props: RoleRow) {
  const company = props.companyGroup || '';
  if (!company) {
    return <span className="text-muted">—</span>;
  }
  return <span className="badge badge-light-info px-3 py-2">{company}</span>;
}

function StatusCell(props: RoleRow) {
  if (props.active) {
    return <span className="badge badge-light-success px-4 py-2">Activo</span>;
  }
  return <span className="badge badge-light-danger px-4 py-2">Inactivo</span>;
}

function ActionsCell(props: RoleRow) {
  const companyGroup = encodeURIComponent(props.companyGroup || '');
  return (
    <Link
      to={`/roles/${props.roleId}?companyGroup=${companyGroup}`}
      className="btn btn-icon btn-light-primary"
      title="Editar Rol"
      onClick={(e) => e.stopPropagation()}
    >
      <KeenIcon className="ki-duotone ki-pencil fs-4" paths={2} />
    </Link>
  );
}

export function RolesScreen() {
  const navigate = useNavigate();
  const [rows, setRows] = useState<RoleRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const gridRef = useRef<GridComponent | null>(null);

  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setError('');
    fetchRoles(ac.signal)
      .then((data) => setRows(data))
      .catch((err: unknown) => {
        if (ac.signal.aborted) {
          return;
        }
        if (axios.isAxiosError(err)) {
          const msg = err.response?.data?.message;
          setError(typeof msg === 'string' && msg !== '' ? msg : 'No se pudieron cargar los roles.');
          return;
        }
        setError(err instanceof Error ? err.message : 'No se pudieron cargar los roles.');
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      });

    return () => ac.abort();
  }, []);

  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) {
      return;
    }
    grid.search(search);
  }, [search]);

  return (
    <>
      <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
        <div id="kt_app_toolbar_container" className="app-container container-xxl d-flex flex-stack">
          <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
            <h1 className="page-heading d-flex text-gray-900 fw-bold fs-3 flex-column justify-content-center my-0">
              Listado de Roles
            </h1>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link to="/roles/nuevo" className="btn btn-primary">
              <KeenIcon className="ki-duotone ki-plus fs-2 me-2" paths={2} />
              Nuevo Rol
            </Link>
          </div>
        </div>
      </div>
      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-xxl">
          <div className="card">
            <div className="card-header border-0 pt-6">
              <div className="card-title">
                <div className="d-flex align-items-center position-relative my-1">
                  <KeenIcon className="ki-duotone ki-magnifier fs-3 position-absolute ms-4" paths={2} />
                  <input
                    type="text"
                    className="form-control form-control-solid w-250px ps-12"
                    placeholder="Buscar rol…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="card-body py-4">
              {error ? <div className="alert alert-danger">{error}</div> : null}
              {loading ? (
                <div className="text-center py-10">
                  <span className="spinner-border text-primary" role="status" />
                </div>
              ) : (
                <GridComponent
                  ref={(g: GridComponent | null) => {
                    gridRef.current = g;
                  }}
                  dataSource={rows}
                  allowPaging
                  allowSorting
                  allowFiltering
                  filterSettings={{ type: 'Menu' }}
                  pageSettings={{ pageSize: 10, pageSizes: [10, 20, 50, 100] }}
                  recordDoubleClick={(args) => {
                    const row = args.rowData as RoleRow | undefined;
                    if (!row?.roleId) {
                      return;
                    }
                    const companyGroup = encodeURIComponent(row.companyGroup || '');
                    void navigate(`/roles/${row.roleId}?companyGroup=${companyGroup}`);
                  }}
                >
                  <ColumnsDirective>
                    <ColumnDirective field="roleId" headerText="ID" width="80" textAlign="Center" isPrimaryKey />
                    <ColumnDirective field="description" headerText="Descripción del Rol" width="280" />
                    <ColumnDirective
                      field="companyGroup"
                      headerText="Compañía"
                      width="180"
                      template={CompanyCell}
                    />
                    <ColumnDirective
                      field="active"
                      headerText="Estado"
                      width="120"
                      textAlign="Center"
                      template={StatusCell}
                    />
                    <ColumnDirective
                      headerText="Acciones"
                      width="120"
                      textAlign="Center"
                      allowFiltering={false}
                      allowSorting={false}
                      template={ActionsCell}
                    />
                  </ColumnsDirective>
                  <Inject services={[Page, Sort, Filter, Search]} />
                </GridComponent>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
