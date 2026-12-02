export type MenuNode = {
  label: string;
  items?: MenuNode[];
  route?: string;
  path?: string;
  href?: string;
  routerLink?: string;
};

export type CanonicalSession = {
  user: Record<string, unknown>;
  menu: MenuNode[];
  permissions: Record<string, unknown>[];
  userName: string;
  employeeCode: unknown;
  department: unknown;
  email: unknown;
  company: string;
  country: string;
  companyCode: string;
  companyNumber: string;
  applicationId: string;
  currency: string;
  countryName: string;
  permissionById: Record<string, unknown>;
  permissionButtonsByFatherId: Record<string, unknown[]>;
  permissionPathActive: Record<string, boolean>;
};

export type TenantBranding = {
  title?: string;
  hero_class?: string;
  logo_asset?: string;
  menu_logo_asset?: string;
};

export type CompanyOption = {
  id: string;
  companyGroup?: string;
  name: string;
  authContract?: string;
  apiCode?: string;
  branding: TenantBranding;
};

export type TenantPayload = {
  id: string;
  name: string;
  authContract: string;
  apiCode?: string;
  branding: TenantBranding;
  features: Record<string, boolean>;
  companies?: CompanyOption[];
};

export type CatalogEntry = {
  sapCode: string;
  countryId: string;
  applicationId: string;
  companyProductId: string;
  currency: string;
  countryName: string;
  label: string;
};
