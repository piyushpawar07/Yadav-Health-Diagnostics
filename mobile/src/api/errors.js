// Turns every failed request into one ApiError shape with a message that is safe to show the user.
import { isCancel } from 'axios';
import i18n, { translate, translatedMap } from '../i18n';

export const ERROR_MESSAGES = translatedMap({
  network: 'apiErrors.network',
  timeout: 'apiErrors.timeout',
  server: 'apiErrors.server',
  invalidResponse: 'apiErrors.invalidResponse',
  unknown: 'apiErrors.unknown',
});

// The backend's English texts are written for users, so English keeps them. In Marathi the error code is
// translated with the website's wording; an unknown code falls back to the server's own text.
function userMessage(body, serverMessage, status) {
  const code = typeof body?.code === 'string' ? body.code : null;
  if (code && i18n.language !== 'en' && i18n.exists(`errors.${code}`)) return translate(`errors.${code}`, body.params ?? {});
  return serverMessage ?? translate('apiErrors.httpFailed', { status });
}

export class ApiError extends Error {
  /**
   * @param {object} details
   * @param {'network'|'timeout'|'http'|'invalid_response'|'cancelled'|'unknown'} details.kind
   * @param {string} details.message Text that can be shown to the user
   * @param {number|null} [details.status] HTTP status, when the server answered
   * @param {string|null} [details.serverMessage] The backend's own "error" text, for logs
   */
  constructor({ kind, message, status = null, serverMessage = null, code = null, retryAfterSeconds = null }) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.serverMessage = serverMessage;
    this.code = code; // the backend's error code, such as INVALID_CREDENTIALS, when it sends one
    this.retryAfterSeconds = retryAfterSeconds;
  }

  // The backend answers 401 when no token was sent and 403 when the token is invalid or expired
  get isAuthError() {
    return this.status === 401 || this.status === 403;
  }

  // Safe to try again automatically: the request may never have reached the server, or the server failed
  get retryable() {
    return this.kind === 'network' || this.kind === 'timeout' || (this.status !== null && this.status >= 500);
  }
}

export function toApiError(error) {
  if (error instanceof ApiError) return error;
  if (isCancel(error)) return new ApiError({ kind: 'cancelled', message: translate('apiErrors.cancelled') });

  const status = error?.response?.status ?? null;
  if (status !== null) {
    const body = error.response.data;
    const serverMessage = body && typeof body.error === 'string' ? body.error : null;
    const code = body && typeof body.code === 'string' ? body.code : null;
    // 5xx texts can contain technical details, so users get a general message instead
    if (status >= 500) return new ApiError({ kind: 'http', status, serverMessage, code, message: ERROR_MESSAGES.server });
    // The backend's 4xx texts are written for users ("Invalid email/phone address or password combination.")
    const retryValue = Number(error.response.headers?.['retry-after'] ?? body?.retryAfterSeconds);
    const retryAfterSeconds = status === 429 && Number.isFinite(retryValue) && retryValue > 0 ? Math.ceil(retryValue) : null;
    return new ApiError({ kind: 'http', status, serverMessage, code, retryAfterSeconds, message: userMessage(body, serverMessage, status) });
  }

  if (error?.code === 'ECONNABORTED' || error?.code === 'ETIMEDOUT') {
    return new ApiError({ kind: 'timeout', message: ERROR_MESSAGES.timeout });
  }
  if (error?.code === 'ERR_NETWORK' || error?.request) {
    return new ApiError({ kind: 'network', message: ERROR_MESSAGES.network });
  }
  return new ApiError({ kind: 'unknown', message: ERROR_MESSAGES.unknown });
}
