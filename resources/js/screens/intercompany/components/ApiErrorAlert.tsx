import { KeenIcon } from '../../../components/KeenIcon';
import { isRetryableApiError } from '../../../lib/apiError';

type Props = {
  message: string | null;
  onRetry?: () => void;
  className?: string;
};

/** Alerta de error; si el BFF no alcanzó la API intercompany, Recargar a la derecha. */
export function ApiErrorAlert({ message, onRetry, className = '' }: Props) {
  if (message === null) {
    return null;
  }

  const canRetry = onRetry !== undefined && isRetryableApiError(message);

  return (
    <div className={`alert alert-danger d-flex align-items-center justify-content-between gap-3 py-3 ${className}`.trim()}>
      <span>{message}</span>
      {canRetry ? (
        <button type="button" className="btn btn-sm btn-light-danger flex-shrink-0" onClick={onRetry}>
          <KeenIcon className="ki-duotone ki-arrows-circle fs-3" paths={2} />
          Recargar
        </button>
      ) : null}
    </div>
  );
}
