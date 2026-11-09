import { useEffect, useId, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { AffiliatePayload } from '../types';
import { AFFILIATE_FIELDS } from '../types';
import { toBoolean, toNumber } from '../lib/rowModel';

type Props = {
  open: boolean;
  rows: AffiliatePayload[];
  saving: boolean;
  onClose: () => void;
  onConfirm: (rows: AffiliatePayload[]) => Promise<void>;
};

export function ExcelPreviewModal({ open, rows, saving, onClose, onConfirm }: Props) {
  const titleId = useId();
  const [draft, setDraft] = useState<AffiliatePayload[]>([]);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setDraft(rows);
      setError('');
    }
  }, [open, rows]);

  if (!open) {
    return null;
  }

  function updateCell(index: number, key: keyof AffiliatePayload, value: string): void {
    setDraft((prev) =>
      prev.map((row, i) => {
        if (i !== index) {
          return row;
        }
        if (key === 'isActive') {
          return { ...row, isActive: toBoolean(value) };
        }
        if (key === 'id') {
          const n = Number(value);
          return { ...row, id: Number.isFinite(n) && n > 0 ? n : 0 };
        }
        if (key === 'providerCompanyId' || key === 'buyerCompanyId') {
          return { ...row, [key]: toNumber(value) };
        }
        return { ...row, [key]: value };
      }),
    );
  }

  function removeRow(index: number): void {
    setDraft((prev) => prev.filter((_, i) => i !== index));
  }

  async function submit(e: FormEvent): Promise<void> {
    e.preventDefault();
    const valid = draft.filter(
      (r) =>
        toNumber(r.providerCompanyId) > 0 &&
        String(r.providerItemId).trim() !== '' &&
        toNumber(r.buyerCompanyId) > 0 &&
        String(r.buyerItemId).trim() !== '',
    );
    if (valid.length === 0) {
      setError('No hay filas válidas para importar.');
      return;
    }
    setError('');
    try {
      await onConfirm(valid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo importar.');
    }
  }

  return createPortal(
    <>
      <div className="modal-backdrop fade show" onClick={onClose} />
      <div className="modal fade show d-block" tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}>
        <div className="modal-dialog modal-dialog-centered modal-xl">
          <div className="modal-content">
            <form onSubmit={(e) => void submit(e)}>
              <div className="modal-header">
                <h3 className="modal-title" id={titleId}>
                  Vista previa de plantilla
                </h3>
                <button type="button" className="btn-close" aria-label="Cerrar" onClick={onClose} />
              </div>
              <div className="modal-body">
                {error ? <div className="alert alert-danger">{error}</div> : null}
                <p className="text-muted mb-2">
                  {draft.length} fila(s) leídas. Edite o quite filas antes de confirmar.
                </p>
                <div className="alert alert-info py-2">
                  <strong>ID Registro vacío</strong> = alta (Create). <strong>ID existente</strong> = actualización
                  (Update). Si pone un ID que no existe en el sistema, se creará como nuevo.
                </div>
                <div className="table-responsive" style={{ maxHeight: '50vh' }}>
                  <table className="table table-row-bordered table-row-gray-100 align-middle gs-0 gy-2">
                    <thead>
                      <tr className="fw-bold text-muted">
                        {AFFILIATE_FIELDS.map((f) => (
                          <th key={f.key}>{f.label}</th>
                        ))}
                        <th>ID</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {draft.map((row, index) => (
                        <tr key={`${row.id}-${index}`}>
                          {AFFILIATE_FIELDS.map((f) => (
                            <td key={f.key}>
                              {f.boolean ? (
                                <select
                                  className="form-select form-select-sm"
                                  value={row.isActive ? '1' : '0'}
                                  onChange={(e) => updateCell(index, 'isActive', e.target.value)}
                                >
                                  <option value="1">Sí</option>
                                  <option value="0">No</option>
                                </select>
                              ) : (
                                <input
                                  className="form-control form-control-sm"
                                  value={String(row[f.key] ?? '')}
                                  onChange={(e) => updateCell(index, f.key, e.target.value)}
                                />
                              )}
                            </td>
                          ))}
                          <td>
                            <input
                              className="form-control form-control-sm"
                              value={row.id > 0 ? row.id : ''}
                              onChange={(e) => updateCell(index, 'id', e.target.value)}
                            />
                          </td>
                          <td>
                            <button type="button" className="btn btn-sm btn-light-danger" onClick={() => removeRow(index)}>
                              Quitar
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-light" onClick={onClose} disabled={saving}>
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving || draft.length === 0}>
                  {saving ? 'Importando…' : 'Confirmar importación'}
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
