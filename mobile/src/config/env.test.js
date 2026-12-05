import { hostFromHostUri, normalizeApiUrl, readConfig } from './env';

describe('readConfig', () => {
  it('accepts a local http address while developing', () => {
    expect(readConfig({ apiUrl: 'http://localhost:3999' }, true, null).config.apiUrl).toBe('http://localhost:3999');
  });

  it('while developing, sends "localhost" to the computer the app was loaded from', () => {
    expect(readConfig({ apiUrl: 'http://localhost:3999' }, true, '10.184.150.208').config.apiUrl).toBe('http://10.184.150.208:3999');
    expect(readConfig({ apiUrl: 'http://127.0.0.1:3999' }, true, '10.184.150.208').config.apiUrl).toBe('http://10.184.150.208:3999');
  });

  it('keeps "localhost" when the app was also loaded through localhost (USB with adb reverse)', () => {
    expect(readConfig({ apiUrl: 'http://localhost:3999' }, true, 'localhost').config.apiUrl).toBe('http://localhost:3999');
  });

  it('never changes a real address, and never changes anything in release builds', () => {
    expect(readConfig({ apiUrl: 'http://192.168.1.20:3999' }, true, '10.184.150.208').config.apiUrl).toBe('http://192.168.1.20:3999');
    expect(readConfig({ apiUrl: 'https://localhost' }, false, '10.184.150.208').config.apiUrl).toBe('https://localhost');
  });

  it('reads the host from Expo\'s "host:port" value', () => {
    expect(hostFromHostUri('10.184.150.208:8082')).toBe('10.184.150.208');
    expect(hostFromHostUri(undefined)).toBeNull();
  });

  it('cleans the address the same way as the website', () => {
    expect(normalizeApiUrl(' https://lab.example.com/api/ ')).toBe('https://lab.example.com');
    expect(normalizeApiUrl('https://lab.example.com///')).toBe('https://lab.example.com');
  });

  it('refuses plain http in release builds', () => {
    expect(readConfig({ apiUrl: 'http://lab.example.com' }, false).error).toMatch(/https/);
    expect(readConfig({ apiUrl: 'https://lab.example.com' }, false).config.apiUrl).toBe('https://lab.example.com');
  });

  it('reports a missing or malformed address', () => {
    expect(readConfig({}, true).error).toMatch(/EXPO_PUBLIC_API_URL/);
    expect(readConfig({ apiUrl: 'lab.example.com' }, true).error).toMatch(/EXPO_PUBLIC_API_URL/);
  });

  it('logs less in release builds unless a level is set', () => {
    expect(readConfig({ apiUrl: 'https://a.example' }, false).config.logLevel).toBe('warn');
    expect(readConfig({ apiUrl: 'https://a.example' }, true).config.logLevel).toBe('debug');
    expect(readConfig({ apiUrl: 'https://a.example', logLevel: 'error' }, true).config.logLevel).toBe('error');
    expect(readConfig({ apiUrl: 'https://a.example', logLevel: 'loud' }, true).config.logLevel).toBe('debug');
  });

  it('treats an empty staff code as not set', () => {
    expect(readConfig({ apiUrl: 'https://a.example', staffGateCode: '  ' }, true).config.staffGateCode).toBeNull();
    expect(readConfig({ apiUrl: 'https://a.example', staffGateCode: ' 1234 ' }, true).config.staffGateCode).toBe('1234');
  });

  it('accepts only a Google OAuth client ID for Google sign-in, and hides it otherwise', () => {
    const google = value => readConfig({ apiUrl: 'https://a.example', googleWebClientId: value }, true).config.googleWebClientId;
    expect(google(' 123-abc.apps.googleusercontent.com ')).toBe('123-abc.apps.googleusercontent.com');
    expect(google('')).toBeNull();
    expect(google('GOCSPX-not-a-client-id')).toBeNull();
  });
});
