import { normalizeMobile, registerSchema, signInSchema, validate } from './auth';

describe('normalizeMobile', () => {
  it.each([
    ['+91 98765-43210', '9876543210'],
    ['098765 43210', '9876543210'],
    ['9876543210', '9876543210'],
  ])('turns %s into %s', (input, expected) => {
    expect(normalizeMobile(input)).toBe(expected);
  });
});

describe('sign in form', () => {
  it('lower-cases the email address', () => {
    const result = validate(signInSchema, { method: 'email', identifier: ' Patient@Example.TEST ', password: 'x' });
    expect(result).toMatchObject({ ok: true, data: { identifier: 'patient@example.test' } });
  });

  it('accepts a mobile number written with a country code', () => {
    const result = validate(signInSchema, { method: 'phone', identifier: '+91 90000 00002', password: 'x' });
    expect(result.data.identifier).toBe('9000000002');
  });

  it('explains each problem once', () => {
    const result = validate(signInSchema, { method: 'phone', identifier: '12345', password: '' });
    expect(result.ok).toBe(false);
    expect(result.errors).toEqual({
      identifier: 'Enter a valid 10-digit mobile number.',
      password: 'Enter your password.',
    });
  });
});

describe('registration form', () => {
  const valid = { name: 'Test Patient', email: 'patient@example.test', phone: '9000000002', password: 'Strong#Pass1', address: '' };

  it('accepts a complete form', () => {
    expect(validate(registerSchema, valid).ok).toBe(true);
  });

  it("uses the backend's strong password rule", () => {
    expect(validate(registerSchema, { ...valid, password: 'weakpass' }).errors.password).toMatch(/At least 8 characters/);
  });

  it('needs a name of at least 2 letters', () => {
    expect(validate(registerSchema, { ...valid, name: ' A ' }).errors.name).toBe('Enter your full name.');
  });
});
