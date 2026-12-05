// Exercises manual email-mode configuration and its local reset website WITHOUT sending any mail.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';
import { selectMailSettings, localAppUrl } from './lib/localMail.mjs';

const safe = selectMailSettings({ SMTP_HOST: 'smtp.example.test', MONGODB_URI: 'must-not-copy', JWT_SECRET: 'must-not-copy', APP_URL: 'https://production.invalid' });
assert.equal(safe.SMTP_HOST, 'smtp.example.test');
assert(!('MONGODB_URI' in safe)); assert(!('JWT_SECRET' in safe)); assert(!('APP_URL' in safe));
assert.equal(localAppUrl(3994, undefined, { Ethernet: [{ family: 'IPv4', address: '192.168.1.2', internal: false }], 'Wi-Fi': [{ family: 'IPv4', address: '192.168.2.3', internal: false }] }), 'http://192.168.2.3:3994');
assert.throws(() => localAppUrl(3994, 'https://production.invalid:3994'), /local computer/);
assert.throws(() => localAppUrl(3994, 'http://localhost:3994/api'), /local computer/);

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-local-mail-'));
const port = 3994; const resetToken = crypto.randomBytes(32).toString('hex');
let server;
try {
  await createDatabase({ dataDir: dir, port, accounts: [{ id: 'p', name: 'Mail Mode Check', email: 'mail@example.test', phone: '9000000001', role: 'patient', resetToken: crypto.createHash('sha256').update(resetToken).digest('hex'), resetTokenExpires: Date.now() + 3600000 }] });
  // No provider is contacted: this check never calls forgot-password or any mail function.
  server = startServer({ dataDir: dir, port, stdio: 'inherit', jwtSecret: randomSecret(), localMail: { appUrl: `http://localhost:${port}` } });
  await waitUntilUp(port);
  const page = await fetch(`http://localhost:${port}/?resetToken=${resetToken}`);
  assert.equal(page.status, 200); assert((await page.text()).includes('/src/main.tsx'));
  const client = await fetch(`http://localhost:${port}/src/lib/axios.ts`); assert.equal(client.status, 200);
  const source = await client.text();
  assert(!source.includes('https://yadav-health-diagnostics.onrender.com'));
  assert.match(source, /"VITE_API_URL"\s*:\s*""/);
  const valid = await fetch(`http://localhost:${port}/api/auth/validate-token?token=${resetToken}`);
  assert.equal(valid.status, 200);
  const reset = await fetch(`http://localhost:${port}/api/auth/reset-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token: resetToken, newPassword: 'New#LocalPassword123' }) });
  assert.equal(reset.status, 200);
  const login = await fetch(`http://localhost:${port}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'mail@example.test', password: 'New#LocalPassword123', portal: 'patient' }) });
  assert.equal(login.status, 200);
  console.log('PASS: mail-setting allowlist, local URL checks, Wi-Fi selection, local reset webpage, same-origin API, reset-token validation, password change and sign-in. No email was sent.');
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
}
