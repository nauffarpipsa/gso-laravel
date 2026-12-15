import { ScreenModal } from '../../../components/ScreenModal';
import type { ExcelPreviewRow } from '../lib/excelImport';

type ExcelPreviewModalProps = {
  rows: ExcelPreviewRow[];
  onApply: (ok: Extract<ExcelPreviewRow, { status: 'ok' }>[]) => void;
  onClose: () => void;
};

export function ExcelPreviewModal({ rows, onApply, onClose }: ExcelPreviewModalProps) {
  const ok = rows.filter((r): r is Extract<ExcelPreviewRow, { status: 'ok' }> => r.status === 'ok');
  const errors = rows.filter((r): r is Extract<ExcelPreviewRow, { status: 'error' }> => r.status === 'error');

  return (
    <ScreenModal
      title="Vista previa de carga Excel / CSV"
      size="xl"
      scrollable
      onClose={onClose}
      footer={
        <>
          <button type="button" className="btn btn-light" onClick={onClose}>
            Cancelar
          </button>
          <button type="button" className="btn btn-primary" disabled={ok.length === 0} onClick={() => onApply(ok)}>
            Aceptar y continuar ({ok.length})
          </button>
        </>
      }
    >
      <p className="text-muted fs-7">
        {ok.length} fila(s) válida(s)
        {errors.length > 0 ? ` · ${errors.length} con error (no se cargan)` : ''}.
        Los códigos repetidos ya vienen acumulados. Al aceptar se pasa a confirmar destino y almacén.
      </p>
      <div className="table-responsive">
        <table className="table table-row-dashed align-middle fs-7 gy-2 mb-0">
          <thead>
            <tr className="text-muted fw-bold text-uppercase">
              <th>Estado</th>
              <th>Código</th>
              <th>Descripción / mensaje</th>
              <th className="text-end">Cantidad</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, index) => (
              <tr key={`${row.productId}-${index}`}>
                <td>
                  <span className={`badge ${row.status === 'ok' ? 'badge-light-success' : 'badge-light-danger'}`}>
                    {row.status === 'ok' ? 'OK' : `Fila ${row.rowNum}`}
                  </span>
                </td>
                <td className="fw-semibold">{row.productId}</td>
                <td>{row.status === 'ok' ? `${row.productDescription} · ${row.message}` : row.message}</td>
                <td className="text-end">{row.status === 'ok' ? row.cantidad : row.cantidad}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ScreenModal>
  );
}
