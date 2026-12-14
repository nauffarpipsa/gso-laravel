import { useEffect, useId, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import type { ContributionCompanyPayload } from '../types';
import { CONTRIBUTION_COMPANY_FIELDS } from '../types';
import { toNumber } from '../lib/rowModel';

type Props = {
  open: boolean;
  rows: ContributionCompanyPayload[];
  saving: boolean;
  onClose: () => void;
  onConfirm: (rows: ContributionCompanyPayload[]) => Promise<void>;
};

const PREVIEW_FIELDS = CONTRIBUTION_COMPANY_FIELDS.filter((field) => field.key !== 'companyNameBuyer');

const NUMBER_KEYS = new Set<keyof ContributionCompanyPayload>([
  'idCompany',
  'companySapCode',
  'companyContribution',
  'companySapCodeBuyer',
]);

export function ExcelPreviewModal({ open, rows, saving, onClose, onConfirm }: Props) {
  const titleId = useId();
  const [draft, setDraft] = useState<ContributionCompanyPayload[]>([]);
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

  function updateCell(index: number, key: keyof ContributionCompanyPayload, value: string): void {
    setDraft((prev) =>
      prev.map((row, i) => {
        if (i !== index) {
          return row;
        }
        if (NUMBER_KEYS.has(key)) {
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
        toNumber(r.companySapCode) > 0 &&
        String(r.country).trim() !== '' &&
        toNumber(r.companySapCodeBuyer) > 0,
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
                <p className="text-muted mb-2">{draft.length} fila(s) leídas.</p>
                <div className="alert alert-info py-2">
                  <strong>ID Registro vacío</strong> = alta. <strong>ID existente</strong> = actualización. ID
                  inexistente se crea como nuevo. El nombre de sociedad lo resuelve el servicio y no se modifica en
                  una actualización.
                </div>
                <div className="table-responsive" style={{ maxHeight: '50vh' }}>
                  <table className="table table-row-bordered align-middle gs-0 gy-2">
                    <thead>
                      <tr className="fw-bold text-muted">
                        {PREVIEW_FIELDS.map((f) => (
                          <th key={f.key}>{f.label}</th>
                        ))}
                        <th>ID</th>
                        <th />
                      </tr>
                    </thead>
                    <tbody>
                      {draft.map((row, index) => (
                        <tr key={`${row.idCompany}-${index}`}>
                          {PREVIEW_FIELDS.map((f) => (
                            <td key={f.key}>
                              <input
                                className="form-control form-control-sm"
                                value={String(row[f.key] ?? '')}
                                onChange={(e) => updateCell(index, f.key, e.target.value)}
                                readOnly={f.editable === false}
                              />
                            </td>
                          ))}
                          <td>
                            <input
                              className="form-control form-control-sm"
                              value={row.idCompany > 0 ? row.idCompany : ''}
                              onChange={(e) => updateCell(index, 'idCompany', e.target.value)}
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
