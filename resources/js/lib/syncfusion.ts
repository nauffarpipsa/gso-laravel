import { L10n, registerLicense, setCulture } from '@syncfusion/ej2-base';

export function initSyncfusion(): void {
  const key = import.meta.env.VITE_SYNCFUSION_LICENSE;
  if (key) {
    registerLicense(key);
  }
  setCulture('es-ES');
  L10n.load({
    'es-ES': {
      grid: {
        EmptyRecord: 'No hay registros para mostrar',
      },
    },
  });
}
