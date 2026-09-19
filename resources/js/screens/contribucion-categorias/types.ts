export type ContributionCategoryRow = {
  _rowId: string;
  _isNew: boolean;
  idItem: number;
  companySapCode: number;
  country: string;
  categoryCode: string;
  categoryCodeName: string;
  categoryContribution: number;
  companySapCodeBuyer: number;
};

export type ContributionCategoryPayload = {
  idItem: number;
  companySapCode: number;
  country: string;
  categoryCode: string;
  categoryCodeName: string;
  categoryContribution: number;
  companySapCodeBuyer: number;
};

export type ContributionCategoryFieldKey =
  | 'companySapCode'
  | 'country'
  | 'categoryCode'
  | 'categoryCodeName'
  | 'categoryContribution'
  | 'companySapCodeBuyer';

export const CONTRIBUTION_CATEGORY_FIELDS: ReadonlyArray<{
  key: ContributionCategoryFieldKey;
  label: string;
  required: boolean;
  number?: boolean;
  editable?: boolean;
}> = [
  { key: 'companySapCode', label: 'Código Compañía SAP', required: true, number: true },
  { key: 'country', label: 'País', required: true },
  { key: 'categoryCode', label: 'Código Categoría', required: true },
  { key: 'categoryCodeName', label: 'Nombre Categoría', required: false, editable: false },
  { key: 'categoryContribution', label: 'Contribución Categoría', required: true, number: true },
  { key: 'companySapCodeBuyer', label: 'Compañía SAP Compradora', required: true, number: true },
];

export const PERM = {
  download: 'btn_contribution_category_plantilla_excel',
  upload: 'btn_contribution_category_cargar_plantilla',
  add: 'btn_contribution_category_agregar_fila',
  delete: 'btn_contribution_category_eliminar',
  save: 'btn_contribution_category_guardar',
} as const;
