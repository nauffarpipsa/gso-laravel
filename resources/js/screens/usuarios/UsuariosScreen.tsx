import {
  ColumnDirective,
  ColumnsDirective,
  Filter,
  GridComponent,
  Inject,
  Page,
  Resize,
  Search,
  Sort,
} from '@syncfusion/ej2-react-grids';
import axios from 'axios';
import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ConfirmQuestionModal } from '../../components/ConfirmQuestionModal';
import { KeenIcon } from '../../components/KeenIcon';
import { usePermission } from '../../hooks/usePermission';
import { useScreenAccess } from '../../hooks/useScreenAccess';
import { useAuthStore } from '../../stores/auth';
import { fetchUsers, updateUserStatus } from './lib/usersApi';
import type { UserRow } from './types';
import { PERM } from './types';

function apiErrorMessage(err: unknown, fallback: string): string {
  if (axios.isAxiosError(err)) {
    const msg = err.response?.data?.message;
    if (typeof msg === 'string' && msg !== '') {
      return msg;
    }
  }
  if (err instanceof Error && err.message) {
    return err.message;
  }
  return fallback;
}

function resolveIdApplication(row: UserRow): number | null {
  const direct = row.idApplication ?? row.IdApplication;
  if (direct != null && Number(direct) > 0) {
    return Number(direct);
  }
  const fromRoles = row.userRoles?.find((r) => r.active !== false)?.appId;
  if (fromRoles != null && Number(fromRoles) > 0) {
    return Number(fromRoles);
  }
  return null;
}

function NameCell(props: UserRow) {
  const full = `${props.firstName ?? ''} ${props.lastName ?? ''}`.trim();
  return <>{full || '—'}</>;
}

function RoleNameCell(props: UserRow) {
  const name = (props.roleName ?? '').trim();
  return <>{name || '—'}</>;
}

function StatusCell(props: UserRow) {
  if (props.status) {
    return <span className="badge badge-light-success px-4 py-2">Activo</span>;
  }
  return <span className="badge badge-light-danger px-4 py-2">Inactivo</span>;
}

export function UsuariosScreen() {
  const tenant = useAuthStore((s) => s.tenant);
  const allowed = useScreenAccess('/usuarios') && tenant?.features.configuraciones !== false;
  const canAdd = usePermission(PERM.add);
  const canEdit = usePermission(PERM.edit);
  const canToggle = usePermission(PERM.toggleStatus);
  const navigate = useNavigate();

  const [rows, setRows] = useState<UserRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState<{ type: 'success' | 'danger' | 'warning'; text: string } | null>(
    null,
  );
  const [search, setSearch] = useState('');
  const [pendingToggle, setPendingToggle] = useState<UserRow | null>(null);
  const gridRef = useRef<GridComponent | null>(null);

  async function reload(signal?: AbortSignal): Promise<void> {
    const data = await fetchUsers(signal);
    setRows(data);
  }

  useEffect(() => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    const ac = new AbortController();
    setLoading(true);
    setError('');
    reload(ac.signal)
      .catch((err: unknown) => {
        if (ac.signal.aborted) {
          return;
        }
        setError(apiErrorMessage(err, 'No se pudieron cargar los usuarios.'));
        setRows([]);
      })
      .finally(() => {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      });
    return () => ac.abort();
  }, [allowed]);

  useEffect(() => {
    gridRef.current?.search(search);
  }, [search]);

  async function confirmToggle(): Promise<void> {
    if (!pendingToggle) {
      return;
    }
    const row = pendingToggle;
    const idApplication = resolveIdApplication(row);
    if (!idApplication) {
      setMessage({
        type: 'danger',
        text: 'No se pudo determinar la compañía (idApplication) del usuario.',
      });
      setPendingToggle(null);
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      await updateUserStatus(row.userId, {
        status: !row.status,
        idApplication,
        roleId: Number(row.roleId) || 0,
        roleName: row.roleName ?? '',
        firstName: row.firstName ?? '',
        lastName: row.lastName ?? '',
        phone: row.phone ?? '',
        email: row.email ?? '',
        buyerCode: row.buyerCode ?? '',
        supplierCode: row.supplierCode ?? '',
      });
      await reload();
      setPendingToggle(null);
      setMessage({
        type: 'success',
        text: !row.status ? 'Usuario activado correctamente.' : 'Usuario desactivado correctamente.',
      });
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudo cambiar el estado.') });
    } finally {
      setSaving(false);
    }
  }

  function ActionsCell(props: UserRow) {
    return (
      <div className="d-flex justify-content-center gap-1">
        {canEdit ? (
          <Link
            to={`/usuarios/${props.userId}`}
            className="btn btn-icon btn-sm btn-light-primary"
            title="Editar"
            onClick={(e) => e.stopPropagation()}
          >
            <KeenIcon className="ki-duotone ki-pencil fs-4" paths={2} />
          </Link>
        ) : null}
        {canToggle ? (
          <button
            type="button"
            className={`btn btn-icon btn-sm ${props.status ? 'btn-light-danger' : 'btn-light-success'}`}
            title={props.status ? 'Desactivar' : 'Activar'}
            onClick={(e) => {
              e.stopPropagation();
              setPendingToggle(props);
            }}
          >
            <KeenIcon
              className={`ki-duotone ${props.status ? 'ki-cross-circle' : 'ki-check-circle'} fs-4`}
              paths={2}
            />
          </button>
        ) : null}
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="app-content flex-column-fluid">
        <div className="app-container container-xxl py-10">
          <div className="alert alert-warning">No tiene permiso para ver Usuarios.</div>
        </div>
      </div>
    );
  }

  const toggleMessage = pendingToggle
    ? `¿Está seguro de ${pendingToggle.status ? 'desactivar' : 'activar'} este usuario?`
    : '';

  return (
    <>
      <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
        <div id="kt_app_toolbar_container" className="app-container container-xxl d-flex flex-stack flex-wrap gap-3">
          <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
            <h1 className="page-heading d-flex text-gray-900 fw-bold fs-3 flex-column justify-content-center my-0">
              Usuarios
            </h1>
            <span className="text-muted fw-semibold fs-7">Administración de usuarios del sistema</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            {canAdd ? (
              <Link to="/usuarios/nuevo" className="btn btn-primary">
                <KeenIcon className="ki-duotone ki-plus fs-2 me-2" paths={2} />
                Nuevo Usuario
              </Link>
            ) : null}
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
                    placeholder="Buscar usuario…"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
              </div>
            </div>
            <div className="card-body py-4">
              {error ? <div className="alert alert-danger">{error}</div> : null}
              {message ? <div className={`alert alert-${message.type}`}>{message.text}</div> : null}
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
                  allowResizing
                  filterSettings={{ type: 'Menu' }}
                  pageSettings={{ pageSize: 10, pageSizes: [5, 10, 15, 20, 50] }}
                  resizeSettings={{ mode: 'Normal' }}
                  recordDoubleClick={(args) => {
                    if (!canEdit) {
                      return;
                    }
                    const row = args.rowData as UserRow | undefined;
                    if (!row?.userId) {
                      return;
                    }
                    void navigate(`/usuarios/${row.userId}`);
                  }}
                >
                  <ColumnsDirective>
                    <ColumnDirective field="userId" headerText="ID" width="80" minWidth="60" textAlign="Center" isPrimaryKey />
                    <ColumnDirective
                      field="firstName"
                      headerText="Nombre Completo"
                      width="220"
                      minWidth="120"
                      template={NameCell}
                    />
                    <ColumnDirective
                      field="roleName"
                      headerText="Rol"
                      width="180"
                      minWidth="100"
                      template={RoleNameCell}
                    />
                    <ColumnDirective field="phone" headerText="Teléfono" width="140" minWidth="90" />
                    <ColumnDirective field="email" headerText="Email" width="200" minWidth="120" />
                    <ColumnDirective
                      field="status"
                      headerText="Estado"
                      width="120"
                      minWidth="90"
                      textAlign="Center"
                      template={StatusCell}
                    />
                    <ColumnDirective
                      headerText="Acciones"
                      width="120"
                      minWidth="100"
                      textAlign="Center"
                      allowFiltering={false}
                      allowSorting={false}
                      allowResizing={false}
                      template={ActionsCell}
                    />
                  </ColumnsDirective>
                  <Inject services={[Page, Sort, Filter, Search, Resize]} />
                </GridComponent>
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmQuestionModal
        open={pendingToggle !== null}
        message={toggleMessage}
        confirmLabel={pendingToggle?.status ? 'Sí, desactivar' : 'Sí, activar'}
        busy={saving}
        onClose={() => {
          if (!saving) {
            setPendingToggle(null);
          }
        }}
        onConfirm={() => {
          void confirmToggle();
        }}
      />
    </>
  );
}
