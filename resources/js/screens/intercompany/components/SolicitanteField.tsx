import { useAuthStore } from '../../../stores/auth';

type Props = {
  compact?: boolean;
  title?: string;
};

/** sapCode de login (`session.companyCode`); no espera el catálogo intercompany. */
export function SolicitanteField({ compact = false, title }: Props) {
  const companyCode = useAuthStore((s) => s.session?.companyCode ?? '');

  return (
    <>
      <label className={`form-label fw-semibold${compact ? ' mb-1' : ''}`}>Compañía solicitante</label>
      <input
        type="text"
        className={`form-control form-control-solid${compact ? ' form-control-sm' : ''}`}
        value={companyCode}
        title={title ?? companyCode}
        readOnly
      />
    </>
  );
}
