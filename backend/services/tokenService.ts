import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import Redis from 'ioredis';
import { User } from '../../frontend/src/types';

// This value was once the default and is public in the git history, so it is never accepted
const LEAKED_SECRET = 'yadav-diagnostics-ultra-secret-key-2026';
const MIN_SECRET_LENGTH = 32;
const SESSION_TTL = '7d';

// Read when needed, not when the file loads, so the value from .env is always used
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET || '';
  if (secret.length < MIN_SECRET_LENGTH || secret === LEAKED_SECRET) {
    throw new Error(
      `JWT_SECRET must be set to a random value of at least ${MIN_SECRET_LENGTH} characters. ` +
      'Create one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
    );
  }
  return secret;
}

export interface SessionPayload {
  id: string;
  name: string;
  email: string;
  role: User['role'];
  jti?: string; // Tokens issued before blacklisting was added have no jti
  exp?: number;
}

// Every session token gets a unique id, so a single token can be revoked at logout
export function issueSessionToken(user: Pick<User, 'id' | 'name' | 'email' | 'role'>): string {
  return jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    getJwtSecret(),
    { expiresIn: SESSION_TTL, jwtid: crypto.randomUUID() }
  );
}

// Short-lived, single-purpose tokens for the Google sign-up and account-linking steps.
// They are signed by the server, so the client cannot change the Google identity inside them.
export function issuePurposeToken(purpose: string, data: Record<string, unknown>, expiresIn: jwt.SignOptions['expiresIn']): string {
  return jwt.sign({ ...data, purpose }, getJwtSecret(), { expiresIn, jwtid: crypto.randomUUID() });
}

export function verifyPurposeToken<T>(token: string, purpose: string): T | null {
  try {
    const payload = jwt.verify(token, getJwtSecret()) as any;
    return payload && payload.purpose === purpose ? (payload as T) : null;
  } catch {
    return null;
  }
}

// ---- Blacklist storage ----

const REDIS_URL = process.env.REDIS_URL;
const KEY_PREFIX = 'yhd:bl:';

let redis: Redis | null = null;
if (REDIS_URL) {
  redis = new Redis(REDIS_URL, {
    // Fail fast: a request should not hang because Redis is slow or unreachable
    connectTimeout: 5000,
    commandTimeout: 3000,
    maxRetriesPerRequest: 1,
    enableOfflineQueue: false,
  });
  redis.on('ready', () => console.log('[auth] Redis connected: token blacklist is shared and persistent.'));
  redis.on('error', (err) => console.error('[auth] Redis error:', err.message));
} else {
  console.warn('[auth] REDIS_URL is not set. Logged-out tokens are kept in memory only: they are lost on restart and not shared between server instances. Set REDIS_URL in production.');
}

// Used only when REDIS_URL is not configured (local development)
const memoryBlacklist = new Map<string, number>(); // key -> expiry time in ms

export class BlacklistUnavailableError extends Error {}

// Tokens with a jti are keyed by it; older tokens are keyed by a hash of the whole token
function blacklistKey(token: string, payload: SessionPayload): string {
  const id = payload.jti || crypto.createHash('sha256').update(token).digest('hex');
  return KEY_PREFIX + id;
}

export async function blacklistToken(token: string, payload: SessionPayload): Promise<void> {
  const nowSec = Math.floor(Date.now() / 1000);
  // Keep the entry only until the token would have expired anyway
  const ttlSec = Math.max(1, (payload.exp ?? nowSec + 7 * 24 * 3600) - nowSec);
  const key = blacklistKey(token, payload);

  if (redis) {
    try {
      await redis.set(key, '1', 'EX', ttlSec);
    } catch (err: any) {
      throw new BlacklistUnavailableError(err?.message || 'Redis unavailable');
    }
    return;
  }
  memoryBlacklist.set(key, Date.now() + ttlSec * 1000);
}

export async function isTokenBlacklisted(token: string, payload: SessionPayload): Promise<boolean> {
  const key = blacklistKey(token, payload);

  if (redis) {
    try {
      return (await redis.exists(key)) === 1;
    } catch (err: any) {
      // Fail closed: if we cannot check, we cannot prove the token was not logged out
      throw new BlacklistUnavailableError(err?.message || 'Redis unavailable');
    }
  }

  const expiry = memoryBlacklist.get(key);
  if (!expiry) return false;
  if (expiry < Date.now()) {
    memoryBlacklist.delete(key);
    return false;
  }
  return true;
}

// Drop expired in-memory entries now and then, so the map cannot grow without limit
setInterval(() => {
  const now = Date.now();
  for (const [key, expiry] of memoryBlacklist) {
    if (expiry < now) memoryBlacklist.delete(key);
  }
}, 60 * 60 * 1000).unref();

// For tests: swap in a Redis-compatible client (for example ioredis-mock)
export function __setRedisClientForTests(client: Redis | null) {
  redis = client;
}
