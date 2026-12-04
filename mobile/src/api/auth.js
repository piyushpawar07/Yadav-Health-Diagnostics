// Sign-in and account requests. The backend decides who may sign in where; the app only sends the request.
import { apiClient } from './client';
import { endpoints } from './endpoints';
import { parseReply } from './parseReply';
import { currentUserSchema, messageSchema, sessionSchema } from './schemas';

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

// skipSessionCheck: when the saved session is checked at start-up, a rejected token is handled quietly there
export async function fetchCurrentUser({ skipSessionCheck = false } = {}) {
  const { data } = await apiClient.get(endpoints.auth.me, { skipSessionCheck });
  return parseReply(currentUserSchema, data, 'profile').user;
}

export async function requestPasswordReset(email) {
  const { data } = await apiClient.post(endpoints.auth.forgotPassword, { emailOrPhone: email });
  return parseReply(messageSchema, data, 'password reset').message;
}
