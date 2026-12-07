// Runs the real backend (../backend, unchanged) on this computer with a throwaway JSON database.
// MongoDB and Telegram stay disabled. Email stays disabled unless the interactive launcher explicitly
// supplies localMail; automated integration checks never do so. The working folder has no .env file.
import { spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
export const repoRoot = path.resolve(here, '..', '..', '..');

// tsx is loaded inside the same Node process. Its command-line tool starts a second process, which on
// Windows keeps running (and holding the port) when the first one is stopped.
const tsxLoader = path.join(repoRoot, 'node_modules', 'tsx', 'dist', 'loader.mjs');
const serverEntry = path.join(repoRoot, 'backend', 'server.ts');

export function assertBackendInstalled() {
  if (!fs.existsSync(tsxLoader) || !fs.existsSync(serverEntry)) {
    throw new Error('The website packages are missing. Run "npm install" in the repository root first.');
  }
}

export const backendRequire = createRequire(path.join(repoRoot, 'package.json'));
export const MAIL_KEYS = ['GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'GOOGLE_REFRESH_TOKEN', 'GMAIL_FROM', 'RESEND_API_KEY', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_USER', 'SMTP_PASS', 'SMTP_FROM'];

const SAFE_ENV = {
  NODE_ENV: 'production', // plain API server, without the website's development tools
  MONGODB_URI: '',
  APP_URL: '',
  TELEGRAM_BOT_TOKEN: '',
  TELEGRAM_CHAT_ID: '',
  GOOGLE_CLIENT_ID: '',
  GOOGLE_CLIENT_SECRET: '',
  GOOGLE_REFRESH_TOKEN: '',
  RESEND_API_KEY: '',
  SMTP_HOST: '',
  SMTP_USER: '',
  SMTP_PASS: '',
  LOCAL_TEST_WEBSITE_ROOT: '',
};

// Optional: CHECK_MONGODB_URI=mongodb://127.0.0.1:<port>/<name> runs the checks against a throwaway
// MongoDB on this computer, so the MongoDB code paths are tested too. Only local addresses are accepted.
function localMongoUri() {
  const uri = process.env.CHECK_MONGODB_URI;
  if (!uri) return '';
  if (!/^mongodb:\/\/(127\.0\.0\.1|localhost)(:\d+)?\/[\w-]+$/.test(uri)) {
    throw new Error('CHECK_MONGODB_URI must be a MongoDB on this computer, such as mongodb://127.0.0.1:27999/yhd-check.');
  }
  return uri;
}

// website: true also serves the website from source (frontend/, through Vite) on the same port, with email
// still disabled. Vite reads env files only from the test-data folder, so the production API address is never used.
export function startServer({ dataDir, port, jwtSecret, stdio = 'ignore', localMail = null, mongo = true, website = false }) {
  const emailEnv = localMail ? Object.fromEntries(MAIL_KEYS.map(key => [key, localMail[key] ?? ''])) : {};
  return spawn(process.execPath, ['--import', pathToFileURL(tsxLoader).href, serverEntry], {
    cwd: dataDir,
    env: { ...process.env, ...SAFE_ENV, ...emailEnv,
      ...(website && { NODE_ENV: 'development', LOCAL_TEST_WEBSITE_ROOT: repoRoot, VITE_API_URL: '' }),
      ...(localMail && { NODE_ENV: 'development', APP_URL: localMail.appUrl, LOCAL_TEST_WEBSITE_ROOT: repoRoot, VITE_API_URL: '' }),
      PORT: String(port), JWT_SECRET: jwtSecret, MONGODB_URI: mongo ? localMongoUri() : '' },
    stdio,
  });
}

export async function waitUntilUp(port, attempts = 120) {
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(`http://localhost:${port}/api/test`);
      if (res.ok) return await res.json();
    } catch {
      // not listening yet
    }
    await new Promise(resolve => setTimeout(resolve, 500));
  }
  throw new Error(`The backend did not start on port ${port}.`);
}

export const stopServer = child =>
  new Promise(resolve => {
    if (child.exitCode !== null) return resolve();
    child.once('exit', resolve);
    child.kill();
  });

// A password that passes the backend's strong-password rule
export const randomPassword = () => `Yhd${crypto.randomBytes(6).toString('hex')}#A1`;
export const randomSecret = () => crypto.randomBytes(48).toString('hex');

// Starts the backend once so it creates db.json (sample tests and lab details), then adds accounts and,
// if given, replaces the backend's built-in sample lab details.
// accounts: [{ id, name, email, role, phone }]; returns { [id]: password }
export async function createDatabase({ dataDir, port, accounts, labInfo }) {
  fs.mkdirSync(dataDir, { recursive: true });
  // Without MongoDB: the accounts are added to db.json below, and the next start copies it all into an
  // empty MongoDB (when CHECK_MONGODB_URI is set)
  const first = startServer({ dataDir, port, jwtSecret: randomSecret(), mongo: false });
  await waitUntilUp(port);
  await stopServer(first);

  const dbFile = path.join(dataDir, 'db.json');
  const db = JSON.parse(fs.readFileSync(dbFile, 'utf8'));
  const bcrypt = backendRequire('bcryptjs');
  const passwords = {};
  for (const account of accounts) {
    passwords[account.id] = randomPassword();
    db.users.push({ address: 'Test address, not a real person', createdAt: new Date().toISOString(), resetToken: null, resetTokenExpires: null, ...account });
    db.passwords[account.id] = bcrypt.hashSync(passwords[account.id], 10);
  }
  if (labInfo) db.labInfo = { ...db.labInfo, ...labInfo, updatedAt: new Date().toISOString() };
  fs.writeFileSync(dbFile, JSON.stringify(db, null, 2));
  return passwords;
}
