import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import { KeenIcon } from '../../components/KeenIcon';
import { useKeenBody } from '../../hooks/useKeenBody';
import { api, ensureCsrf } from '../../lib/api';
import { publicAsset } from '../../lib/assets';
import { companyBrandingFromId } from '../../lib/companyBranding';
import { hideBootstrapModal, showBootstrapModal } from '../../lib/keen';
import { useAuthStore } from '../../stores/auth';
import type { CanonicalSession, CatalogEntry, CompanyOption, TenantPayload } from '../../types/auth';
import { CompanyHero } from './components/CompanyHero';
import { useLoginCountries } from './hooks/useLoginCountries';

const LAST_COMPANY_KEY = 'lastSelectedCompanyId';
const LAST_SAP_KEY = 'lastSelectedSapCode';

function optionValue(entry: CatalogEntry): string {
  return entry.sapCode !== '' ? entry.sapCode : entry.countryId;
}

function loginReturnPath(from: unknown): string {
  if (typeof from !== 'string' || from === '' || from === '/login') {
    return '/';
  }

  return from;
}

function axiosMessage(error: unknown): string | null {
  if (typeof error === 'object' && error !== null && 'response' in error) {
    const response = (error as { response?: { data?: { message?: string } } }).response;
    return response?.data?.message ?? null;
  }

  return null;
}

export function LoginScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);
  const existingSession = useAuthStore((s) => s.session);
  useKeenBody('login');

  const [companies, setCompanies] = useState<CompanyOption[]>([]);
  const [companyId, setCompanyId] = useState('');
  const [user, setUser] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [modalTitle, setModalTitle] = useState('Inicio de Sesión');
  const [modalText, setModalText] = useState(
    params.get('expirado') === '1' ? 'Tu sesión ha expirado por inactividad. Inicia sesión de nuevo.' : '',
  );
  const [loading, setLoading] = useState(false);
  const { countries, sapCode, setSapCode, catalogLoading, catalogError } = useLoginCountries(
    companyId,
    companies.length > 0,
  );

  const selectedCompany = useMemo(
    () => companies.find((c) => c.id === companyId) ?? null,
    [companies, companyId],
  );
  const selectedCountry = useMemo(
    () => countries.find((c) => optionValue(c) === sapCode) ?? countries[0] ?? null,
    [countries, sapCode],
  );

  const fallbackBrand = companyBrandingFromId(companyId);
  const displayName = selectedCompany?.name ?? fallbackBrand.displayName;
  const heroClass = selectedCompany?.branding.hero_class ?? (companyId === 'nauffar' ? 'nauffar' : 'pipsa');
  const logoAsset = selectedCompany?.branding.logo_asset ?? fallbackBrand.heroAsset;
  const heroUrl = publicAsset(`media/misc/${logoAsset}`);

  useEffect(() => {
    if (modalText !== '') {
      showBootstrapModal('kt_modal_messages');
    }
  }, [modalText]);

  useEffect(() => {
    if (catalogError !== null) {
      setModalTitle('Catálogo');
      setModalText(catalogError);
      return;
    }

    if (catalogLoading && modalTitle === 'Catálogo') {
      hideBootstrapModal('kt_modal_messages');
      setModalText('');
    }
  }, [catalogError, catalogLoading, modalTitle]);

  useEffect(() => {
    const ac = new AbortController();
    void (async () => {
      try {
        const boot = await api.get<{ data: TenantPayload }>('/auth/bootstrap', { signal: ac.signal });
        const list = boot.data.data.companies ?? [];
        setCompanies(list);
        const last = window.localStorage.getItem(LAST_COMPANY_KEY);
        const initial =
          list.find((c) => c.id === last) ??
          list.find((c) => c.id === boot.data.data.id) ??
          list[0];
        if (initial) {
          setCompanyId(initial.id);
        }
      } catch {
        setCompanies([
          {
            id: 'pipsa',
            name: 'Procesadora Indrustrial de Plasticos',
            authContract: 'pipsa',
            apiCode: 'PI',
            branding: { title: 'Procesadora Indrustrial de Plasticos', hero_class: 'pipsa', logo_asset: 'Pipsa.jpg' },
          },
          {
            id: 'PIMFG',
            name: 'Pipsa MFG',
            authContract: 'pipsa',
            apiCode: 'PIMFG',
            branding: { title: 'Pipsa MFG', hero_class: 'pipsa', logo_asset: 'PipsaMFG.png' },
          },
          {
            id: 'nauffar',
            name: 'Nauffar Germany Doors And Windows SA',
            authContract: 'pipsa',
            apiCode: 'DW',
            branding: {
              title: 'Nauffar Germany Doors And Windows SA',
              hero_class: 'nauffar',
              logo_asset: 'NauffarLogin.png',
            },
          },
        ]);
        setCompanyId(window.localStorage.getItem(LAST_COMPANY_KEY) ?? 'pipsa');
      }
    })();

    return () => ac.abort();
  }, []);

  useEffect(() => {
    for (const company of companies) {
      const asset = company.branding.logo_asset;
      if (asset === undefined || asset === '') {
        continue;
      }
      const preload = new Image();
      preload.src = publicAsset(`media/misc/${asset}`);
    }
  }, [companies]);

  if (existingSession !== null) {
    return <Navigate to={loginReturnPath((location.state as { from?: string } | null)?.from)} replace />;
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selectedCountry === null || companyId === '') {
      setModalTitle('Inicio de Sesión');
      setModalText('Selecciona una compañía y un país válidos.');
      return;
    }

    setLoading(true);
    hideBootstrapModal('kt_modal_messages');
    setModalText('');
    try {
      await ensureCsrf();
      const res = await api.post<{ data: { session: CanonicalSession; tenant: TenantPayload } }>('/auth/login', {
        user,
        password,
        company: selectedCountry.typeCompany,
        country: selectedCountry.countryId,
        companyCode: selectedCountry.sapCode !== '' ? selectedCountry.sapCode : selectedCountry.countryId,
        applicationId: selectedCountry.applicationId,
        companyId,
        companyNumber: selectedCountry.companyNumber,
      });
      window.localStorage.setItem(LAST_COMPANY_KEY, companyId);
      window.localStorage.setItem(LAST_SAP_KEY, optionValue(selectedCountry));
      setAuth(res.data.data.session, res.data.data.tenant);
      void navigate('/');
    } catch (e) {
      const message =
        axiosMessage(e) ?? 'No fue posible iniciar sesión. Verifica usuario, clave y el servicio de Auth.';
      setModalTitle('Inicio de Sesión');
      setModalText(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="d-flex flex-column flex-root" id="kt_app_root">
      <div className="modal fade" id="kt_modal_messages" tabIndex={-1} aria-hidden="true">
        <div className="modal-dialog modal-dialog-centered mw-500px">
          <div className="modal-content">
            <div className="modal-header">
              <h2 className="fw-bold">{modalTitle}</h2>
              <button
                type="button"
                className="btn btn-icon btn-sm btn-active-icon-primary"
                data-bs-dismiss="modal"
                aria-label="Close"
              >
                <KeenIcon className="ki-duotone ki-cross fs-1" paths={2} />
              </button>
            </div>
            <div className="modal-body py-lg-10 px-lg-10">
              <div className="text-center">
                <div className="mb-5">
                  <KeenIcon className="ki-duotone ki-information-5 fs-3x text-warning" paths={3} />
                </div>
                <div className="mb-5 fs-3">{modalText}</div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="d-flex flex-column flex-lg-row flex-column-fluid">
        <div className="d-block d-lg-none w-100 text-center order-1">
          {companyId !== '' ? (
            <CompanyHero variant="mobile" heroClass={heroClass} imageUrl={heroUrl} />
          ) : (
            <div className="company-hero company-hero--mobile" />
          )}
        </div>

        <div className="d-none d-lg-flex flex-lg-row-fluid w-lg-50 order-2 order-lg-1">
          {companyId !== '' ? (
            <CompanyHero variant="desktop" heroClass={heroClass} imageUrl={heroUrl} />
          ) : (
            <div className="company-hero company-hero--desktop" />
          )}
        </div>

        <div className="d-flex flex-column flex-lg-row-fluid w-lg-50 order-3 order-lg-2">
          <div className="d-flex flex-center flex-column flex-lg-row-fluid">
            <div className="w-lg-500px p-10">
              <form className="form w-100" noValidate onSubmit={onSubmit} id="kt_sign_in_form">
                <div className="text-center mb-11">
                  <h1 className="text-gray-900 fw-bolder mb-3">Iniciar Sesión</h1>
                  <div className="text-gray-500 fw-semibold fs-6">{displayName}</div>
                </div>

                {catalogError ? (
                  <div className="alert alert-warning" role="status">
                    {catalogError}
                  </div>
                ) : null}

                <div className="fv-row mb-8">
                  <input
                    type="text"
                    placeholder="Usuario"
                    name="user"
                    autoComplete="username"
                    className="form-control bg-transparent"
                    required
                    id="kt_user"
                    value={user}
                    onChange={(e) => setUser(e.target.value)}
                  />
                </div>

                <div className="fv-row mb-3">
                  <div className="position-relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Contraseña"
                      name="password"
                      autoComplete="current-password"
                      className="form-control bg-transparent pe-10"
                      required
                      id="kt_password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      className="btn btn-sm btn-icon position-absolute translate-middle top-50 end-0 me-2"
                      id="kt_password_visibility"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    >
                      {showPassword ? (
                        <KeenIcon className="ki-duotone ki-eye-slash" paths={4} />
                      ) : (
                        <KeenIcon className="ki-duotone ki-eye" paths={3} />
                      )}
                    </button>
                  </div>
                </div>

                <div className="fv-row mb-3">
                  <select
                    className="form-select form-select-solid"
                    id="companySelectorForm"
                    required
                    value={companyId}
                    onChange={(e) => setCompanyId(e.target.value)}
                    aria-label="Compañía"
                  >
                    {companies.length === 0 ? <option value="">Cargando compañías...</option> : null}
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="fv-row mb-3">
                  <select
                    className="form-select form-select-solid"
                    id="countrySelectorForm"
                    required
                    value={sapCode}
                    onChange={(e) => setSapCode(e.target.value)}
                    aria-label="País"
                    disabled={catalogLoading || countries.length === 0}
                  >
                    {catalogLoading ? <option value="">Cargando países...</option> : null}
                    {!catalogLoading && countries.length === 0 ? <option value="">Sin países</option> : null}
                    {countries.map((entry) => (
                      <option key={optionValue(entry)} value={optionValue(entry)}>
                        {entry.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="d-grid mb-10">
                  <button
                    type="submit"
                    id="kt_sign_in_submit"
                    className="btn btn-primary"
                    disabled={loading || selectedCountry === null || companyId === ''}
                    data-kt-indicator={loading ? 'on' : undefined}
                  >
                    <span className="indicator-label">Ingresar</span>
                    <span className="indicator-progress">
                      Please wait...
                      <span className="spinner-border spinner-border-sm align-middle ms-2"></span>
                    </span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
