// One place for app logs. Passwords, tokens and similar fields are removed before anything is printed,
// and release builds print only warnings and errors (they end up in Android's system log).
import { config } from '../config/env';

const LEVEL_ORDER = { debug: 10, info: 20, warn: 30, error: 40, silent: 100 };
const SENSITIVE_KEY = /pass(word|code)?|token|authorization|secret|cookie|otp/i;
const MAX_DEPTH = 4;

export function redact(value, depth = 0) {
  if (value instanceof Error) {
    return { name: value.name, message: value.message, ...(value.status && { status: value.status }) };
  }
  if (value === null || typeof value !== 'object') return value;
  if (depth >= MAX_DEPTH) return '[…]';
  if (Array.isArray(value)) return value.map(item => redact(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [key, SENSITIVE_KEY.test(key) ? '[redacted]' : redact(item, depth + 1)])
  );
}

// Query strings can carry tokens (for example the password reset link), so logs keep only the path
export const stripQuery = url => String(url ?? '').split('?')[0];

function emit(level, message, details) {
  if (LEVEL_ORDER[level] < LEVEL_ORDER[config.logLevel]) return;
  const line = `[YHD] ${message}`;
  // console.error opens React Native's red error overlay, so expected problems use warn
  const write = console[level] ?? console.log;
  if (details === undefined) write(line);
  else write(line, redact(details));
}

export const logger = {
  debug: (message, details) => emit('debug', message, details),
  info: (message, details) => emit('info', message, details),
  warn: (message, details) => emit('warn', message, details),
  error: (message, details) => emit('error', message, details),
};
