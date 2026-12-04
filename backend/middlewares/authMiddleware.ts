import { readDbAsync } from '../models/db';
import jwt from 'jsonwebtoken';

// This value was once the default and is public in the git history, so it is never accepted
const LEAKED_SECRET = 'yadav-diagnostics-ultra-secret-key-2026';
const MIN_SECRET_LENGTH = 32;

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

export function authenticateToken(req: any, res: any, next: any) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ error: 'Authentication token is required' });
  }

  jwt.verify(token, getJwtSecret(), async (err: any, user: any) => {
    if (err) {
      return res.status(403).json({ error: 'Invalid or expired token' });
    }
    try {
      const db = await readDbAsync();
      const account = db.users.find(u => u.id === user.id);
      if (!account) return res.status(403).json({ error: 'Invalid or expired token' });
      req.user = { ...user, role: account.role };
      next();
    } catch { res.status(503).json({ error: 'Account verification is unavailable.' }); }
  });
}

export function requireAdmin(req: any, res: any, next: any) {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    res.status(403).json({ error: 'Access denied. Administrator privileges required.' });
  }
}
