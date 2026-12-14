export type ContributionCompanyRow = {
  _rowId: string;
  _isNew: boolean;
  idCompany: number;
  companySapCode: number;
  companyName: string;
  country: string;
  companyContribution: number;
  companySapCodeBuyer: number;
  companyNameBuyer: string;
};

export type ContributionCompanyPayload = {
  idCompany: number;
  companySapCode: number;
  companyName: string;
  country: string;
  companyContribution: number;
  companySapCodeBuyer: number;
  companyNameBuyer: string;
};

export type ContributionCompanyFieldKey =
  | 'companySapCode'
  | 'companyName'
  | 'country'
  | 'companyContribution'
  | 'companySapCodeBuyer'
  | 'companyNameBuyer';

export const CONTRIBUTION_COMPANY_FIELDS: ReadonlyArray<{
  key: ContributionCompanyFieldKey;
  label: string;
  required: boolean;
  number?: boolean;
  editable?: boolean;
}> = [
  { key: 'companySapCode', label: 'Código Compañía SAP', required: true, number: true },
  { key: 'companyName', label: 'Nombre Sociedad', required: false, editable: false },
  { key: 'country', label: 'País', required: true },
  { key: 'companyContribution', label: 'Contribución Sociedad', required: true, number: true },
  { key: 'companySapCodeBuyer', label: 'Compañía SAP Compradora', required: true, number: true },
  { key: 'companyNameBuyer', label: 'Nombre Sociedad Compradora', required: false, editable: false },
];

export const PERM = {
  download: 'btn_contribution_company_plantilla_excel',
  upload: 'btn_contribution_company_cargar_plantilla',
  add: 'btn_contribution_company_agregar_fila',
  delete: 'btn_contribution_company_eliminar',
  save: 'btn_contribution_company_guardar',
} as const;
