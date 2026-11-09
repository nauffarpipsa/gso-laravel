import type { ReactNode } from 'react';
import { KeenIcon } from '../../../components/KeenIcon';

type ScreenModalProps = {
  title: string;
  size?: 'md' | 'xl';
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
};

export function ScreenModal({ title, size = 'md', onClose, footer, children }: ScreenModalProps) {
  const dialogClass = size === 'xl' ? 'modal-dialog modal-dialog-centered modal-xl' : 'modal-dialog modal-dialog-centered';

  return (
    <div className="modal fade show d-block" tabIndex={-1} role="dialog" style={{ backgroundColor: 'rgba(0,0,0,.5)' }}>
      <div className={dialogClass}>
        <div className="modal-content">
          <div className="modal-header">
            <h2 className="fw-bold">{title}</h2>
            <button type="button" className="btn btn-icon btn-sm btn-active-light-primary ms-2" onClick={onClose} aria-label="Close">
              <KeenIcon className="ki-duotone ki-cross fs-2" paths={2} />
            </button>
          </div>
          <div className="modal-body">{children}</div>
          {footer != null ? <div className="modal-footer">{footer}</div> : null}
        </div>
      </div>
    </div>
  );
}
