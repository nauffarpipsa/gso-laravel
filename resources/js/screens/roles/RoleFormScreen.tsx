import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { PermissionModal } from './components/PermissionModal';
import { PermissionTree } from './components/PermissionTree';
import {
  applicationIdOf,
  buildDetailPayload,
  extractPermissionIds,
  leafPermissionIds,
  normalizePermissions,
  withAncestors,
} from './lib/permissions';
import {
  createPermission,
  createRole,
  fetchApplications,
  fetchPermissions,
  fetchRole,
  fetchRoleCountries,
  fetchTypePermissions,
  updatePermission,
  updateRole,
} from './lib/rolesApi';
import type {
  PermissionNode,
  PermissionPayload,
  RoleApplication,
  RoleCountry,
  TypePermission,
} from './types';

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

export function RoleFormScreen() {
  const { roleId: roleIdParam } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const editingId = roleIdParam && roleIdParam !== 'nuevo' ? Number(roleIdParam) : null;
  const isEdit = editingId !== null && !Number.isNaN(editingId);

  const [description, setDescription] = useState('');
  const [active, setActive] = useState(true);
  const [applications, setApplications] = useState<RoleApplication[]>([]);
  const [countries, setCountries] = useState<RoleCountry[]>([]);
  const [types, setTypes] = useState<TypePermission[]>([]);
  const [idApplication, setIdApplication] = useState<number | null>(null);
  const [countryCode, setCountryCode] = useState('');
  const [permissions, setPermissions] = useState<PermissionNode[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [expandDepth, setExpandDepth] = useState(2);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [permSaving, setPermSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'danger' | 'warning'; text: string } | null>(
    null,
  );
  const [modalOpen, setModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [modalFatherId, setModalFatherId] = useState(0);
  const [editingPermission, setEditingPermission] = useState<PermissionNode | null>(null);
  const [currentRoleId, setCurrentRoleId] = useState(0);

  const companyGroupHint = searchParams.get('companyGroup') ?? '';

  const selectedAppLabel = useMemo(() => {
    if (idApplication === null) {
      return '';
    }
    const app = applications.find((a) => applicationIdOf(a) === idApplication);
    return app?.description || app?.name || '';
  }, [applications, idApplication]);

  async function reloadPermissions(appId: number, signal?: AbortSignal): Promise<PermissionNode[]> {
    const raw = await fetchPermissions(appId, signal);
    const flat = normalizePermissions(raw);
    setPermissions(flat);
    return flat;
  }

  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setMessage(null);

    (async () => {
      try {
        const [apps, countryRows, typeRows] = await Promise.all([
          fetchApplications(ac.signal),
          fetchRoleCountries(ac.signal),
          fetchTypePermissions(ac.signal),
        ]);
        if (ac.signal.aborted) {
          return;
        }
        setApplications(apps);
        setCountries(countryRows);
        setTypes(typeRows);

        const firstCountry = countryRows[0]?.countryId ?? '';
        setCountryCode(firstCountry);

        if (isEdit && editingId) {
          const match = apps.find((a) => {
            const desc = (a.description || a.name || '').toLowerCase();
            return companyGroupHint !== '' && desc === companyGroupHint.toLowerCase();
          });
          const appId = match ? applicationIdOf(match) : null;
          if (appId !== null) {
            setIdApplication(appId);
            await reloadPermissions(appId, ac.signal);
          }

          const role = await fetchRole(editingId, firstCountry || 'HN', ac.signal);
          if (ac.signal.aborted) {
            return;
          }
          setCurrentRoleId(role.roleId);
          setDescription(role.description || '');
          setActive(role.active !== false);

          let resolvedApp = appId;
          if (resolvedApp === null && role.companyGroup) {
            const byGroup = apps.find((a) => {
              const desc = (a.description || a.name || '').toLowerCase();
              return desc === role.companyGroup!.toLowerCase();
            });
            resolvedApp = byGroup ? applicationIdOf(byGroup) : null;
            if (resolvedApp !== null) {
              setIdApplication(resolvedApp);
              await reloadPermissions(resolvedApp, ac.signal);
            }
          }

          const ids = new Set<number>();
          extractPermissionIds(role.detail, ids);
          const flat = await (resolvedApp !== null
            ? reloadPermissions(resolvedApp, ac.signal)
            : Promise.resolve([] as PermissionNode[]));
          const leaves = leafPermissionIds(flat, Array.from(ids));
          setSelectedIds(new Set(leaves.length > 0 ? leaves : Array.from(ids)));
        }
      } catch (err) {
        if (!ac.signal.aborted) {
          setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudieron cargar los datos.') });
        }
      } finally {
        if (!ac.signal.aborted) {
          setLoading(false);
        }
      }
    })();

    return () => ac.abort();
  }, [editingId, isEdit, companyGroupHint]);

  async function onApplicationChange(value: string): Promise<void> {
    const nextId = value === '' ? null : Number(value);
    setIdApplication(nextId);
    setSelectedIds(new Set());
    setPermissions([]);
    if (nextId === null) {
      return;
    }
    try {
      await reloadPermissions(nextId);
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudieron cargar los permisos.') });
    }
  }

  async function onCountryChange(value: string): Promise<void> {
    setCountryCode(value);
    if (!isEdit || !editingId || !value || idApplication === null) {
      return;
    }
    try {
      const role = await fetchRole(editingId, value);
      const ids = new Set<number>();
      extractPermissionIds(role.detail, ids);
      const leaves = leafPermissionIds(permissions, Array.from(ids));
      setSelectedIds(new Set(leaves.length > 0 ? leaves : Array.from(ids)));
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudo recargar el rol.') });
    }
  }

  async function handleSave(): Promise<void> {
    if (!description.trim()) {
      setMessage({ type: 'warning', text: 'La descripción es requerida.' });
      return;
    }
    if (idApplication === null) {
      setMessage({ type: 'warning', text: 'Debe seleccionar una compañía.' });
      return;
    }
    if (!countryCode) {
      setMessage({ type: 'warning', text: 'Debe seleccionar un país.' });
      return;
    }

    const withParents = withAncestors(permissions, selectedIds);
    const detail = buildDetailPayload(permissions, Array.from(withParents), currentRoleId || 0, countryCode);
    if (detail.length === 0) {
      setMessage({ type: 'warning', text: 'Debe asignar al menos un permiso al rol.' });
      return;
    }

    setSaving(true);
    setMessage(null);
    try {
      const payload = {
        roleId: currentRoleId || undefined,
        description: description.trim(),
        active,
        idApplication,
        companyGroup: selectedAppLabel,
        detail,
      };
      if (isEdit && currentRoleId) {
        await updateRole({ ...payload, roleId: currentRoleId });
        setMessage({ type: 'success', text: 'Rol actualizado exitosamente.' });
      } else {
        const created = await createRole(payload);
        setMessage({ type: 'success', text: 'Rol creado exitosamente.' });
        if (created?.roleId) {
          setCurrentRoleId(created.roleId);
          void navigate(`/roles/${created.roleId}?companyGroup=${encodeURIComponent(selectedAppLabel)}`, {
            replace: true,
          });
        }
      }
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudo guardar el rol.') });
    } finally {
      setSaving(false);
    }
  }

  async function handlePermissionSave(payload: PermissionPayload): Promise<void> {
    setPermSaving(true);
    try {
      if (modalMode === 'edit' && payload.permissionId) {
        await updatePermission(payload);
      } else {
        await createPermission(payload);
      }
      setModalOpen(false);
      if (idApplication !== null) {
        const previous = new Set(selectedIds);
        await reloadPermissions(idApplication);
        setSelectedIds(previous);
      }
      setMessage({
        type: 'success',
        text: modalMode === 'edit' ? 'Permiso actualizado exitosamente.' : 'Permiso creado exitosamente.',
      });
    } finally {
      setPermSaving(false);
    }
  }

  return (
    <>
      <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
        <div id="kt_app_toolbar_container" className="app-container container-xxl d-flex flex-stack">
          <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
            <h1 className="page-heading d-flex text-gray-900 fw-bold fs-3 flex-column justify-content-center my-0">
              <KeenIcon className="ki-duotone ki-edit fs-2 me-2" paths={2} />
              {isEdit ? 'Editar' : 'Crear'} Rol
            </h1>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link to="/roles" className="btn btn-light">
              <KeenIcon className="ki-duotone ki-arrow-left fs-2 me-2" paths={2} />
              Volver
            </Link>
            <button type="button" className="btn btn-primary" disabled={saving || loading} onClick={() => void handleSave()}>
              <KeenIcon className="ki-duotone ki-check fs-2 me-2" paths={2} />
              {saving ? 'Guardando…' : 'Guardar Cambios'}
            </button>
          </div>
        </div>
      </div>

      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-xxl">
          <div className="card position-relative">
            <div className="card-body py-4">
              {message ? (
                <div className={`alert alert-${message.type}`} role="alert">
                  {message.text}
                </div>
              ) : null}

              {loading ? (
                <div className="text-center py-15">
                  <span className="spinner-border text-primary" role="status" />
                </div>
              ) : (
                <form
                  className="form"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSave();
                  }}
                >
                  <div className="row g-6 mb-6">
                    <div className="col-md-4">
                      <label className="form-label required" htmlFor="roleDescription">
                        Descripción del Rol
                      </label>
                      <input
                        id="roleDescription"
                        className="form-control form-control-solid"
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={100}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label required" htmlFor="IdApplication">
                        Compañía
                      </label>
                      <select
                        id="IdApplication"
                        className="form-select form-select-solid"
                        value={idApplication ?? ''}
                        disabled={isEdit}
                        title={isEdit ? 'La compañía no se puede modificar al editar un rol' : undefined}
                        onChange={(e) => void onApplicationChange(e.target.value)}
                        required
                      >
                        <option value="">-- Seleccione compañía --</option>
                        {applications.map((app) => {
                          const id = applicationIdOf(app);
                          if (id === null) {
                            return null;
                          }
                          return (
                            <option key={id} value={id}>
                              {app.description || app.name || `Aplicación ${id}`}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label required" htmlFor="roleCountryCode">
                        País
                      </label>
                      <select
                        id="roleCountryCode"
                        className="form-select form-select-solid"
                        value={countryCode}
                        onChange={(e) => void onCountryChange(e.target.value)}
                        required
                      >
                        <option value="">-- Seleccione país --</option>
                        {countries.map((c) => (
                          <option key={c.countryId} value={c.countryId}>
                            {c.name || c.countryId} ({c.countryId})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-12">
                      <div className="form-check form-switch form-check-custom form-check-solid">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          id="roleActive"
                          checked={active}
                          onChange={(e) => setActive(e.target.checked)}
                        />
                        <label className="form-check-label fw-semibold" htmlFor="roleActive">
                          Rol Activo
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="separator separator-dashed my-6" />

                  <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                    <h4 className="fw-bold mb-0">
                      <KeenIcon className="ki-duotone ki-shield-tick fs-4 me-2 text-primary" paths={2} />
                      Asignar Permisos
                    </h4>
                    <div className="d-flex gap-2 flex-wrap">
                      <button
                        type="button"
                        className="btn btn-sm btn-light-primary"
                        disabled={idApplication === null}
                        onClick={() => {
                          setModalMode('create');
                          setModalFatherId(0);
                          setEditingPermission(null);
                          setModalOpen(true);
                        }}
                      >
                        <KeenIcon className="ki-duotone ki-plus fs-5 me-1" paths={2} />
                        Nuevo Permiso
                      </button>
                      <button type="button" className="btn btn-sm btn-light" onClick={() => setExpandDepth(99)}>
                        Expandir todo
                      </button>
                      <button type="button" className="btn btn-sm btn-light" onClick={() => setExpandDepth(1)}>
                        Contraer todo
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-light"
                        onClick={() => setExpandDepth((d) => Math.min(d + 1, 20))}
                      >
                        Expandir por niveles
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-light"
                        onClick={() => setExpandDepth((d) => Math.max(d - 1, 1))}
                      >
                        Contraer por niveles
                      </button>
                    </div>
                  </div>

                  <div className="border rounded p-4 bg-light" style={{ maxHeight: 500, overflowY: 'auto' }}>
                    {idApplication === null ? (
                      <p className="text-center text-muted py-10 mb-0">
                        Seleccione una compañía para cargar sus permisos.
                      </p>
                    ) : (
                      <PermissionTree
                        key={`${idApplication}-${expandDepth}-${permissions.length}`}
                        permissions={permissions}
                        selectedIds={selectedIds}
                        onChange={setSelectedIds}
                        expandDepth={expandDepth}
                        onEdit={(permissionId) => {
                          const perm = permissions.find((p) => p.permissionId === permissionId) ?? null;
                          setEditingPermission(perm);
                          setModalMode('edit');
                          setModalFatherId(Number(perm?.fatherId ?? 0));
                          setModalOpen(true);
                        }}
                        onAddChild={(fatherId) => {
                          setModalMode('create');
                          setModalFatherId(fatherId);
                          setEditingPermission(null);
                          setModalOpen(true);
                        }}
                      />
                    )}
                  </div>
                  <div className="form-text mt-3">
                    Marque los permisos que desea asignar al rol. Los permisos con hijos permiten selección recursiva.
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      <PermissionModal
        open={modalOpen}
        mode={modalMode}
        permission={editingPermission}
        fatherId={modalFatherId}
        types={types}
        parents={permissions}
        countryCode={countryCode}
        saving={permSaving}
        onClose={() => setModalOpen(false)}
        onSave={handlePermissionSave}
      />
    </>
  );
}
