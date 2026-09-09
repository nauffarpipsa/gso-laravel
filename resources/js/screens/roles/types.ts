export type RoleRow = {
  roleId: number;
  description: string;
  companyGroup?: string;
  active: boolean;
};

export type RoleApplication = {
  id?: number;
  IdApplication?: number;
  idApplication?: number;
  description?: string;
  name?: string;
};

export type RoleCountry = {
  countryId: string;
  name?: string;
};

export type TypePermission = {
  typeId: number;
  description?: string;
};

export type PermissionNode = {
  permissionId: number;
  path?: string;
  description?: string;
  icon?: string;
  fatherId?: number;
  typeId?: number;
  active?: boolean;
  position?: number;
  children?: PermissionNode[];
  key?: string;
  data?: string;
  label?: string;
};

export type RoleDetailItem = {
  permissionId: number;
  key: string;
  data: string;
  label: string;
  icon: string;
  expanded: boolean;
  fatherId: number;
  typeId: number;
  active: boolean;
  roleId: number;
  positionId: number;
  contryCode: string;
  children: [];
};

export type RoleDetail = {
  roleId: number;
  description: string;
  active: boolean;
  companyGroup?: string;
  detail?: PermissionNode[] | number[];
};

export type PermissionPayload = {
  permissionId?: number;
  path: string;
  description: string;
  icon?: string;
  fatherId: number;
  typeId: number;
  active: boolean;
  position: number;
  contryCode: string;
};

export type RoleSavePayload = {
  roleId?: number;
  description: string;
  active: boolean;
  idApplication: number;
  companyGroup: string;
  detail: RoleDetailItem[];
};
