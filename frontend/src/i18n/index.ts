import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en';
import mr from './locales/mr';

export const SUPPORTED_LANGUAGES = ['en', 'mr'] as const;
export type AppLanguage = typeof SUPPORTED_LANGUAGES[number];

// Same key as the mobile app uses, so the choice reads the same everywhere
export const LANGUAGE_STORAGE_KEY = 'yadav_diagnostics_language';

const isSupported = (value: unknown): value is AppLanguage =>
  typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);

function readSavedLanguage(): AppLanguage {
  try {
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (isSupported(saved)) return saved;
  } catch {
    // Storage can be blocked (private mode); fall back to English
  }
  return 'en';
}

// Keeps <html lang> right, so browsers pick Devanagari fonts and screen readers use Marathi
function applyDocumentLanguage(lng: string) {
  document.documentElement.lang = lng;
}

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, mr: { translation: mr } },
  lng: readSavedLanguage(),
  fallbackLng: 'en',
  supportedLngs: SUPPORTED_LANGUAGES as unknown as string[],
  interpolation: { escapeValue: false }, // React already escapes
  returnNull: false,
  returnEmptyString: true, // some Marathi strings are intentionally empty (word order differs from English)
});

applyDocumentLanguage(i18n.language);

i18n.on('languageChanged', (lng) => {
  applyDocumentLanguage(lng);
  try {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, lng);
  } catch {
    // Not saved; the choice still applies for this visit
  }
});

export function setAppLanguage(lng: AppLanguage) {
  return i18n.changeLanguage(lng);
}

// Locale for Intl date/number formatting. Latin digits keep dates consistent with prices and phone numbers.
export function intlLocale(lng: string = i18n.language): string {
  return lng === 'mr' ? 'mr-IN-u-nu-latn' : 'en-IN';
}

export default i18n;
