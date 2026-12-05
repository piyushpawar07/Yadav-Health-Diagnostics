import jwt from 'jsonwebtoken';
import { JWT_SECRET, isTokenBlacklisted, BlacklistUnavailableError, SessionPayload } from '../services/tokenService';

export { JWT_SECRET };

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
    payload = jwt.verify(token, JWT_SECRET) as SessionPayload;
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

  req.user = payload;
  req.token = token;
  next();
}

// For public routes that show extra data to admins: true only for a valid, not-logged-out admin session
export async function isAdminRequest(req: any): Promise<boolean> {
  const token = getBearerToken(req);
  if (!token) return false;
  try {
    const payload = jwt.verify(token, JWT_SECRET) as SessionPayload;
    if ((payload as any).purpose || payload.role !== 'admin') return false;
    return !(await isTokenBlacklisted(token, payload));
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
