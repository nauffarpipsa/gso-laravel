import type { DestinoState } from '../hooks/useDestino';
import type { IntercompanyConfig } from '../lib/types';

type DestinoFormProps = {
  config: IntercompanyConfig;
  destino: DestinoState;
  mostrarGrupo: boolean;
  disabled?: boolean;
};

export function DestinoForm({ config, destino, mostrarGrupo, disabled = false }: DestinoFormProps) {
  const d = destino.destino;
  const companias = destino.companias;

  return (
    <div className="row g-4 align-items-end">
      <div className="col-md-4">
        <label className="form-label fw-semibold mb-1">Compañía solicitante</label>
        <input
          type="text"
          className="form-control form-control-solid form-control-sm"
          value={destino.contexto?.solicitante.companyName ?? 'Cargando…'}
          readOnly
        />
      </div>
      {mostrarGrupo ? (
        <div className="col-md-4">
          <label htmlFor="ic-grupo" className="form-label fw-semibold mb-1">
            Grupo de compañías
          </label>
          <select
            id="ic-grupo"
            className="form-select form-select-solid form-select-sm"
            value={destino.grupo}
            disabled={disabled}
            onChange={(e) => destino.setGrupo(e.target.value)}
          >
            <option value="">Grupo de sesión</option>
            <option value="PI">PI</option>
            <option value="DW">DW</option>
          </select>
        </div>
      ) : null}
      <div className="col-md-4">
        <label htmlFor="ic-proveedor" className="form-label fw-semibold required mb-1">
          Compañía proveedora
        </label>
        <select
          id="ic-proveedor"
          className="form-select form-select-solid form-select-sm"
          value={d.proveedor ?? ''}
          disabled={disabled || companias === null}
          onChange={(e) => destino.setDestino({ proveedor: e.target.value === '' ? null : Number(e.target.value) })}
        >
          <option value="">{companias === null ? 'Cargando compañías…' : 'Seleccione…'}</option>
          {(companias ?? []).map((c) => (
            <option key={c.companyId} value={c.companyId}>
              {c.companyName} ({c.companyId})
            </option>
          ))}
        </select>
      </div>
      <div className="col-md-4">
        <label className="form-label fw-semibold required mb-1">Unidad de venta</label>
        <input
          type="text"
          className="form-control form-control-solid form-control-sm"
          value={
            destino.unidadVenta === null
              ? d.proveedor === null
                ? '—'
                : 'Sin unidad de venta'
              : `${destino.unidadVenta.saleSapCode} — ${destino.unidadVenta.saleDescription}`
          }
          readOnly
          title="La resuelve el BFF según la proveedora; no se envía desde el navegador"
        />
      </div>
      <div className="col-md-4">
        <label htmlFor="ic-almacen" className={`form-label fw-semibold mb-1${destino.requiereAlmacen ? ' required' : ''}`}>
          Almacén destino
        </label>
        <select
          id="ic-almacen"
          className="form-select form-select-solid form-select-sm"
          value={d.headSapcode}
          disabled={disabled}
          onChange={(e) => destino.setDestino({ headSapcode: e.target.value })}
        >
          <option value="">Seleccione…</option>
          {destino.sedes.map((s) => (
            <option key={s.sapCode} value={s.sapCode}>
              {s.sapCode} — {s.description}
            </option>
          ))}
        </select>
      </div>
      <div className="col-md-4">
        <label htmlFor="ic-moneda" className="form-label fw-semibold required mb-1">
          Moneda
        </label>
        <select
          id="ic-moneda"
          className="form-select form-select-solid form-select-sm"
          value={d.currency}
          disabled={disabled}
          onChange={(e) => destino.setDestino({ currency: e.target.value })}
        >
          {config.currencies.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
