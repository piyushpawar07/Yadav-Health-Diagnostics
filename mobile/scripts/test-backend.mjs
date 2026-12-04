// Runs the real backend on this computer with made-up accounts, so the app can be tested without
// touching the production database.
//
//   npm run test-backend
//
// Data lives in mobile/.test-backend/ (ignored by git). Delete that folder to start again.
// See scripts/lib/localBackend.mjs for what is switched off (MongoDB, email, Telegram).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertBackendInstalled, createDatabase, randomSecret, startServer } from './lib/localBackend.mjs';
import { loadLocalMail } from './lib/localMail.mjs';

const dataDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '.test-backend');
const port = process.env.TEST_BACKEND_PORT || '3999';
const localMail = process.argv.includes('--email') ? loadLocalMail(port) : null;
const credentialsFile = path.join(dataDir, 'credentials.json');
const secretFile = path.join(dataDir, 'jwt-secret.txt');

// The real lab's public details, as the live website shows them on 2026-11-08, so testing shows the
// real lab instead of the backend's built-in sample lab in Dwarka, New Delhi. This is not patient data.
// "Call the lab" in a test therefore rings the real lab.
const LAB_DETAILS = {
  labName: 'Yadav Health Diagnostics',
  address: 'Shop no 01, Jayagaon Road , Near grampanchyat Aundh, Pin - 415510 ',
  phone: '+91 9096968140',
  email: 'yadavhealthdiagnostics@gmail.com',
  openingHours: 'Mon - Sat: 08:00 AM - 08:00 PM',
  googleMapLink: 'https://goo.gl/maps/GjR9JTKHwiiP5Cu18?g_st=ac',
  latitude: 17.541625,
  longitude: 74.330703,
};

assertBackendInstalled();
fs.mkdirSync(dataDir, { recursive: true });

if (!fs.existsSync(credentialsFile)) {
  const accounts = [
    { id: 'u_test_admin', name: 'Test Lab Admin', email: 'admin@example.test', role: 'admin', phone: '9000000001' },
    { id: 'u_test_patient', name: 'Test Patient', email: 'patient@example.test', role: 'patient', phone: '9000000002' },
  ];
  const passwords = await createDatabase({ dataDir, port, accounts, labInfo: LAB_DETAILS });
  const credentials = Object.fromEntries(
    accounts.map(account => [account.role, { email: account.email, phone: account.phone, password: passwords[account.id] }])
  );
  fs.writeFileSync(credentialsFile, JSON.stringify(credentials, null, 2));
}

// Kept between runs so the app stays signed in after a restart
if (!fs.existsSync(secretFile)) fs.writeFileSync(secretFile, randomSecret());
const credentials = JSON.parse(fs.readFileSync(credentialsFile, 'utf8'));

console.log(`
Test backend with made-up data: http://localhost:${port}
  Patient: ${credentials.patient.email} (or ${credentials.patient.phone})  password ${credentials.patient.password}
  Admin:   ${credentials.admin.email}  password ${credentials.admin.password}
For the Android emulator or a USB phone, run once per connection:  adb reverse tcp:${port} tcp:${port}
Press Ctrl+C to stop.
`);

if (localMail) {
  console.log(`Email ENABLED for manual testing using root .env mail settings.\nReset website: ${localMail.appUrl}\nOpen this address on your phone first; keep this computer and phone on the same network.\nMongoDB and Telegram remain disabled. Only the local test database is used.`);
} else {
  console.log('Email is disabled. For real reset emails use: npm run test-backend:email');
}
const server = startServer({ dataDir, port, jwtSecret: fs.readFileSync(secretFile, 'utf8').trim(), stdio: 'inherit', localMail });
const stop = () => server.kill();
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
server.on('exit', code => process.exit(code ?? 0));
