import { type FormEvent, useEffect, useState } from 'react';
import { KeenIcon } from './KeenIcon';
import { api } from '../lib/api';
import { applyThemeMode, currentThemeMode, type ThemeMode } from '../lib/keen';
import {
  applyStoredPageLanguage,
  isPageLanguage,
  loadPageLanguage,
  PAGE_LANGUAGES,
  savePageLanguage,
  translationAvailability,
  type PageLanguage,
} from '../lib/pageTranslation';

type UserPreferencesModalProps = {
  onClose: () => void;
};

export function UserPreferencesModal({ onClose }: UserPreferencesModalProps) {
  const [minutes, setMinutes] = useState(20);
  const [language, setLanguage] = useState<PageLanguage>(loadPageLanguage);
  const [theme, setTheme] = useState<ThemeMode>(currentThemeMode);
  const [hint, setHint] = useState('');
  const [hintTone, setHintTone] = useState<'info' | 'success' | 'warning'>('info');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void api
      .post<{ data: { idle_seconds: number } }>('/session/ping', { touch: false })
      .then((res) => {
        if (!cancelled) {
          setMinutes(Math.max(1, Math.round(res.data.data.idle_seconds / 60)));
        }
      })
      .catch(() => {
        /* 401 lo maneja el interceptor */
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void translationAvailability(language).then((result) => {
      if (cancelled) {
        return;
      }
      setHint(result.reason);
      setHintTone(language === 'es' ? 'info' : result.ok ? 'success' : 'warning');
    });

    return () => {
      cancelled = true;
    };
  }, [language]);

  async function save(event: FormEvent): Promise<void> {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await api.put('/session/timeout', { timeout_minutes: minutes });
      applyThemeMode(theme);
      savePageLanguage(language);
      if (language === 'es') {
        window.location.reload();
        return;
      }
      await applyStoredPageLanguage();
      onClose();
    } catch {
      setError('No se pudieron guardar las preferencias.');
    } finally {
      setSaving(false);
    }
  }

  const alertClass =
    hintTone === 'success' ? 'alert-success' : hintTone === 'warning' ? 'alert-warning' : 'alert-info';

  return (
    <div className="modal fade show d-block" tabIndex={-1} role="dialog" style={{ backgroundColor: 'rgba(0,0,0,.5)', zIndex: 10900 }}>
      <div className="modal-dialog modal-dialog-centered mw-600px">
        <div className="modal-content">
          <form onSubmit={(event) => void save(event)}>
            <div className="modal-header">
              <h2 className="fw-bold">Mis Preferencias</h2>
              <button type="button" className="btn btn-icon btn-sm btn-active-icon-primary" onClick={onClose} aria-label="Cerrar">
                <KeenIcon className="ki-duotone ki-cross fs-1" paths={2} />
              </button>
            </div>
            <div className="modal-body scroll-y mx-5 mx-xl-15 my-7">
              <div className="mb-10">
                <label className="form-label fw-semibold mb-3">
                  <KeenIcon className="ki-duotone ki-night-day fs-2 me-2" paths={10} />
                  Tema
                </label>
                <div className="d-flex flex-wrap gap-5">
                  <label className="form-check form-check-custom form-check-solid">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="theme_mode"
                      checked={theme === 'light'}
                      onChange={() => setTheme('light')}
                    />
                    <span className="form-check-label">Claro</span>
                  </label>
                  <label className="form-check form-check-custom form-check-solid">
                    <input
                      className="form-check-input"
                      type="radio"
                      name="theme_mode"
                      checked={theme === 'dark'}
                      onChange={() => setTheme('dark')}
                    />
                    <span className="form-check-label">Oscuro</span>
                  </label>
                </div>
              </div>
              <div className="separator my-5"></div>
              <div className="mb-10">
                <label className="form-label fw-semibold mb-3" htmlFor="session_timeout_input">
                  <KeenIcon className="ki-duotone ki-time fs-2 me-2" paths={2} />
                  Tiempo de inactividad (en minutos)
                </label>
                <input
                  id="session_timeout_input"
                  type="number"
                  className="form-control form-control-solid"
                  min={1}
                  max={60}
                  step={1}
                  value={minutes}
                  onChange={(event) => {
                    const value = Number.parseInt(event.target.value, 10);
                    if (Number.isNaN(value)) {
                      return;
                    }
                    setMinutes(Math.min(60, Math.max(1, value)));
                  }}
                />
                <div className="form-text">Minutos sin actividad antes de expirar la sesión (1-60).</div>
              </div>
              <div className="separator my-5"></div>
              <div className="mb-10">
                <label className="form-label fw-semibold mb-3" htmlFor="user_language_select">
                  <KeenIcon className="ki-duotone ki-global fs-2 me-2" paths={2} />
                  Idioma / Language
                </label>
                <select
                  id="user_language_select"
                  className="form-select form-select-solid"
                  value={language}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (isPageLanguage(value)) {
                      setLanguage(value);
                    }
                  }}
                >
                  {Object.entries(PAGE_LANGUAGES).map(([code, label]) => (
                    <option key={code} value={code}>
                      {label}
                    </option>
                  ))}
                </select>
                <div className="form-text">La traducción automática usa IA local de Chrome.</div>
              </div>
              <div className={`alert ${alertClass} d-flex align-items-center p-5 mb-5`}>
                <KeenIcon className="ki-duotone ki-information-5 fs-2tx me-4" paths={3} />
                <div className="d-flex flex-column">
                  <h4 className="mb-1">Traducción automática</h4>
                  <span>{hint}</span>
                </div>
              </div>
              {error !== null ? <div className="text-danger mb-5">{error}</div> : null}
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-light" onClick={onClose}>
                Cancelar
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Guardando…' : 'Guardar preferencias'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
