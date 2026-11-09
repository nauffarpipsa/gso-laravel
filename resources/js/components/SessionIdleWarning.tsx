type SessionIdleWarningProps = {
  secondsLeft: number;
  onExtend: () => void;
  onLogout: () => void;
};

export function SessionIdleWarning({ secondsLeft, onExtend, onLogout }: SessionIdleWarningProps) {
  const tone = secondsLeft <= 5 ? 'text-danger fw-bold' : secondsLeft <= 10 ? 'text-warning' : 'text-danger';

  return (
    <div className="modal fade show d-block" tabIndex={-1} role="dialog" style={{ backgroundColor: 'rgba(0,0,0,.5)', zIndex: 11000 }}>
      <div className="modal-dialog modal-dialog-centered mw-400px">
        <div className="modal-content">
          <div className="modal-header border-0 pb-0">
            <h2 className="fw-bold text-warning mb-0">Sesión por expirar</h2>
          </div>
          <div className="modal-body text-center pt-3">
            <p className="mb-0">
              Su sesión expirará en <span className={`${tone} fs-3`}>{secondsLeft}</span> segundos.
              <br />
              ¿Desea extender su sesión?
            </p>
          </div>
          <div className="modal-footer border-0 justify-content-center pt-0">
            <button type="button" className="btn btn-success" onClick={onExtend}>
              Extender sesión
            </button>
            <button type="button" className="btn btn-danger" onClick={onLogout}>
              Cerrar sesión
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
