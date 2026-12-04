import { useEffect, useRef, useState } from 'react';
import { KeenIcon } from '../../../components/KeenIcon';

type CopyIdButtonProps = {
  id: string;
  className?: string;
};

export function CopyIdButton({ id, className = 'btn btn-icon btn-sm btn-active-light-primary' }: CopyIdButtonProps) {
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);

  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);

  if (id.trim() === '' || id === '0') {
    return null;
  }

  function copy() {
    void navigator.clipboard.writeText(id).then(() => {
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), 1_600);
    });
  }

  return (
    <button
      type="button"
      className={className}
      title={copied ? 'Copiado' : `Copiar ${id}`}
      aria-label={copied ? 'Copiado' : `Copiar ${id}`}
      onClick={copy}
    >
      <KeenIcon className={`ki-duotone ${copied ? 'ki-check' : 'ki-copy'} fs-2`} paths={2} />
    </button>
  );
}
