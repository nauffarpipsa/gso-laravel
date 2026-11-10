import type { ReactNode } from 'react';
import { KeenIcon } from './KeenIcon';

type ScreenModalProps = {
  title: ReactNode;
  size?: 'md' | 'lg' | 'xl';
  scrollable?: boolean;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
};

const DIALOG_SIZE: Record<NonNullable<ScreenModalProps['size']>, string> = {
  md: '',
  lg: ' modal-lg',
  xl: ' modal-xl',
};

export function ScreenModal({ title, size = 'md', scrollable = false, onClose, footer, children }: ScreenModalProps) {
  return (
    <div className="modal fade show d-block" tabIndex={-1} role="dialog" style={{ backgroundColor: 'rgba(0,0,0,.5)' }}>
      <div className={`modal-dialog modal-dialog-centered${scrollable ? ' modal-dialog-scrollable' : ''}${DIALOG_SIZE[size]}`}>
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
