import { useEffect, useId, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { PermissionNode, PermissionPayload, TypePermission } from '../types';

type Props = {
  open: boolean;
  mode: 'create' | 'edit';
  permission: PermissionNode | null;
  fatherId: number;
  types: TypePermission[];
  parents: PermissionNode[];
  countryCode: string;
  saving: boolean;
  onClose: () => void;
  onSave: (payload: PermissionPayload) => Promise<void>;
};

export function PermissionModal({
  open,
  mode,
  permission,
  fatherId,
  types,
  parents,
  countryCode,
  saving,
  onClose,
  onSave,
}: Props) {
  const titleId = useId();
  const [path, setPath] = useState('');
  const [description, setDescription] = useState('');
  const [typeId, setTypeId] = useState(0);
  const [parent, setParent] = useState(0);
  const [position, setPosition] = useState(0);
  const [active, setActive] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) {
      return;
    }
    if (mode === 'edit' && permission) {
      setPath(permission.path ?? '');
      setDescription(permission.description ?? '');
      setTypeId(Number(permission.typeId ?? 0));
      setParent(Number(permission.fatherId ?? 0));
      setPosition(Number(permission.position ?? 0));
      setActive(permission.active !== false);
    } else {
      setPath('');
      setDescription('');
      setTypeId(types[0]?.typeId ?? 0);
      setParent(fatherId);
      setPosition(0);
      setActive(true);
    }
    setError('');
  }, [open, mode, permission, fatherId, types]);

  useEffect(() => {
    if (!open) {
      return;
    }
    document.body.classList.add('modal-open');
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.classList.remove('modal-open');
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!open) {
    return null;
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    if (!path.trim() || !description.trim() || typeId <= 0) {
      setError('Complete los campos requeridos.');
      return;
    }

    try {
      await onSave({
        permissionId: mode === 'edit' ? permission?.permissionId : undefined,
        path: path.trim(),
        description: description.trim(),
        icon: permission?.icon ?? 'X',
        fatherId: parent,
        typeId,
        active,
        position,
        contryCode: countryCode,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el permiso.');
    }
  }

  return createPortal(
    <>
      <div className="modal-backdrop fade show" onClick={onClose} />
      <div
        className="modal fade show d-block"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-dialog modal-dialog-centered modal-lg">
          <div className="modal-content">
            <form onSubmit={(e) => void submit(e)}>
              <div className="modal-header">
                <h3 className="modal-title" id={titleId}>
                  {mode === 'edit' ? 'Editar permiso' : 'Nuevo permiso'}
                </h3>
                <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose} />
              </div>
              <div className="modal-body">
                {error ? <div className="alert alert-danger">{error}</div> : null}
                <div className="row g-5">
                  <div className="col-md-6">
                    <label className="form-label required" htmlFor="perm-path">
                      Ruta / path
                    </label>
                    <input
                      id="perm-path"
                      className="form-control form-control-solid"
                      value={path}
                      onChange={(e) => setPath(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label required" htmlFor="perm-desc">
                      Descripción
                    </label>
                    <input
                      id="perm-desc"
                      className="form-control form-control-solid"
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      required
                    />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label required" htmlFor="perm-type">
                      Tipo
                    </label>
                    <select
                      id="perm-type"
                      className="form-select form-select-solid"
                      value={typeId || ''}
                      onChange={(e) => setTypeId(Number(e.target.value))}
                      required
                    >
                      <option value="">-- Seleccione --</option>
                      {types.map((t) => (
                        <option key={t.typeId} value={t.typeId}>
                          {t.description ?? `Tipo ${t.typeId}`}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="perm-father">
                      Padre
                    </label>
                    <select
                      id="perm-father"
                      className="form-select form-select-solid"
                      value={parent}
                      onChange={(e) => setParent(Number(e.target.value))}
                    >
                      <option value={0}>— Raíz —</option>
                      {parents
                        .filter((p) => p.permissionId !== permission?.permissionId)
                        .map((p) => (
                          <option key={p.permissionId} value={p.permissionId}>
                            {p.description || p.path || p.permissionId}
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="col-md-6">
                    <label className="form-label" htmlFor="perm-pos">
                      Posición
                    </label>
                    <input
                      id="perm-pos"
                      type="number"
                      min={0}
                      className="form-control form-control-solid"
                      value={position}
                      onChange={(e) => setPosition(Number(e.target.value))}
                    />
                  </div>
                  <div className="col-md-6 d-flex align-items-end">
                    <div className="form-check form-switch form-check-custom form-check-solid">
                      <input
                        className="form-check-input"
                        type="checkbox"
                        id="perm-active"
                        checked={active}
                        onChange={(e) => setActive(e.target.checked)}
                      />
                      <label className="form-check-label" htmlFor="perm-active">
                        Activo
                      </label>
                    </div>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'Guardando…' : 'Guardar'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
