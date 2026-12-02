import type { ReactNode } from 'react';

type WizardPasosProps = {
  paso: 1 | 2;
  paso1: ReactNode;
  paso2: ReactNode;
};

/** Paso 1 sale a la izquierda y el 2 entra desde la derecha (y al revés al volver). */
export function WizardPasos({ paso, paso1, paso2 }: WizardPasosProps) {
  return (
    <div className="ic-pasos">
      <div className={`ic-paso${paso === 1 ? ' is-current' : ' is-behind'}`}>{paso1}</div>
      <div className={`ic-paso${paso === 2 ? ' is-current' : ' is-ahead'}`}>{paso2}</div>
    </div>
  );
}
