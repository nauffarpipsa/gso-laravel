type BusyOverlayProps = {
  title: string;
};

export function BusyOverlay({ title }: BusyOverlayProps) {
  return (
    <div
      className="position-fixed top-0 start-0 w-100 h-100 d-flex flex-column align-items-center justify-content-center"
      style={{ backgroundColor: 'rgba(0,0,0,.45)', zIndex: 1080 }}
      role="status"
    >
      <span className="spinner-border text-white mb-4" style={{ width: '3rem', height: '3rem' }} aria-hidden="true"></span>
      <div className="text-white fw-bold fs-4 text-center px-5">{title}…</div>
      <div className="text-white opacity-75 fs-7 mt-2">No cierre ni recargue la página.</div>
    </div>
  );
}
