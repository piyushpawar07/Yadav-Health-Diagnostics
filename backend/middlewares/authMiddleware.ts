import { readDbAsync } from '../models/db';
import jwt from 'jsonwebtoken';
import { getJwtSecret, isTokenBlacklisted, BlacklistUnavailableError, SessionPayload } from '../services/tokenService';

// Re-exported so existing imports from this file keep working (server.ts checks it at start-up)
export { getJwtSecret };

export function getBearerToken(req: any): string | null {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];
  return token || null;
}

export async function authenticateToken(req: any, res: any, next: any) {
  const token = getBearerToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Authentication token is required', code: 'AUTH_REQUIRED' });
  }

  let payload: SessionPayload;
  try {
    payload = jwt.verify(token, getJwtSecret()) as SessionPayload;
  } catch {
    return res.status(403).json({ error: 'Invalid or expired token', code: 'TOKEN_INVALID' });
  }

  // Purpose tokens (Google sign-up / linking) must never work as a session
  if ((payload as any).purpose) {
    return res.status(403).json({ error: 'Invalid or expired token', code: 'TOKEN_INVALID' });
  }

  try {
    if (await isTokenBlacklisted(token, payload)) {
      return res.status(401).json({ error: 'This session has been signed out. Please sign in again.', code: 'TOKEN_REVOKED' });
    }
  } catch (err) {
    if (err instanceof BlacklistUnavailableError) {
      console.error('[auth] Could not check the token blacklist:', err.message);
      return res.status(503).json({ error: 'Sign-in service is temporarily unavailable. Please try again shortly.', code: 'SESSION_STORE_UNAVAILABLE' });
    }
    return next(err);
  }

  // The account must still exist, and its role comes from the database, not from the token,
  // so a deleted account or a changed role takes effect at once
  try {
    const db = await readDbAsync();
    const account = db.users.find(u => u.id === payload.id);
    if (!account) return res.status(403).json({ error: 'Invalid or expired token', code: 'TOKEN_INVALID' });
    req.user = { ...payload, role: account.role };
  } catch {
    return res.status(503).json({ error: 'Account verification is unavailable.', code: 'SESSION_STORE_UNAVAILABLE' });
  }

  req.token = token;
  next();
}

// For public routes that show extra data to admins: true only for a valid, not-logged-out session
// of an account that is an admin in the database right now
export async function isAdminRequest(req: any): Promise<boolean> {
  const token = getBearerToken(req);
  if (!token) return false;
  try {
    const payload = jwt.verify(token, getJwtSecret()) as SessionPayload;
    if ((payload as any).purpose) return false;
    if (await isTokenBlacklisted(token, payload)) return false;
    const db = await readDbAsync();
    return db.users.some(u => u.id === payload.id && u.role === 'admin');
  } catch {
    return false; // Expired, invalid, or the blacklist cannot be checked: treat as a public visitor
  }
}

export function requireAdmin(req: any, res: any, next: any) {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Access denied. Administrator privileges required.', code: 'ADMIN_REQUIRED' });
  }
}
