// The one HTTP client for the whole app. It adds the sign-in token, logs requests without private data,
// turns failures into ApiError, and reports when the server has rejected the session.
import { create } from 'axios';
import { Platform } from 'react-native';
import { config } from '../config/env';
import { logger, stripQuery } from '../utils/logger';
import { toApiError } from './errors';

// Kept in memory so requests do not read secure storage each time. AuthProvider keeps it up to date.
let accessToken = null;
let sessionExpiredListener = null;

export function setAccessToken(token) {
  accessToken = token || null;
}

// Returns a function that removes the listener
export function setSessionExpiredListener(listener) {
  sessionExpiredListener = listener;
  return () => {
    if (sessionExpiredListener === listener) sessionExpiredListener = null;
  };
}

export const apiClient = create({
  baseURL: config.apiUrl,
  timeout: config.requestTimeoutMs,
  headers: {
    Accept: 'application/json',
    // Lets the backend tell app versions apart later, for example to ask users of an old version to update
    'X-App-Platform': Platform.OS,
    'X-App-Version': config.appVersion,
  },
});

apiClient.interceptors.request.use(request => {
  if (accessToken) request.headers.Authorization = `Bearer ${accessToken}`;
  request.metadata = { startedAt: Date.now(), sentToken: Boolean(accessToken) };
  return request;
});

const describe = (request, outcome) => {
  const ms = request?.metadata ? ` (${Date.now() - request.metadata.startedAt} ms)` : '';
  return `${String(request?.method ?? 'get').toUpperCase()} ${stripQuery(request?.url)} → ${outcome}${ms}`;
};

apiClient.interceptors.response.use(
  response => {
    logger.debug(describe(response.config, response.status));
    return response;
  },
  error => {
    const apiError = toApiError(error);
    const request = error?.config;
    // Development builds name the address they tried, so a wrong EXPO_PUBLIC_API_URL is obvious at once
    if (config.isDev && (apiError.kind === 'network' || apiError.kind === 'timeout')) {
      apiError.message = `${apiError.message}\n\n(Development build: tried ${config.apiUrl})`;
    }
    // Answers such as "wrong password" are expected and only informative; lost connections and server
    // failures are worth a warning
    const expected = apiError.status !== null && apiError.status < 500;
    logger[expected ? 'info' : 'warn'](describe(request, apiError.status ?? apiError.kind), apiError.serverMessage ?? undefined);

    // A token the server rejects means the session is over. Requests sent without a token, such as
    // signing in, never end a session; skipSessionCheck lets a caller handle the rejection itself.
    if (apiError.isAuthError && request?.metadata?.sentToken && !request.skipSessionCheck) {
      sessionExpiredListener?.();
    }
    return Promise.reject(apiError);
  }
);

// Builds a full address for paths the server returns, such as the offer poster's "/api/offers/poster?v=…"
export const resolveApiUrl = path => (/^https?:\/\//i.test(path) ? path : `${config.apiUrl}${path}`);
