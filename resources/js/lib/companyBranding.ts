import type { CatalogEntry } from '../types/auth';

type CompanyBranding = {
  id: string;
  displayName: string;
  heroAsset: string;
  menuLogoAsset: string;
};

const COMPANY_BRANDING: Record<string, CompanyBranding> = {
  nauffar: {
    id: 'nauffar',
    displayName: 'Nauffar Germany Doors And Windows',
    heroAsset: 'NauffarLogin.png',
    menuLogoAsset: 'media/misc/NauffarLogoLogin.jpg',
  },
  pipsa: {
    id: 'pipsa',
    displayName: 'Procesadora Indrustrial de Plasticos',
    heroAsset: 'Pipsa.jpg',
    menuLogoAsset: 'media/logos/images.svg',
  },
  pimfg: {
    id: 'PIMFG',
    displayName: 'Pipsa MFG',
    heroAsset: 'PipsaMFG.png',
    menuLogoAsset: 'media/logos/images.svg',
  },
};

const DEFAULT_BRANDING: CompanyBranding = {
  id: '',
  displayName: 'GSO',
  heroAsset: 'Pipsa.jpg',
  menuLogoAsset: 'media/logos/images.svg',
};

export function companyBrandingFromId(companyId: string | null | undefined): CompanyBranding {
  const key = (companyId ?? '').trim().toLowerCase();

  return COMPANY_BRANDING[key] ?? DEFAULT_BRANDING;
}

export function companyBrandingFromCatalogEntry(entry: CatalogEntry | null): CompanyBranding {
  if (entry === null) {
    return DEFAULT_BRANDING;
  }

  const name = entry.typeCompany.trim().toLowerCase();
  if (name === 'dw' || name.includes('nauffar')) {
    return COMPANY_BRANDING.nauffar;
  }

  return COMPANY_BRANDING.pipsa;
}
