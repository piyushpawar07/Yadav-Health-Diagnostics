// Configuration fixtures only: these URLs/UUIDs never reach a released app or a service.
const assert = require('node:assert/strict');
const path = require('node:path');
const file = path.resolve(__dirname, '../app.config.js');
const original = { ...process.env };
let count = 0;
const defaults = {
  EAS_BUILD: 'true', APP_VARIANT: 'production', EAS_PROJECT_ID: '00000000-0000-0000-0000-000000000001',
  EXPO_PUBLIC_API_URL: 'https://api.example.test', EXPO_PUBLIC_STAFF_GATE_CODE: 'fixture-only', EXPO_PUBLIC_LOG_LEVEL: 'warn',
  EXPO_PUBLIC_PRIVACY_POLICY_URL: 'https://example.test/privacy', EXPO_PUBLIC_ACCOUNT_DELETION_URL: 'https://example.test/deletion',
};
function config(overrides = {}) {
  for (const [key, value] of Object.entries({ ...defaults, ...overrides })) {
    if (value === undefined) delete process.env[key]; else process.env[key] = value;
  }
  delete require.cache[file];
  return require(file)();
}
function rejects(overrides, message) { assert.throws(() => config(overrides), message); count++; }
try {
  const production = config();
  assert.equal(production.android.package, 'com.yadavhealth.diagnostics');
  assert.equal(production.name, 'Yadav Health Diagnostics');
  assert.equal(production.version, require('../package.json').version);
  assert.equal(production.android.allowBackup, false); count += 4;
  rejects({ EAS_PROJECT_ID: undefined }, /EAS_PROJECT_ID/);
  rejects({ EAS_PROJECT_ID: 'invalid' }, /UUID/);
  rejects({ APP_VARIANT: 'typo' }, /Unknown/);
  rejects({ EXPO_PUBLIC_API_URL: 'http://example.test' }, /HTTPS/);
  rejects({ EXPO_PUBLIC_API_URL: 'https://user:secret@example.test' }, /credentials/);
  rejects({ EXPO_PUBLIC_API_URL: 'https://example.test/api' }, /path/);
  rejects({ EXPO_PUBLIC_API_URL: 'https://localhost' }, /local test/);
  rejects({ EXPO_PUBLIC_LOG_LEVEL: 'debug' }, /logging/);
  rejects({ EXPO_PUBLIC_PRIVACY_POLICY_URL: undefined }, /PRIVACY/);
  rejects({ EXPO_PUBLIC_ACCOUNT_DELETION_URL: undefined }, /DELETION/);
  const preview = config({ APP_VARIANT: 'preview', EXPO_PUBLIC_PRIVACY_POLICY_URL: undefined, EXPO_PUBLIC_ACCOUNT_DELETION_URL: undefined });
  assert.equal(preview.android.package, 'com.yadavhealth.diagnostics.preview'); count++;
  const eas = require('../eas.json');
  assert.equal(eas.build.production.android.buildType, 'app-bundle');
  assert.equal(eas.build.production.autoIncrement, true);
  assert.equal(eas.cli.appVersionSource, 'remote');
  assert.equal(eas.build.production.env.EXPO_PUBLIC_LOG_LEVEL, 'warn');
  count += 4;
  console.log(`PASS: ${count} release configuration assertions. Signing, policy-page contents and native artifacts are not verified by this check.`);
} finally {
  for (const key of Object.keys(process.env)) if (!(key in original)) delete process.env[key];
  Object.assign(process.env, original);
}
