import axios from 'axios';
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { UserPermissionTree } from './components/UserPermissionTree';
import {
  applicationIdOf,
  buildUserPermissionPayload,
  extractPermissionIds,
  leafPermissionIds,
  normalizePermissions,
  resolveIdApplication,
  withAncestors,
} from './lib/permissions';
import {
  createUser,
  fetchApplications,
  fetchCountries,
  fetchRoleDetail,
  fetchRoles,
  fetchSedes,
  fetchUser,
  fetchUserPermissions,
  fetchUserSucursales,
  updateUser,
} from './lib/usersApi';
import type {
  BranchRow,
  PermissionNode,
  UserApplication,
  UserCountry,
  UserPermissionRecord,
  UserRoleOption,
  UserSavePayload,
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

function branchLabel(b: BranchRow): string {
  return b.description || b.name || b.code || `Sucursal ${b.branchId}`;
}

function normalizeRoles(raw: unknown[]): UserRoleOption[] {
  const out: UserRoleOption[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const r = item as UserRoleOption;
    const roleId = Number(r.roleId ?? 0);
    if (roleId <= 0) {
      continue;
    }
    out.push({
      roleId,
      description: r.description || `Rol ${roleId}`,
      companyGroup: r.companyGroup ?? '',
      active: r.active !== false,
      idApplication: r.idApplication,
    });
  }
  return out;
}

function normalizeApplications(raw: unknown[]): UserApplication[] {
  return raw.filter((item): item is UserApplication => !!item && typeof item === 'object');
}

function normalizeCountries(raw: unknown[]): UserCountry[] {
  const out: UserCountry[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') {
      continue;
    }
    const c = item as UserCountry;
    const countryId = String(c.countryId ?? '').trim();
    if (!countryId) {
      continue;
    }
    out.push({ countryId, name: c.name });
  }
  return out;
}

function normalizeBranches(raw: BranchRow[]): BranchRow[] {
  return raw
    .map((b) => ({
      branchId: Number(b.branchId ?? 0),
      description: b.description,
      name: b.name,
      code: b.code,
    }))
    .filter((b) => b.branchId > 0);
}

export function UsuarioFormScreen() {
  const { userId: userIdParam } = useParams();
  const navigate = useNavigate();
  const editingId = userIdParam && userIdParam !== 'nuevo' ? Number(userIdParam) : null;
  const isEdit = editingId !== null && !Number.isNaN(editingId);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [buyerCode, setBuyerCode] = useState('');
  const [supplierCode, setSupplierCode] = useState('');
  const [status, setStatus] = useState(true);

  const [applications, setApplications] = useState<UserApplication[]>([]);
  const [allRoles, setAllRoles] = useState<UserRoleOption[]>([]);
  const [countries, setCountries] = useState<UserCountry[]>([]);
  const [idApplication, setIdApplication] = useState<number | null>(null);
  const [roleId, setRoleId] = useState<number | null>(null);
  const [countryCode, setCountryCode] = useState('');
  const [userRoles, setUserRoles] = useState<Array<{ appId: number; roleId: number; appName?: string; active?: boolean }>>(
    [],
  );
  const [rootRoleId, setRootRoleId] = useState<number | null>(null);

  const [permissions, setPermissions] = useState<PermissionNode[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [expandDepth, setExpandDepth] = useState(2);
  const [permLoading, setPermLoading] = useState(false);
  const [restrictions, setRestrictions] = useState<UserPermissionRecord[]>([]);

  const [availableBranches, setAvailableBranches] = useState<BranchRow[]>([]);
  const [assignedBranches, setAssignedBranches] = useState<BranchRow[]>([]);
  const [selectedAvailable, setSelectedAvailable] = useState<number[]>([]);
  const [selectedAssigned, setSelectedAssigned] = useState<number[]>([]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'danger' | 'warning'; text: string } | null>(
    null,
  );

  const selectedAppLabel = useMemo(() => {
    if (idApplication === null) {
      return '';
    }
    const app = applications.find((a) => applicationIdOf(a) === idApplication);
    return String(app?.description || app?.name || '').trim();
  }, [applications, idApplication]);

  const filteredRoles = useMemo(() => {
    if (!selectedAppLabel) {
      return [];
    }
    const key = selectedAppLabel.toLowerCase();
    return allRoles.filter((r) => (r.companyGroup || '').trim().toLowerCase() === key && r.active !== false);
  }, [allRoles, selectedAppLabel]);

  async function loadPermissionTree(
    nextRoleId: number,
    nextCountry: string,
    nextRestrictions: UserPermissionRecord[],
    signal?: AbortSignal,
  ): Promise<void> {
    setPermLoading(true);
    try {
      const role = await fetchRoleDetail(nextRoleId, nextCountry, signal);
      if (signal?.aborted) {
        return;
      }
      const detail = (role as { detail?: unknown })?.detail ?? [];
      const flat = normalizePermissions(detail);
      setPermissions(flat);

      const rolePerms = new Set<number>();
      extractPermissionIds(detail, rolePerms);

      const restricted = new Set(
        nextRestrictions
          .filter((r) => r.active !== false && String(r.contryCode) === nextCountry)
          .map((r) => Number(r.permissionId))
          .filter((id) => id > 0 && rolePerms.has(id)),
      );

      const assigned = Array.from(rolePerms).filter((id) => !restricted.has(id));
      const leaves = leafPermissionIds(flat, assigned);
      setSelectedIds(new Set(leaves.length > 0 ? leaves : assigned));
    } catch (err) {
      if (!signal?.aborted) {
        setPermissions([]);
        setSelectedIds(new Set());
        setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudieron cargar los permisos del rol.') });
      }
    } finally {
      if (!signal?.aborted) {
        setPermLoading(false);
      }
    }
  }

  useEffect(() => {
    const ac = new AbortController();
    setLoading(true);
    setMessage(null);

    (async () => {
      try {
        const [appsRaw, rolesRaw, countriesRaw, sedesRaw] = await Promise.all([
          fetchApplications(ac.signal),
          fetchRoles(ac.signal),
          fetchCountries(ac.signal),
          fetchSedes(ac.signal),
        ]);
        if (ac.signal.aborted) {
          return;
        }

        const apps = normalizeApplications(appsRaw);
        const roles = normalizeRoles(rolesRaw);
        const countryRows = normalizeCountries(countriesRaw);
        const sedes = normalizeBranches(sedesRaw);

        setApplications(apps);
        setAllRoles(roles);
        setCountries(countryRows);
        setAvailableBranches(sedes);

        const firstCountry = countryRows[0]?.countryId ?? '';
        setCountryCode(firstCountry);

        if (isEdit && editingId) {
          const [user, links, userPerms] = await Promise.all([
            fetchUser(editingId, ac.signal),
            fetchUserSucursales(editingId, ac.signal),
            fetchUserPermissions(editingId, ac.signal),
          ]);
          if (ac.signal.aborted) {
            return;
          }

          setFirstName(user.firstName ?? '');
          setLastName(user.lastName ?? '');
          setPhone(user.phone ?? '');
          setEmail(user.email ?? '');
          setBuyerCode(user.buyerCode ?? '');
          setSupplierCode(user.supplierCode ?? '');
          setStatus(user.status !== false);
          setRootRoleId(Number(user.roleId) || null);
          setUserRoles(user.userRoles ?? []);
          setRestrictions(userPerms);

          const assignedIds = new Set(links.map((l) => Number(l.companyId)).filter((id) => id > 0));
          setAssignedBranches(sedes.filter((b) => assignedIds.has(b.branchId)));
          setAvailableBranches(sedes.filter((b) => !assignedIds.has(b.branchId)));

          const appId = resolveIdApplication(user, apps);
          if (appId !== null) {
            setIdApplication(appId);
            const appName = String(
              apps.find((a) => applicationIdOf(a) === appId)?.description ||
                apps.find((a) => applicationIdOf(a) === appId)?.name ||
                '',
            )
              .trim()
              .toLowerCase();
            const rolesForApp = roles.filter(
              (r) => (r.companyGroup || '').trim().toLowerCase() === appName && r.active !== false,
            );
            const fromUserRoles = (user.userRoles ?? []).find(
              (ur) => Number(ur.appId) === appId && ur.active !== false,
            );
            const preferred =
              (fromUserRoles ? Number(fromUserRoles.roleId) : null) ||
              Number(user.roleId) ||
              rolesForApp[0]?.roleId ||
              null;
            if (preferred) {
              setRoleId(preferred);
              if (firstCountry) {
                await loadPermissionTree(preferred, firstCountry, userPerms, ac.signal);
              }
            }
          } else if (user.roleId && firstCountry) {
            setRoleId(Number(user.roleId));
            await loadPermissionTree(Number(user.roleId), firstCountry, userPerms, ac.signal);
          }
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
  }, [editingId, isEdit]);

  async function onApplicationChange(value: string): Promise<void> {
    const nextId = value === '' ? null : Number(value);
    setIdApplication(nextId);
    setRoleId(null);
    setPermissions([]);
    setSelectedIds(new Set());

    if (nextId === null) {
      return;
    }

    const app = applications.find((a) => applicationIdOf(a) === nextId);
    const appName = String(app?.description || app?.name || '')
      .trim()
      .toLowerCase();
    const rolesForApp = allRoles.filter(
      (r) => (r.companyGroup || '').trim().toLowerCase() === appName && r.active !== false,
    );

    const fromUserRoles = userRoles.find((ur) => Number(ur.appId) === nextId && ur.active !== false);
    const preferred =
      (fromUserRoles ? Number(fromUserRoles.roleId) : null) ||
      (rootRoleId && rolesForApp.some((r) => r.roleId === rootRoleId) ? rootRoleId : null) ||
      rolesForApp[0]?.roleId ||
      null;

    if (preferred) {
      setRoleId(preferred);
      if (countryCode) {
        await loadPermissionTree(preferred, countryCode, restrictions);
      }
    }
  }

  async function onRoleChange(value: string): Promise<void> {
    const next = value === '' ? null : Number(value);
    setRoleId(next);
    setPermissions([]);
    setSelectedIds(new Set());
    if (next && countryCode) {
      await loadPermissionTree(next, countryCode, restrictions);
    }
  }

  async function onCountryChange(value: string): Promise<void> {
    setCountryCode(value);
    if (roleId && value) {
      await loadPermissionTree(roleId, value, restrictions);
    } else {
      setPermissions([]);
      setSelectedIds(new Set());
    }
  }

  function moveToAssigned(): void {
    if (selectedAvailable.length === 0) {
      return;
    }
    const moving = availableBranches.filter((b) => selectedAvailable.includes(b.branchId));
    setAssignedBranches((prev) => [...prev, ...moving].sort((a, b) => branchLabel(a).localeCompare(branchLabel(b))));
    setAvailableBranches((prev) => prev.filter((b) => !selectedAvailable.includes(b.branchId)));
    setSelectedAvailable([]);
  }

  function moveAllToAssigned(): void {
    setAssignedBranches((prev) =>
      [...prev, ...availableBranches].sort((a, b) => branchLabel(a).localeCompare(branchLabel(b))),
    );
    setAvailableBranches([]);
    setSelectedAvailable([]);
  }

  function moveToAvailable(): void {
    if (selectedAssigned.length === 0) {
      return;
    }
    const moving = assignedBranches.filter((b) => selectedAssigned.includes(b.branchId));
    setAvailableBranches((prev) => [...prev, ...moving].sort((a, b) => branchLabel(a).localeCompare(branchLabel(b))));
    setAssignedBranches((prev) => prev.filter((b) => !selectedAssigned.includes(b.branchId)));
    setSelectedAssigned([]);
  }

  function moveAllToAvailable(): void {
    setAvailableBranches((prev) =>
      [...prev, ...assignedBranches].sort((a, b) => branchLabel(a).localeCompare(branchLabel(b))),
    );
    setAssignedBranches([]);
    setSelectedAssigned([]);
  }

  async function handleSave(): Promise<void> {
    if (!firstName.trim() || !lastName.trim()) {
      setMessage({ type: 'warning', text: 'Nombre y apellido son requeridos.' });
      return;
    }
    if (!email.trim()) {
      setMessage({ type: 'warning', text: 'El email es requerido.' });
      return;
    }
    if (idApplication === null) {
      setMessage({ type: 'warning', text: 'Debe seleccionar una compañía.' });
      return;
    }
    if (!roleId) {
      setMessage({ type: 'warning', text: 'Debe seleccionar un rol.' });
      return;
    }
    if (!countryCode) {
      setMessage({ type: 'warning', text: 'Debe seleccionar un país.' });
      return;
    }
    if (assignedBranches.length === 0) {
      setMessage({ type: 'warning', text: 'Debe asignar al menos una sucursal al usuario.' });
      return;
    }

    const withParents = withAncestors(permissions, selectedIds);
    const permissionsPayload = buildUserPermissionPayload(permissions, withParents, countryCode);
    const payload: UserSavePayload = {
      roleId,
      roleName: allRoles.find((r) => r.roleId === roleId)?.description ?? '',
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      phone: phone.trim(),
      email: email.trim(),
      buyerCode: buyerCode.trim(),
      supplierCode: supplierCode.trim(),
      status,
      idApplication,
      companyIds: assignedBranches.map((b) => b.branchId),
      permissions: permissionsPayload,
    };

    setSaving(true);
    setMessage(null);
    try {
      if (isEdit && editingId) {
        await updateUser(editingId, payload);
        setMessage({ type: 'success', text: 'Usuario actualizado correctamente.' });
      } else {
        const created = await createUser(payload);
        setMessage({ type: 'success', text: 'Usuario creado correctamente.' });
        if (created?.userId) {
          void navigate(`/usuarios/${created.userId}`, { replace: true });
        }
      }
    } catch (err) {
      setMessage({ type: 'danger', text: apiErrorMessage(err, 'No se pudo guardar el usuario.') });
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div id="kt_app_toolbar" className="app-toolbar py-3 py-lg-6">
        <div id="kt_app_toolbar_container" className="app-container container-xxl d-flex flex-stack flex-wrap gap-3">
          <div className="page-title d-flex flex-column justify-content-center flex-wrap me-3">
            <h1 className="page-heading d-flex text-gray-900 fw-bold fs-3 flex-column justify-content-center my-0">
              <KeenIcon className="ki-duotone ki-user fs-2 me-2" paths={2} />
              {isEdit ? `Editar Usuario #${editingId}` : 'Crear Nuevo Usuario'}
            </h1>
          </div>
          <div className="d-flex align-items-center gap-2">
            <Link to="/usuarios" className="btn btn-light">
              <KeenIcon className="ki-duotone ki-arrow-left fs-2 me-2" paths={2} />
              Volver
            </Link>
            <button
              type="button"
              className="btn btn-primary"
              disabled={saving || loading}
              onClick={() => void handleSave()}
            >
              <KeenIcon className="ki-duotone ki-check fs-2 me-2" paths={2} />
              {saving ? 'Guardando…' : 'Guardar Cambios'}
            </button>
          </div>
        </div>
      </div>

      <div id="kt_app_content" className="app-content flex-column-fluid">
        <div id="kt_app_content_container" className="app-container container-xxl">
          <div className="card">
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
                      <label className="form-label required" htmlFor="userFirstName">
                        Nombre
                      </label>
                      <input
                        id="userFirstName"
                        className="form-control form-control-solid"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label required" htmlFor="userLastName">
                        Apellido
                      </label>
                      <input
                        id="userLastName"
                        className="form-control form-control-solid"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" htmlFor="userPhone">
                        Teléfono
                      </label>
                      <input
                        id="userPhone"
                        className="form-control form-control-solid"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label required" htmlFor="userEmail">
                        Email
                      </label>
                      <input
                        id="userEmail"
                        type="email"
                        className="form-control form-control-solid"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" htmlFor="userBuyerCode">
                        Id Comprador
                      </label>
                      <input
                        id="userBuyerCode"
                        className="form-control form-control-solid"
                        value={buyerCode}
                        onChange={(e) => setBuyerCode(e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" htmlFor="userSupplierCode">
                        Id Vendedor
                      </label>
                      <input
                        id="userSupplierCode"
                        className="form-control form-control-solid"
                        value={supplierCode}
                        onChange={(e) => setSupplierCode(e.target.value)}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label required" htmlFor="userApplication">
                        Compañía
                      </label>
                      <select
                        id="userApplication"
                        className="form-select form-select-solid"
                        value={idApplication ?? ''}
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
                      <label className="form-label required" htmlFor="userRole">
                        Rol
                      </label>
                      <select
                        id="userRole"
                        className="form-select form-select-solid"
                        value={roleId ?? ''}
                        disabled={idApplication === null || filteredRoles.length === 0}
                        onChange={(e) => void onRoleChange(e.target.value)}
                        required
                      >
                        <option value="">-- Seleccione rol --</option>
                        {filteredRoles.map((r) => (
                          <option key={r.roleId} value={r.roleId}>
                            {r.description}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label required" htmlFor="userCountry">
                        País
                      </label>
                      <select
                        id="userCountry"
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
                          id="userStatus"
                          checked={status}
                          onChange={(e) => setStatus(e.target.checked)}
                        />
                        <label className="form-check-label fw-semibold" htmlFor="userStatus">
                          Usuario Activo
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="separator separator-dashed my-6" />

                  <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
                    <h4 className="fw-bold mb-0">
                      <KeenIcon className="ki-duotone ki-shield-tick fs-4 me-2 text-primary" paths={2} />
                      Permisos del usuario
                    </h4>
                    <div className="d-flex gap-2 flex-wrap">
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

                  <div className="border rounded p-4 bg-light mb-6" style={{ maxHeight: 420, overflowY: 'auto' }}>
                    {!roleId || !countryCode ? (
                      <p className="text-center text-muted py-10 mb-0">
                        Seleccione compañía, rol y país para cargar los permisos.
                      </p>
                    ) : permLoading ? (
                      <div className="text-center py-10">
                        <span className="spinner-border text-primary" role="status" />
                      </div>
                    ) : (
                      <UserPermissionTree
                        key={`${roleId}-${countryCode}-${expandDepth}-${permissions.length}`}
                        permissions={permissions}
                        selectedIds={selectedIds}
                        onChange={setSelectedIds}
                        expandDepth={expandDepth}
                      />
                    )}
                  </div>
                  <div className="form-text mb-8">
                    Desmarque los permisos que desea restringir. Si todos quedan marcados se envía acceso total
                    (permissionId 0).
                  </div>

                  <div className="separator separator-dashed my-6" />

                  <h4 className="fw-bold mb-4">
                    <KeenIcon className="ki-duotone ki-geolocation fs-4 me-2 text-primary" paths={2} />
                    Sucursales
                  </h4>
                  <div className="row g-4 align-items-center">
                    <div className="col-md-5">
                      <label className="form-label fw-semibold">Disponibles</label>
                      <select
                        multiple
                        className="form-select form-select-solid"
                        style={{ minHeight: 280 }}
                        value={selectedAvailable.map(String)}
                        onChange={(e) =>
                          setSelectedAvailable(
                            Array.from(e.target.selectedOptions).map((o) => Number(o.value)),
                          )
                        }
                      >
                        {availableBranches.map((b) => (
                          <option key={b.branchId} value={b.branchId}>
                            {branchLabel(b)}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-2 d-flex flex-column align-items-center gap-2">
                      <button type="button" className="btn btn-sm btn-light-primary w-100" onClick={moveToAssigned}>
                        &gt;
                      </button>
                      <button type="button" className="btn btn-sm btn-light-primary w-100" onClick={moveAllToAssigned}>
                        &gt;&gt;
                      </button>
                      <button type="button" className="btn btn-sm btn-light w-100" onClick={moveToAvailable}>
                        &lt;
                      </button>
                      <button type="button" className="btn btn-sm btn-light w-100" onClick={moveAllToAvailable}>
                        &lt;&lt;
                      </button>
                    </div>
                    <div className="col-md-5">
                      <label className="form-label fw-semibold required">Asignadas</label>
                      <select
                        multiple
                        className="form-select form-select-solid"
                        style={{ minHeight: 280 }}
                        value={selectedAssigned.map(String)}
                        onChange={(e) =>
                          setSelectedAssigned(
                            Array.from(e.target.selectedOptions).map((o) => Number(o.value)),
                          )
                        }
                      >
                        {assignedBranches.map((b) => (
                          <option key={b.branchId} value={b.branchId}>
                            {branchLabel(b)}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
