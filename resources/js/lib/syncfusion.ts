import { L10n, registerLicense, setCulture } from '@syncfusion/ej2-base';

import '@syncfusion/ej2-base/styles/bootstrap5.css';
import '@syncfusion/ej2-buttons/styles/bootstrap5.css';
import '@syncfusion/ej2-calendars/styles/bootstrap5.css';
import '@syncfusion/ej2-dropdowns/styles/bootstrap5.css';
import '@syncfusion/ej2-grids/styles/bootstrap5.css';
import '@syncfusion/ej2-inputs/styles/bootstrap5.css';
import '@syncfusion/ej2-lists/styles/bootstrap5.css';
import '@syncfusion/ej2-navigations/styles/bootstrap5.css';
import '@syncfusion/ej2-popups/styles/bootstrap5.css';
import '@syncfusion/ej2-splitbuttons/styles/bootstrap5.css';

const license = import.meta.env.VITE_SYNCFUSION_LICENSE ?? '';
if (license !== '') {
  registerLicense(license);
}

export function initSyncfusion(): void {
  if (license !== '') {
    registerLicense(license);
  }
  setCulture('es-ES');
  L10n.load({
    'es-ES': {
      grid: {
        EmptyRecord: 'No hay registros para mostrar',
        Item: 'registro',
        Items: 'registros',
        FilterButton: 'Filtrar',
        ClearButton: 'Limpiar',
        Search: 'Buscar',
        Filter: 'Filtrar',
        ExcelFilter: 'Filtro Excel',
        Matchs: 'Coincidencias',
        GroupDropArea: 'Arrastre una columna aquí para agrupar',
        UnGroup: 'Desagrupar',
        Page: 'Página',
        Pages: 'Páginas',
        Of: 'de',
        FirstPage: 'Primera página',
        LastPage: 'Última página',
        PreviousPage: 'Página anterior',
        NextPage: 'Página siguiente',
        PagerDropDown: 'Registros por página',
        PagerAllDropDown: 'Registros',
        CurrentPageInfo: '{0} de {1} páginas',
        TotalItemsInfo: '({0} registros)',
        All: 'Todos',
      },
      pager: {
        currentPageInfo: '{0} de {1} páginas',
        totalItemsInfo: '({0} registros)',
        firstPageTooltip: 'Primera página',
        lastPageTooltip: 'Última página',
        nextPageTooltip: 'Página siguiente',
        previousPageTooltip: 'Página anterior',
        pagerDropDown: 'Registros por página',
      },
    },
  });
}
