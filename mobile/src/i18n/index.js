// English ↔ Marathi for the whole app, using the same library and wording as the website.
// Only the app's own text is translated. Test names, report files, patient details and the lab's
// address come from the server and stay as entered.
// i18next's documented setup calls methods on its default export (i18n.use, i18n.changeLanguage, i18n.t)
/* eslint-disable import/no-named-as-default-member */
import * as SecureStore from 'expo-secure-store';
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { logger } from '../utils/logger';
import en from './locales/en';
import mr from './locales/mr';

export const SUPPORTED_LANGUAGES = ['en', 'mr'];
// The label each language is shown with in the switcher, always in its own script
export const LANGUAGE_NAMES = { en: 'English', mr: 'मराठी' };

const STORAGE_KEY = 'yhd.language';
const isSupported = value => SUPPORTED_LANGUAGES.includes(value);

i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, mr: { translation: mr } },
  lng: 'en',
  fallbackLng: 'en',
  supportedLngs: SUPPORTED_LANGUAGES,
  interpolation: { escapeValue: false }, // React Native renders text, never HTML
  returnNull: false,
  initAsync: false, // resources are bundled, so t() works from the first render
});

// Called once at start-up, before the first screen shows, so the app never flashes in the wrong language
export async function loadSavedLanguage() {
  try {
    const saved = await SecureStore.getItemAsync(STORAGE_KEY);
    if (isSupported(saved) && saved !== i18n.language) await i18n.changeLanguage(saved);
  } catch (error) {
    logger.warn('The saved language could not be read, so English is used', error);
  }
}

export async function setAppLanguage(language) {
  if (!isSupported(language)) return;
  await i18n.changeLanguage(language);
  try {
    await SecureStore.setItemAsync(STORAGE_KEY, language);
  } catch (error) {
    // The choice still applies until the app is closed
    logger.warn('The language choice could not be saved', error);
  }
}

// For code outside React components, such as error messages built in the API client
export const translate = (key, options) => i18n.t(key, options);

// An object whose values are translated each time they are read, so text defined once at the top of a file
// still follows the language the user picks: translatedMap({ phone: 'errors.PHONE_INVALID' }).phone
export function translatedMap(keys) {
  const map = {};
  for (const [name, key] of Object.entries(keys)) {
    Object.defineProperty(map, name, { get: () => translate(key), enumerable: true });
  }
  return map;
}

export { useTranslation };
export default i18n;
