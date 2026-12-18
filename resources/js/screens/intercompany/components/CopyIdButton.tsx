import { useEffect, useRef, useState } from 'react';
import { KeenIcon } from '../../../components/KeenIcon';

type CopyIdButtonProps = {
  id: string;
  className?: string;
};

type CopyState = 'idle' | 'copied' | 'failed';

/** `navigator.clipboard` solo existe en HTTPS/localhost; el server de test va por HTTP (IP:puerto). */
function copyWithSelection(text: string): boolean {
  const area = document.createElement('textarea');
  area.value = text;
  area.setAttribute('readonly', '');
  area.style.position = 'fixed';
  area.style.top = '0';
  area.style.left = '0';
  area.style.opacity = '0';
  document.body.appendChild(area);
  area.select();
  try {
    return document.execCommand('copy');
  } finally {
    document.body.removeChild(area);
  }
}

async function copyText(text: string): Promise<boolean> {
  if (window.isSecureContext && navigator.clipboard !== undefined) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return copyWithSelection(text);
    }
  }

  return copyWithSelection(text);
}

export function CopyIdButton({ id, className = 'btn btn-icon btn-sm btn-active-light-primary' }: CopyIdButtonProps) {
  const [state, setState] = useState<CopyState>('idle');
  const timer = useRef(0);

  useEffect(() => {
    return () => window.clearTimeout(timer.current);
  }, []);

  if (id.trim() === '' || id === '0') {
    return null;
  }

  function copy() {
    void copyText(id).then((ok) => {
      setState(ok ? 'copied' : 'failed');
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setState('idle'), 1_600);
    });
  }

  const label = state === 'copied' ? 'Copiado' : state === 'failed' ? `No se pudo copiar ${id}` : `Copiar ${id}`;
  const icon = state === 'copied' ? 'ki-check' : state === 'failed' ? 'ki-cross' : 'ki-copy';

  return (
    <button type="button" className={className} title={label} aria-label={label} onClick={copy}>
      <KeenIcon className={`ki-duotone ${icon} fs-2`} paths={2} />
    </button>
  );
}
