// Limits how often one IP address can call a route, to slow down password guessing and email spam.
// Counts are kept in memory, which suits the single Render server. They reset when the server restarts.

import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';

interface Window {
  count: number;
  resetAt: number;
}

export function rateLimit({ name, max, windowMs, message, keyFor, refundServerErrors = false }: {
  name: string; max: number; windowMs: number; message: string;
  keyFor?: (req: any) => string; refundServerErrors?: boolean;
}) {
  const windows = new Map<string, Window>();

  return (req: any, res: any, next: any) => {
    const now = Date.now();

    // Drop finished windows now and then, so memory does not grow over time
    if (windows.size > 5000) {
      for (const [key, w] of windows) if (w.resetAt <= now) windows.delete(key);
    }

    const key = `${name}:${keyFor ? keyFor(req) : req.ip}`;
    let w = windows.get(key);
    if (!w || w.resetAt <= now) {
      w = { count: 0, resetAt: now + windowMs };
      windows.set(key, w);
    }
    if (w.count >= max) {
      const retryAfterSeconds = Math.ceil((w.resetAt - now) / 1000);
      res.set('Retry-After', String(retryAfterSeconds));
      const minutes = Math.ceil(retryAfterSeconds / 60);
      return res.status(429).json({ error: message.replace('{minutes}', String(minutes)), retryAfterSeconds, code: 'RATE_LIMITED', params: { minutes } });
    }
    w.count += 1;
    if (refundServerErrors) {
      const countedWindow = w;
      // Reserve before sending mail to limit concurrent requests; release only on server/delivery failure.
      res.once('finish', () => {
        if (res.statusCode >= 500) countedWindow.count = Math.max(0, countedWindow.count - 1);
      });
    }
    next();
  };
}

const MINUTE = 60 * 1000;

export const loginLimit = rateLimit({
  name: 'login', max: 10, windowMs: 15 * MINUTE,
  message: 'Too many sign-in attempts. Please wait 15 minutes and try again.',
});

export const registerLimit = rateLimit({
  name: 'register', max: 5, windowMs: 60 * MINUTE,
  message: 'Too many new accounts from this network. Please try again in an hour.',
});

export function createForgotPasswordLimits() {
  return [
    rateLimit({
      name: 'forgot-network', max: 30, windowMs: 60 * MINUTE, refundServerErrors: true,
      message: 'Too many password reset requests from this network. Try again in {minutes} minute(s).',
    }),
    rateLimit({
      name: 'forgot-identifier', max: 5, windowMs: 60 * MINUTE, refundServerErrors: true,
      // Same rules for known and unknown identifiers; no database lookup or account-existence disclosure.
      keyFor: req => {
        const raw = typeof req.body?.emailOrPhone === 'string' ? req.body.emailOrPhone.trim().toLowerCase() : '';
        const identifier = raw.includes('@') ? raw : raw.replace(/\D/g, '').slice(-10);
        return createHash('sha256').update(identifier || '<invalid>').digest('hex');
      },
      message: 'Too many password reset requests for these details. Try again in {minutes} minute(s).',
    }),
  ];
}

export const forgotPasswordLimit = createForgotPasswordLimits();

export const resetPasswordLimit = rateLimit({
  name: 'reset', max: 10, windowMs: 15 * MINUTE,
  message: 'Too many attempts. Please wait 15 minutes and try again.',
});

export const googleSignInLimit = rateLimit({
  name: 'google', max: 30, windowMs: 15 * MINUTE,
  message: 'Too many sign-in attempts. Please wait {minutes} minute(s) and try again.',
});

// Connecting Google to an existing account checks that account's password, so it is limited like a login:
// per network (shared with /login, so it gives no extra guesses) and per account (slows guessing from many networks).
export const googleLinkAccountLimit = rateLimit({
  name: 'google-link-account', max: 5, windowMs: 15 * MINUTE,
  // The ticket is verified later by the controller; here it only picks which account the attempt counts against
  keyFor: req => {
    const decoded: any = typeof req.body?.linkToken === 'string' ? jwt.decode(req.body.linkToken) : null;
    return typeof decoded?.userId === 'string' ? decoded.userId : '<invalid>';
  },
  message: 'Too many password attempts for this account. Please wait {minutes} minute(s) and try again.',
});
