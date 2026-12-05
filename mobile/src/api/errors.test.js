import { ApiError, ERROR_MESSAGES, toApiError } from './errors';

const httpError = (status, error) => ({ request: {}, response: { status, data: error ? { error } : '<html>' } });

describe('toApiError', () => {
  it("shows the backend's own message for 4xx answers", () => {
    const result = toApiError(httpError(401, 'Invalid email/phone address or password combination.'));
    expect(result).toBeInstanceOf(ApiError);
    expect(result.message).toBe('Invalid email/phone address or password combination.');
    expect(result.isAuthError).toBe(true);
    expect(result.retryable).toBe(false);
  });

  it('hides technical details of server errors but keeps them for logs', () => {
    const result = toApiError(httpError(500, 'Failed to send the reset email (invalid_grant).'));
    expect(result.message).toBe(ERROR_MESSAGES.server);
    expect(result.serverMessage).toMatch(/invalid_grant/);
    expect(result.retryable).toBe(true);
  });

  it('does not retry rate-limited requests automatically', () => {
    const result = toApiError(httpError(429, 'Too many sign-in attempts. Please wait 15 minutes and try again.'));
    expect(result.message).toMatch(/Too many sign-in attempts/);
    expect(result.retryable).toBe(false);
  });

  it('preserves Retry-After seconds for the reset cooldown', () => {
    const error = httpError(429, 'Please wait.');
    error.response.headers = { 'retry-after': '65' };
    expect(toApiError(error).retryAfterSeconds).toBe(65);
  });

  it('uses the JSON cooldown when a proxy hides the header', () => {
    const error = httpError(429, 'Please wait.');
    error.response.data.retryAfterSeconds = 90;
    expect(toApiError(error).retryAfterSeconds).toBe(90);
  });

  it('ignores invalid cooldowns and non-rate-limit responses', () => {
    const error = httpError(429, 'Please wait.');
    error.response.headers = { 'retry-after': 'invalid' };
    expect(toApiError(error).retryAfterSeconds).toBeNull();
    error.response.status = 400; error.response.headers['retry-after'] = '60';
    expect(toApiError(error).retryAfterSeconds).toBeNull();
  });

  it('gives a general message when a 4xx answer has no text', () => {
    expect(toApiError(httpError(404)).message).toBe('The request failed (error 404).');
  });

  it('recognises timeouts and lost connections', () => {
    expect(toApiError({ code: 'ECONNABORTED', request: {} })).toMatchObject({ kind: 'timeout', retryable: true });
    expect(toApiError({ code: 'ERR_NETWORK', request: {} })).toMatchObject({ kind: 'network', retryable: true });
  });

  it('keeps an ApiError unchanged and handles unknown failures', () => {
    const original = new ApiError({ kind: 'invalid_response', message: 'x' });
    expect(toApiError(original)).toBe(original);
    expect(toApiError(new Error('boom'))).toMatchObject({ kind: 'unknown', message: ERROR_MESSAGES.unknown });
  });
});
