export type ContributionRow = {
  _rowId: string;
  _isNew: boolean;
  idItem: number;
  companySapCode: number;
  country: string;
  productCode: string;
  productCodeName: string;
  productContribution: number;
  companySapCodeBuyer: number;
};

export type ContributionPayload = {
  idItem: number;
  companySapCode: number;
  country: string;
  productCode: string;
  productCodeName: string;
  productContribution: number;
  companySapCodeBuyer: number;
};

export type ContributionFieldKey =
  | 'companySapCode'
  | 'country'
  | 'productCode'
  | 'productCodeName'
  | 'productContribution'
  | 'companySapCodeBuyer';

export const CONTRIBUTION_FIELDS: ReadonlyArray<{
  key: ContributionFieldKey;
  label: string;
  required: boolean;
  number?: boolean;
  editable?: boolean;
}> = [
  { key: 'companySapCode', label: 'Código Compañía SAP', required: true, number: true },
  { key: 'country', label: 'País', required: true },
  { key: 'productCode', label: 'Código Producto', required: true },
  { key: 'productCodeName', label: 'Nombre Producto', required: false, editable: false },
  { key: 'productContribution', label: 'Contribución Producto', required: true, number: true },
  { key: 'companySapCodeBuyer', label: 'Compañía SAP Compradora', required: true, number: true },
];

export const PERM = {
  download: 'btn_contribution_product_plantilla_excel',
  upload: 'btn_contribution_product_cargar_plantilla',
  add: 'btn_contribution_product_agregar_fila',
  delete: 'btn_contribution_product_eliminar',
  save: 'btn_contribution_product_guardar',
} as const;
