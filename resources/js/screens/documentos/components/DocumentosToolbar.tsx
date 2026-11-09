import { KeenIcon } from '../../../components/KeenIcon';
import type { DocumentosFilters } from '../hooks/useDocumentos';

type DocumentosToolbarProps = {
  filters: DocumentosFilters;
  loading: boolean;
  onChange: (patch: Partial<DocumentosFilters>) => void;
  onSearch: () => void;
};

export function DocumentosToolbar({ filters, loading, onChange, onSearch }: DocumentosToolbarProps) {
  return (
    <div className="card-header border-0 pt-6">
      <div className="card-title">
        <div className="d-flex align-items-center position-relative my-1">
          <KeenIcon className="ki-duotone ki-magnifier fs-3 position-absolute ms-4" paths={2} />
          <input
            type="text"
            className="form-control form-control-solid w-250px ps-12"
            placeholder="Buscar Documento..."
            value={filters.search}
            onChange={(e) => onChange({ search: e.target.value })}
          />
        </div>
      </div>
      <div className="card-toolbar">
        <div className="d-flex justify-content-end align-items-center flex-wrap gap-3">
          <div className="form-check form-check-custom form-check-solid">
            <input
              className="form-check-input"
              type="checkbox"
              id="all_countries"
              checked={filters.allCountries}
              onChange={(e) => onChange({ allCountries: e.target.checked })}
            />
            <label className="form-check-label" htmlFor="all_countries">
              Todas las sedes
            </label>
          </div>
          <input
            type="date"
            className="form-control form-control-solid w-150px"
            value={filters.dateInitial}
            onChange={(e) => onChange({ dateInitial: e.target.value })}
          />
          <input
            type="date"
            className="form-control form-control-solid w-150px"
            value={filters.dateEnd}
            onChange={(e) => onChange({ dateEnd: e.target.value })}
          />
          <div className="form-check form-check-custom form-check-solid">
            <input
              className="form-check-input"
              type="checkbox"
              id="solo_pendientes"
              checked={filters.onlyPending}
              onChange={(e) => onChange({ onlyPending: e.target.checked })}
            />
            <label className="form-check-label" htmlFor="solo_pendientes">
              Solo Pendientes
            </label>
          </div>
          <div className="d-flex align-items-center">
            <label className="me-2 mb-0" htmlFor="registros_por_pagina">
              Registros:
            </label>
            <input
              id="registros_por_pagina"
              type="number"
              className="form-control form-control-solid"
              style={{ width: 80 }}
              min={1}
              max={2000}
              value={filters.limit}
              onChange={(e) => onChange({ limit: Number(e.target.value) || 1 })}
            />
          </div>
          <button type="button" className="btn btn-light-primary" onClick={onSearch} disabled={loading}>
            <KeenIcon className="ki-duotone ki-magnifier fs-2" paths={2} />
            Buscar
          </button>
        </div>
      </div>
    </div>
  );
}
