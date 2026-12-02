type CompanyBranding = {
  id: string;
  displayName: string;
  heroAsset: string;
  menuLogoAsset: string;
};

const PIPSA: CompanyBranding = {
  id: 'pipsa',
  displayName: 'Procesadora Indrustrial de Plasticos',
  heroAsset: 'media/logos/companies/pipsa/login.jpg',
  menuLogoAsset: 'media/logos/companies/pipsa/menu.svg',
};

const NAUFFAR: CompanyBranding = {
  id: 'nauffar',
  displayName: 'Nauffar Germany Doors And Windows',
  heroAsset: 'media/logos/companies/nauffar/login.png',
  menuLogoAsset: 'media/logos/companies/nauffar/menu.jpg',
};

const PIMFG: CompanyBranding = {
  id: 'PIMFG',
  displayName: 'Pipsa MFG',
  heroAsset: 'media/logos/companies/pimfg/login.png',
  menuLogoAsset: 'media/logos/companies/pimfg/menu.svg',
};

const COMPANY_BRANDING: Record<string, CompanyBranding> = {
  pipsa: PIPSA,
  pi: PIPSA,
  nauffar: NAUFFAR,
  dw: NAUFFAR,
  pimfg: PIMFG,
};

const DEFAULT_BRANDING: CompanyBranding = {
  id: '',
  displayName: 'GSO',
  heroAsset: 'media/logos/companies/pipsa/login.jpg',
  menuLogoAsset: 'media/logos/companies/pipsa/menu.svg',
};

export function companyBrandingFromId(companyId: string | null | undefined): CompanyBranding {
  const key = (companyId ?? '').trim().toLowerCase();

  return COMPANY_BRANDING[key] ?? DEFAULT_BRANDING;
}

/** Carpeta `public/assets/media/logos/companies/{carpeta}`. */
export function companyLogoFolder(companyId: string | null | undefined): string {
  const brand = companyBrandingFromId(companyId);

  return brand.id === '' ? 'pipsa' : brand.id.toLowerCase();
}
