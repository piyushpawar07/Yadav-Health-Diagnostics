import type { TFunction } from 'i18next';

// Turns an API error into a message in the current language.
// The server sends a stable `code` (and sometimes `params`); we translate that.
// If the code is unknown, the server's own (English) message is shown rather than nothing.
export function apiErrorMessage(err: any, t: TFunction, fallbackKey = 'errors.generic'): string {
  const data = err?.response?.data;
  const code: unknown = data?.code;
  if (typeof code === 'string') {
    const key = `errors.${code}`;
    const translated = String(t(key, { ...(data.params || {}), defaultValue: key }));
    if (translated !== key) return translated;
  }
  if (typeof data?.error === 'string' && data.error) return data.error;
  if (err && !err.response && (err.code === 'ERR_NETWORK' || err.message === 'Network Error')) {
    return t('errors.network');
  }
  return t(fallbackKey);
}
