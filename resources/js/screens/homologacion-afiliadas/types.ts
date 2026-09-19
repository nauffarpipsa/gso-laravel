export type AffiliateRow = {
  _rowId: string;
  _isNew: boolean;
  id: number;
  providerCompanyId: number;
  providerItemId: string;
  buyerCompanyId: number;
  buyerItemId: string;
  buyerItemDescription: string;
  isActive: boolean;
};

export type AffiliatePayload = {
  id: number;
  providerCompanyId: number;
  providerItemId: string;
  buyerCompanyId: number;
  buyerItemId: string;
  buyerItemDescription: string;
  isActive: boolean;
};

export type AffiliateFieldKey =
  | 'providerCompanyId'
  | 'providerItemId'
  | 'buyerCompanyId'
  | 'buyerItemId'
  | 'buyerItemDescription'
  | 'isActive';

export const AFFILIATE_FIELDS: ReadonlyArray<{
  key: AffiliateFieldKey;
  label: string;
  required: boolean;
  number?: boolean;
  boolean?: boolean;
}> = [
  { key: 'providerCompanyId', label: 'Compañía Proveedora', required: true, number: true },
  { key: 'providerItemId', label: 'Ítem Proveedor', required: true },
  { key: 'buyerCompanyId', label: 'Compañía Compradora', required: true, number: true },
  { key: 'buyerItemId', label: 'Ítem Comprador', required: true },
  { key: 'buyerItemDescription', label: 'Descripción Ítem Comprador', required: false },
  { key: 'isActive', label: 'Activo', required: false, boolean: true },
];

export const PERM = {
  download: 'btn_affiliate_homologation_plantilla_excel',
  upload: 'btn_affiliate_homologation_cargar_plantilla',
  add: 'btn_affiliate_homologation_agregar_fila',
  delete: 'btn_affiliate_homologation_eliminar',
  save: 'btn_affiliate_homologation_guardar',
} as const;
