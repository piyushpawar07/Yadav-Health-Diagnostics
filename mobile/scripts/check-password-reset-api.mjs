// Actual backend; disposable JSON data; all outbound email providers are disabled.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createDatabase, randomSecret, startServer, stopServer, waitUntilUp } from './lib/localBackend.mjs';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yhd-reset-limit-'));
const port = 3995;
let server; let checks = 0;
async function reset(emailOrPhone, expected) {
  const res = await fetch(`http://localhost:${port}/api/auth/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emailOrPhone }) });
  const data = await res.json(); assert.equal(res.status, expected, `${emailOrPhone}: ${res.status}`); checks++;
  return { res, data };
}
try {
  await createDatabase({ dataDir: dir, port, accounts: [{ id: 'p', name: 'Reset Check', email: 'delivery@example.test', phone: '9000000001', role: 'patient' }] });
  server = startServer({ dataDir: dir, port, jwtSecret: randomSecret() }); await waitUntilUp(port);
  for (let i = 0; i < 5; i++) await reset('earlier@example.test', 200);
  const blocked = await reset('earlier@example.test', 429);
  assert(Number(blocked.res.headers.get('Retry-After')) > 0); assert(blocked.data.retryAfterSeconds > 0);
  await reset(' EARLIER@EXAMPLE.TEST ', 429); // Casing/whitespace cannot bypass the identifier limit.
  await reset('new-account@example.test', 200); // Same IP, fresh identifier: previously blocked.
  for (let i = 0; i < 7; i++) await reset('delivery@example.test', 500); // Mail failures refund both limits.
  await reset({}, 400); await reset('   ', 400);
  let networkBlocked = false;
  for (let i = 0; i < 40; i++) {
    const response = await fetch(`http://localhost:${port}/api/auth/forgot-password`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ emailOrPhone: `flood-${i}@example.test` }) });
    const data = await response.json(); checks++;
    if (response.status === 429) { assert.match(data.error, /network/); networkBlocked = true; break; }
    assert.equal(response.status, 200);
  }
  assert(networkBlocked, 'Network-wide protection must still stop address rotation.');
  console.log(`PASS: ${checks} real-backend reset checks; fresh-account access, identifier limit, normalization, Retry-After, delivery-failure refunds, invalid inputs and network flood protection.`);
} finally {
  if (server) await stopServer(server);
  fs.rmSync(dir, { recursive: true, force: true });
}
