// App settings from EXPO_PUBLIC_* variables: mobile/.env when developing, eas.json and EAS
// environment variables for cloud builds. These values are built into the app, so never put secrets here.
import Constants from 'expo-constants';

// Expo only inserts a value when the variable is written out in full as process.env.NAME
const raw = {
  apiUrl: process.env.EXPO_PUBLIC_API_URL,
  staffGateCode: process.env.EXPO_PUBLIC_STAFF_GATE_CODE,
  logLevel: process.env.EXPO_PUBLIC_LOG_LEVEL,
  privacyPolicyUrl: process.env.EXPO_PUBLIC_PRIVACY_POLICY_URL,
  accountDeletionUrl: process.env.EXPO_PUBLIC_ACCOUNT_DELETION_URL,
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_SIGNIN_WEB_CLIENT_ID,
};

// A public OAuth client ID, such as 1234-abc.apps.googleusercontent.com. It is not a secret.
const GOOGLE_CLIENT_ID = /^[0-9]+-[0-9a-z]+\.apps\.googleusercontent\.com$/;

export const LOG_LEVELS = ['debug', 'info', 'warn', 'error', 'silent'];

// Render's free plan can take about a minute to wake up, so requests wait that long before giving up
const REQUEST_TIMEOUT_MS = 60 * 1000;

// Same clean-up as the website (frontend/src/lib/axios.ts): drop trailing slashes and any /api path
export const normalizeApiUrl = value =>
  String(value ?? '').trim().replace(/\/+$/, '').replace(/\/api(?:\/.*)?$/, '');

const ORIGIN = /^(https?):\/\/(\[[0-9a-fA-F:]+\]|[A-Za-z0-9.-]+)(:\d{1,5})?$/;
const LOCAL_HOSTS = ['localhost', '127.0.0.1'];

// The computer Expo serves the app from, as the phone reaches it: "10.184.150.208:8082" → "10.184.150.208".
// Expo only provides this while developing.
export const hostFromHostUri = hostUri => String(hostUri ?? '').trim().replace(/:\d+$/, '') || null;

export function readConfig(values = raw, isDev = __DEV__, devServerHost = hostFromHostUri(Constants.expoConfig?.hostUri)) {
  const apiUrl = normalizeApiUrl(values.apiUrl);
  const match = ORIGIN.exec(apiUrl);
  if (!match) {
    return { error: 'EXPO_PUBLIC_API_URL is missing or invalid. Set it to the backend address, for example http://localhost:3999.' };
  }
  // Android blocks unencrypted traffic in release builds, and patient data must be encrypted anyway
  if (!isDev && match[1] !== 'https') {
    return { error: 'Release builds must use an https:// address for EXPO_PUBLIC_API_URL.' };
  }

  // While developing, "localhost" means "the computer running Expo". A phone on Wi-Fi cannot reach that
  // computer as localhost, so the address the app itself was loaded from is used instead. It stays right
  // when the network gives the computer a new address, which phone hotspots do each time they start.
  // Release builds always use the address exactly as configured.
  const [, scheme, host, port = ''] = match;
  const devUrl =
    isDev && devServerHost && LOCAL_HOSTS.includes(host.toLowerCase()) && !LOCAL_HOSTS.includes(devServerHost.toLowerCase())
      ? `${scheme}://${devServerHost}${port}`
      : null;

  return {
    config: {
      apiUrl: devUrl && ORIGIN.test(devUrl) ? devUrl : apiUrl,
      staffGateCode: String(values.staffGateCode ?? '').trim() || null,
      logLevel: LOG_LEVELS.includes(values.logLevel) ? values.logLevel : isDev ? 'debug' : 'warn',
      requestTimeoutMs: REQUEST_TIMEOUT_MS,
      appVersion: Constants.expoConfig?.version ?? '0.0.0',
      privacyPolicyUrl: /^https:\/\//.test(values.privacyPolicyUrl ?? '') ? values.privacyPolicyUrl : null,
      accountDeletionUrl: /^https:\/\//.test(values.accountDeletionUrl ?? '') ? values.accountDeletionUrl : null,
      // Without it the Google button is hidden, as on the website
      googleWebClientId: GOOGLE_CLIENT_ID.test(String(values.googleWebClientId ?? '').trim()) ? String(values.googleWebClientId).trim() : null,
      isDev,
    },
  };
}

const result = readConfig();

// Always defined, so modules can load even when the settings are wrong. App.js shows configError instead of the app.
export const config = result.config ?? {
  apiUrl: '',
  staffGateCode: null,
  logLevel: __DEV__ ? 'debug' : 'warn',
  requestTimeoutMs: REQUEST_TIMEOUT_MS,
  appVersion: Constants.expoConfig?.version ?? '0.0.0',
  googleWebClientId: null,
  isDev: __DEV__,
};
export const configError = result.error ?? null;
