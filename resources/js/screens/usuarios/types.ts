export type UserRoleLink = {
  appId: number;
  roleId: number;
  appName?: string;
  active?: boolean;
};

export type UserRow = {
  userId: number;
  roleId: number;
  roleName?: string;
  firstName: string;
  lastName: string;
  phone?: string;
  email?: string;
  buyerCode?: string;
  supplierCode?: string;
  status: boolean;
  idApplication?: number;
  IdApplication?: number;
  companyGroup?: string;
  userRoles?: UserRoleLink[];
};

export type UserApplication = {
  id?: number;
  IdApplication?: number;
  idApplication?: number;
  description?: string;
  name?: string;
};

export type UserCountry = {
  countryId: string;
  name?: string;
};

export type UserRoleOption = {
  roleId: number;
  description: string;
  companyGroup?: string;
  active?: boolean;
  idApplication?: number;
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

export type BranchRow = {
  branchId: number;
  description?: string;
  name?: string;
  code?: string;
};

export type UserCompanyLink = {
  userId: number;
  companyId: number;
  status?: boolean;
};

export type UserPermissionRecord = {
  permissionId: number;
  contryCode: string;
  active?: boolean;
};

export type UserSavePayload = {
  roleId: number;
  roleName?: string;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  buyerCode: string;
  supplierCode: string;
  status: boolean;
  idApplication: number;
  companyIds: number[];
  permissions: UserPermissionRecord[];
};

export const PERM = {
  add: 'btn_add_user',
  edit: 'btn_edit_user',
  toggleStatus: 'btn_user_toggle_status',
} as const;
