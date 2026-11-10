import { KeenIcon } from './KeenIcon';
import { usePdfBlob } from '../hooks/usePdfBlob';

type PdfViewerModalProps = {
  /** Endpoint del BFF relativo a `/api` que devuelve el PDF. */
  src: string;
  params?: Record<string, string>;
  fileName: string;
  title?: string;
  onClose: () => void;
};

export function PdfViewerModal({ src, params, fileName, title = 'Vista del PDF', onClose }: PdfViewerModalProps) {
  const pdf = usePdfBlob(src, params);

  return (
    <div className="modal fade show d-block" tabIndex={-1} role="dialog" style={{ backgroundColor: 'rgba(0,0,0,.5)', zIndex: 1060 }}>
      <div className="modal-dialog" role="document" style={{ maxWidth: '95%', width: '95%', margin: '20px auto' }}>
        <div className="modal-content" style={{ height: '90vh' }}>
          <div className="modal-header">
            <h5 className="modal-title">{title}</h5>
            <div className="d-flex align-items-center gap-2">
              {pdf.status === 'ready' ? (
                <>
                  <a className="btn btn-sm btn-light-primary" href={pdf.url} target="_blank" rel="noopener noreferrer">
                    Abrir en pestaña
                  </a>
                  <a className="btn btn-sm btn-light" href={pdf.url} download={fileName}>
                    Descargar
                  </a>
                </>
              ) : null}
              <button type="button" className="btn btn-icon btn-sm btn-active-light-primary ms-2" onClick={onClose} aria-label="Close">
                <KeenIcon className="ki-duotone ki-cross fs-2" paths={2} />
              </button>
            </div>
          </div>
          <div className="modal-body p-0" style={{ height: 'calc(90vh - 120px)' }}>
            {pdf.status === 'loading' ? (
              <div className="d-flex h-100 align-items-center justify-content-center text-gray-600">Cargando PDF…</div>
            ) : null}
            {pdf.status === 'error' ? (
              <div className="d-flex h-100 align-items-center justify-content-center text-danger" role="alert">
                {pdf.message}
              </div>
            ) : null}
            {pdf.status === 'ready' ? (
              <iframe src={pdf.url} title={title} width="100%" height="100%" style={{ border: 'none' }} allow="fullscreen" />
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
