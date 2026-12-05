import { redact, stripQuery } from './logger';

describe('redact', () => {
  it('removes passwords, tokens and authorization headers at any depth', () => {
    expect(
      redact({
        email: 'patient@example.test',
        password: 'Secret#123',
        nested: { headers: { Authorization: 'Bearer abc' }, list: [{ token: 't' }] },
        staffCode: 'not-a-passcode-field',
        passcode: '8911',
      })
    ).toEqual({
      email: 'patient@example.test',
      password: '[redacted]',
      nested: { headers: { Authorization: '[redacted]' }, list: [{ token: '[redacted]' }] },
      staffCode: 'not-a-passcode-field',
      passcode: '[redacted]',
    });
  });

  it('keeps only the name and message of an error', () => {
    const error = new Error('boom');
    error.status = 500;
    expect(redact(error)).toEqual({ name: 'Error', message: 'boom', status: 500 });
  });
});

describe('stripQuery', () => {
  it('drops query strings, which can carry tokens', () => {
    expect(stripQuery('/api/auth/validate-token?token=abc')).toBe('/api/auth/validate-token');
  });
});
