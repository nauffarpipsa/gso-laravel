import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';

type Props = {
  open: boolean;
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  busy?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmQuestionModal({
  open,
  title = 'Advertencia',
  message,
  confirmLabel = 'Sí, eliminar',
  cancelLabel = 'Cancelar',
  busy = false,
  onConfirm,
  onClose,
}: Props) {
  const titleId = useId();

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

  return createPortal(
    <>
      <div
        className="modal-backdrop fade show"
        onClick={() => {
          if (!busy) {
            onClose();
          }
        }}
      />
      <div
        className="modal fade show d-block"
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <div className="modal-dialog modal-dialog-centered mw-450px">
          <div className="modal-content">
            <div className="modal-header border-0 pb-0">
              <h3 className="modal-title text-warning" id={titleId}>
                {title}
              </h3>
              <button
                type="button"
                className="btn-close"
                aria-label="Cerrar"
                disabled={busy}
                onClick={onClose}
              />
            </div>
            <div className="modal-body pt-4">
              <div className="d-flex align-items-start gap-4">
                <span className="symbol symbol-50px">
                  <span className="symbol-label bg-light-warning">
                    <i className="ki-duotone ki-information-5 fs-2x text-warning">
                      <span className="path1" />
                      <span className="path2" />
                      <span className="path3" />
                    </i>
                  </span>
                </span>
                <p className="mb-0 fs-6 text-gray-800">{message}</p>
              </div>
            </div>
            <div className="modal-footer border-0 pt-0">
              <button type="button" className="btn btn-light" disabled={busy} onClick={onClose}>
                {cancelLabel}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={busy}
                onClick={onConfirm}
              >
                {busy ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
                    Eliminando…
                  </>
                ) : (
                  confirmLabel
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </>,
    document.body,
  );
}
