// Sign-in and account requests. The backend decides who may sign in where; the app only sends the request.
import { apiClient } from './client';
import { endpoints } from './endpoints';
import { parseReply } from './parseReply';
import { currentUserSchema, googleReplySchema, messageSchema, sessionSchema } from './schemas';

/**
 * @param {{ identifier: string, password: string, portal: 'patient'|'admin' }} details
 * identifier is an email address or mobile number; the backend accepts either in its "email" field.
 */
export async function signInRequest({ identifier, password, portal }) {
  const { data } = await apiClient.post(endpoints.auth.login, { email: identifier, password, portal });
  return parseReply(sessionSchema, data, 'sign in');
}

export async function registerRequest({ name, email, phone, password, address }) {
  const { data } = await apiClient.post(endpoints.auth.register, { name, email, phone, password, address });
  return parseReply(sessionSchema, data, 'registration');
}

// Sends only Google's ID token; the backend checks it with Google and decides who this is.
// "Connect your account" comes back as status 409 with the details the next step needs, so 409 is read as a reply.
export async function googleSignInRequest(credential) {
  const { data } = await apiClient.post(
    endpoints.auth.google,
    { credential },
    { validateStatus: status => (status >= 200 && status < 300) || status === 409 }
  );
  return parseReply(googleReplySchema, data, 'Google sign in');
}

export async function googleCompleteRequest({ signupToken, phone, address }) {
  const { data } = await apiClient.post(endpoints.auth.googleComplete, { signupToken, phone, address });
  return parseReply(sessionSchema, data, 'Google sign up');
}

export async function googleLinkRequest({ linkToken, password }) {
  const { data } = await apiClient.post(endpoints.auth.googleLink, { linkToken, password });
  return parseReply(sessionSchema, data, 'Google account link');
}

// skipSessionCheck: when the saved session is checked at start-up, a rejected token is handled quietly there
export async function fetchCurrentUser({ skipSessionCheck = false } = {}) {
  const { data } = await apiClient.get(endpoints.auth.me, { skipSessionCheck });
  return parseReply(currentUserSchema, data, 'profile').user;
}

// Signing out should not keep the user waiting long when the connection is poor
const LOGOUT_TIMEOUT_MS = 8000;

// Asks the server to revoke this session's token, so a copy of it stops working even before it expires.
// skipSessionCheck: an already-ended session must not trigger the "session ended" alert while signing out.
export async function logoutRequest() {
  await apiClient.post(endpoints.auth.logout, null, { skipSessionCheck: true, timeout: LOGOUT_TIMEOUT_MS });
}

export async function requestPasswordReset(email) {
  const { data } = await apiClient.post(endpoints.auth.forgotPassword, { emailOrPhone: email });
  return parseReply(messageSchema, data, 'password reset').message;
}
