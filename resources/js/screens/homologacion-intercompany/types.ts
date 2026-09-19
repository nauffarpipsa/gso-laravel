export type MappingRow = {
  _rowId: string;
  _isNew: boolean;
  mappingId: number;
  newCompanyId: string;
  oldCompanyId: string;
  newCode: string;
  oldCode: string;
  newDescription: string;
  oldDescription: string;
  isActive: boolean;
};

export type MappingPayload = {
  mappingId: number;
  newCompanyId: string;
  oldCompanyId: string;
  newCode: string;
  oldCode: string;
  newDescription: string;
  oldDescription: string;
  isActive: boolean;
};

export type MappingFieldKey =
  | 'newCompanyId'
  | 'oldCompanyId'
  | 'newCode'
  | 'oldCode'
  | 'newDescription'
  | 'oldDescription'
  | 'isActive';

export const MAPPING_FIELDS: ReadonlyArray<{
  key: MappingFieldKey;
  label: string;
  required: boolean;
  boolean?: boolean;
}> = [
  { key: 'newCompanyId', label: 'Compañía Nueva', required: true },
  { key: 'oldCompanyId', label: 'Compañía Anterior', required: true },
  { key: 'newCode', label: 'Código Nuevo', required: true },
  { key: 'oldCode', label: 'Código Anterior', required: true },
  { key: 'newDescription', label: 'Descripción Nueva', required: false },
  { key: 'oldDescription', label: 'Descripción Anterior', required: false },
  { key: 'isActive', label: 'Activo', required: false, boolean: true },
];

export const PERM = {
  download: 'btn_intercompany_homologation_plantilla_excel',
  upload: 'btn_intercompany_homologation_cargar_plantilla',
  add: 'btn_intercompany_homologation_agregar_fila',
  delete: 'btn_intercompany_homologation_eliminar',
  save: 'btn_intercompany_homologation_guardar',
} as const;
