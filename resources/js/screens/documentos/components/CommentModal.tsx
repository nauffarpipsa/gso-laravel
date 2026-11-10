import { ScreenModal } from '../../../components/ScreenModal';

type CommentModalProps = {
  mode: 'authorize' | 'refuse';
  comment: string;
  busy: boolean;
  error: string | null;
  onComment: (value: string) => void;
  onClose: () => void;
  onConfirm: () => void;
};

export function CommentModal({ mode, comment, busy, error, onComment, onClose, onConfirm }: CommentModalProps) {
  const isAuthorize = mode === 'authorize';

  return (
    <ScreenModal
      title={isAuthorize ? 'Autorizar Documento' : 'Rechazar Documento'}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose} disabled={busy}>
            Cancelar
          </button>
          <button type="button" className={isAuthorize ? 'btn btn-success' : 'btn btn-danger'} onClick={onConfirm} disabled={busy}>
            {isAuthorize ? 'Autorizar' : 'Rechazar'}
          </button>
        </>
      }
    >
      {error != null ? <div className="alert alert-danger">{error}</div> : null}
      <div className="mb-3">
        <label className={`form-label fw-bold ${isAuthorize ? '' : 'required'}`} htmlFor="comentario_documento">
          {isAuthorize ? 'Comentario de autorización:' : 'Comentario'}
        </label>
        <textarea
          id="comentario_documento"
          className="form-control"
          rows={isAuthorize ? 3 : 4}
          placeholder={isAuthorize ? undefined : 'Ingrese su comentario...'}
          value={comment}
          onChange={(e) => onComment(e.target.value)}
        />
      </div>
    </ScreenModal>
  );
}
