import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { backendRequire, repoRoot, MAIL_KEYS } from './localBackend.mjs';

export function selectMailSettings(values) {
  return Object.fromEntries(MAIL_KEYS.map(key => [key, String(values[key] ?? '').trim()]));
}
export function localAppUrl(port, override, interfaces = os.networkInterfaces()) {
  const addresses = Object.entries(interfaces).sort(([a], [b]) => Number(/wi-?fi|wireless/i.test(b)) - Number(/wi-?fi|wireless/i.test(a)))
    .flatMap(([, entries]) => entries ?? []).filter(item => item.family === 'IPv4' && !item.internal);
  const isLocal = host => host === 'localhost' || /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) || /^172\.(1[6-9]|2\d|3[01])\./.test(host);
  const host = addresses.find(item => isLocal(item.address))?.address ?? 'localhost';
  const url = new URL(override || `http://${host}:${port}`);
  if (!['http:', 'https:'].includes(url.protocol) || !isLocal(url.hostname) || url.port !== String(port) || url.pathname !== '/' || url.search || url.hash || url.username || url.password) {
    throw new Error(`TEST_BACKEND_APP_URL must be a local computer address on port ${port}, with no path, for example http://192.168.1.10:${port}.`);
  }
  return url.origin;
}
export function loadLocalMail(port) {
  const envPath = path.join(repoRoot, '.env');
  const values = fs.existsSync(envPath) ? backendRequire('dotenv').parse(fs.readFileSync(envPath)) : {};
  for (const key of MAIL_KEYS) if (process.env[key] !== undefined) values[key] = process.env[key];
  const settings = selectMailSettings(values);
  const smtp = settings.SMTP_HOST && settings.SMTP_USER && settings.SMTP_PASS;
  const gmail = settings.GOOGLE_CLIENT_ID && settings.GOOGLE_CLIENT_SECRET && settings.GOOGLE_REFRESH_TOKEN && (settings.GMAIL_FROM || settings.SMTP_USER);
  if (!smtp && !gmail && !settings.RESEND_API_KEY) throw new Error('No complete email provider is configured in the repository root .env. Configure Gmail API, Resend, or SMTP before using test-backend:email.');
  return { ...settings, appUrl: localAppUrl(port, process.env.TEST_BACKEND_APP_URL) };
}
