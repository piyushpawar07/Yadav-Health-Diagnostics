import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { readDbAsync, writeDb } from '../models/db';
import { User } from '../../frontend/src/types';
import { sendResetEmail } from '../utils/email';
import { publicUser } from '../utils/publicUser';
import {
  issueSessionToken, issuePurposeToken, verifyPurposeToken,
  blacklistToken, BlacklistUnavailableError,
} from '../services/tokenService';
import {
  verifyGoogleIdToken, GoogleAuthConfigError, GoogleTokenError,
} from '../services/googleAuthService';

// Only a hash of the reset token is stored, so a copy of the database cannot be used to reset passwords
const hashResetToken = (token: string) => crypto.createHash('sha256').update(token).digest('hex');

// The same reply whether or not the account exists, so this form cannot be used to check who is registered
const FORGOT_PASSWORD_REPLY = 'If an account matches these details, a secure password reset link has been sent to its registered email address.';

export const register = async (req: any, res: any) => {
  const { name, email, password, phone, address } = req.body;
  
  if (!name || !email || !password || !phone) {
    return res.status(400).json({ error: 'Name, email, password, and phone number are required.', code: 'REGISTER_FIELDS_REQUIRED' });
  }

  const db = await readDbAsync();
  const lowercaseEmail = email.toLowerCase().trim();
  const userExists = db.users.find(u => u.email.toLowerCase().trim() === lowercaseEmail);
  
  if (userExists) {
    return res.status(400).json({ error: 'An account with this email already exists.', code: 'EMAIL_EXISTS' });
  }

  const userId = 'u_' + Math.random().toString(36).substr(2, 9);
  const newUser: User = {
    id: userId,
    name,
    email: lowercaseEmail,
    role: 'patient', // default role
    phone,
    address: address || '',
    createdAt: new Date().toISOString()
  };

  db.users.push(newUser);
  db.passwords[userId] = bcrypt.hashSync(password, 10);
  writeDb(db);

  const token = issueSessionToken(newUser);

  res.status(201).json({ token, user: publicUser(newUser) });
};

export const login = async (req: any, res: any) => {
  const { email, password } = req.body;
  // Which sign-in screen was used. Older clients send nothing, which means the patient screen.
  const portal = req.body.portal === 'admin' ? 'admin' : 'patient';
  
  if (!email || !password) {
    return res.status(400).json({ error: 'Email/phone and password are required.', code: 'LOGIN_FIELDS_REQUIRED' });
  }

  const db = await readDbAsync();
  const searchStr = email.toLowerCase().trim();
  
  // Find user by email OR by phone number (normalizing spaces, dashes, plus signs)
  const user = db.users.find(u => {
    const dbEmail = u.email ? u.email.toLowerCase().trim() : '';
    const dbPhone = u.phone ? u.phone.replace(/[\s\-\+]/g, '') : '';
    const cleanSearch = searchStr.replace(/[\s\-\+]/g, '');
    
    if (dbEmail === searchStr) return true;
    if (dbPhone && dbPhone === cleanSearch) return true;
    if (u.phone && u.phone.trim() === searchStr) return true;
    
    // Check last 10 digits match for robust mobile authentication
    const dbPhoneLast10 = dbPhone.slice(-10);
    const cleanSearchLast10 = cleanSearch.slice(-10);
    if (dbPhoneLast10.length === 10 && dbPhoneLast10 === cleanSearchLast10) {
      return true;
    }
    
    return false;
  });
  
  if (!user) {
    return res.status(401).json({ error: 'Invalid email/phone address or password combination.', code: 'INVALID_CREDENTIALS' });
  }

  const passwordHash = db.passwords[user.id];
  if (!passwordHash || !bcrypt.compareSync(password, passwordHash)) {
    return res.status(401).json({ error: 'Invalid email/phone address or password combination.', code: 'INVALID_CREDENTIALS' });
  }

  // Checked only after the password matches, so the role of an account is never revealed to a guesser
  if (user.role === 'admin' && portal !== 'admin') {
    return res.status(403).json({ error: 'This account cannot sign in here. Please use the staff login.', code: 'USE_STAFF_LOGIN' });
  }
  if (user.role !== 'admin' && portal === 'admin') {
    return res.status(403).json({ error: 'This login is for lab staff only. Please use the patient sign in.', code: 'STAFF_ONLY' });
  }

  const token = issueSessionToken(user);

  res.json({ token, user: publicUser(user) });
};

export const forgotPassword = async (req: any, res: any) => {
  const { emailOrPhone } = req.body;
  if (typeof emailOrPhone !== 'string' || !emailOrPhone.trim() || emailOrPhone.length > 254) {
    return res.status(400).json({ error: 'Registered Email Address is required to request a password reset.' });
  }

  const db = await readDbAsync();
  const searchStr = emailOrPhone.toLowerCase().trim();
  const user = db.users.find(u => {
    const dbEmail = u.email ? u.email.toLowerCase().trim() : '';
    const dbPhone = u.phone ? u.phone.replace(/[\s\-\+]/g, '') : '';
    const cleanSearch = searchStr.replace(/[\s\-\+]/g, '');
    
    if (dbEmail === searchStr) return true;
    if (dbPhone && dbPhone === cleanSearch) return true;
    if (u.phone && u.phone.trim() === searchStr) return true;
    
    // Check last 10 digits match for robust mobile recovery
    const dbPhoneLast10 = dbPhone.slice(-10);
    const cleanSearchLast10 = cleanSearch.slice(-10);
    if (dbPhoneLast10.length === 10 && dbPhoneLast10 === cleanSearchLast10) {
      return true;
    }
    
    return false;
  });

  if (!user || !user.email) {
    return res.json({ success: true, message: FORGOT_PASSWORD_REPLY });
  }

  // Generate secure 32-byte hex reset token. The email gets the token, the database only its hash.
  const resetToken = crypto.randomBytes(32).toString('hex');
  const resetTokenExpires = Date.now() + 3600000; // 1 hour validity

  user.resetToken = hashResetToken(resetToken);
  user.resetTokenExpires = resetTokenExpires;
  writeDb(db);

  // Calculate dynamic App URL
  const appUrl = process.env.APP_URL || req.get('origin') || `${req.protocol}://${req.get('host')}`;
  const resetUrl = `${appUrl}/?resetToken=${resetToken}`;

  try {
    await sendResetEmail(user.email, user.name, resetUrl);
    res.json({ success: true, message: FORGOT_PASSWORD_REPLY });
  } catch (error: any) {
    console.error('Reset email error:', error);
    res.status(500).json({
      error: `Failed to send the reset email (${error.message || error}). Please check the email credentials set in environment variables.`
    });
  }
};

export const validateResetToken = async (req: any, res: any) => {
  const { token } = req.query;
  if (!token) {
    return res.status(400).json({ valid: false, error: 'Token is missing.' });
  }

  const db = await readDbAsync();
  const tokenHash = hashResetToken(String(token));
  const user = db.users.find(u => u.resetToken === tokenHash);

  if (!user) {
    return res.status(400).json({ valid: false, error: 'Password reset link is invalid or has already been used.' });
  }

  if (!user.resetTokenExpires || user.resetTokenExpires < Date.now()) {
    return res.status(400).json({ valid: false, error: 'Password reset link has expired.' });
  }

  res.json({ valid: true, email: user.email });
};

export const resetPassword = async (req: any, res: any) => {
  const { token, newPassword } = req.body;
  
  if (!token || !newPassword) {
    return res.status(400).json({ error: 'Token and new password are required.' });
  }

  const db = await readDbAsync();
  const tokenHash = hashResetToken(String(token));
  const user = db.users.find(u => u.resetToken === tokenHash);

  if (!user) {
    return res.status(400).json({ error: 'Invalid or already used password reset link.' });
  }

  if (!user.resetTokenExpires || user.resetTokenExpires < Date.now()) {
    return res.status(400).json({ error: 'Password reset link has expired. Please request another.' });
  }

  // Strong password validation: At least 8 characters, 1 uppercase, 1 lowercase, 1 number, 1 special char
  const strongPasswordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#^])[A-Za-z\d@$!%*?&#^]{8,}$/;
  if (!strongPasswordRegex.test(newPassword)) {
    return res.status(400).json({
      error: 'Password must be at least 8 characters long and include at least one uppercase letter, one lowercase letter, one number, and one special character.'
    });
  }

  // Save new hashed password
  db.passwords[user.id] = bcrypt.hashSync(newPassword, 10);

  // Invalidate token
  user.resetToken = null;
  user.resetTokenExpires = null;
  writeDb(db);

  res.json({ success: true, message: 'Your password has been successfully updated. You can now log in.' });
};

export const getMe = async (req: any, res: any) => {
  const db = await readDbAsync();
  const user = db.users.find(u => u.id === req.user.id);
  
  if (!user) {
    return res.status(404).json({ error: 'User profile not found.' });
  }
  
  res.json({ user: publicUser(user) });
};

// Ends this session everywhere: the token is put on the blacklist until it would have expired.
// Works the same for email/password and Google sessions, because both use our own JWT.
export const logout = async (req: any, res: any) => {
  try {
    await blacklistToken(req.token, req.user);
  } catch (err) {
    if (err instanceof BlacklistUnavailableError) {
      console.error('[auth] Logout could not reach Redis:', err.message);
      return res.status(503).json({ error: 'Could not sign out on the server. Please try again.', code: 'SESSION_STORE_UNAVAILABLE' });
    }
    console.error('[auth] Logout failed:', err);
    return res.status(500).json({ error: 'Could not sign out on the server. Please try again.' });
  }
  res.json({ success: true });
};

// ---------------- Google Sign-In ----------------
//
// The client sends only Google's ID token. The server verifies it with Google and uses the
// verified 'sub' (Google's account id) to find the account. Email, name, role and user id
// from the client are never trusted.
//
//  - Known Google account               -> signed in (patients only).
//  - Unknown, but the email has an account -> not linked automatically. The person must
//    enter that account's password once (POST /google/link). Forgot password still works.
//  - Unknown and new email               -> the person adds a phone number, as normal
//    registration requires, then a patient account is created (POST /google/complete).
//  - Admin accounts can never sign in or be linked through Google.

const GOOGLE_SIGNUP_PURPOSE = 'google_signup';
const GOOGLE_LINK_PURPOSE = 'google_link';

interface GoogleSignupTicket { sub: string; email: string; name: string; }
interface GoogleLinkTicket { sub: string; email: string; userId: string; }

const findByEmail = (users: User[], email: string) =>
  users.find(u => (u.email || '').toLowerCase().trim() === email);

const googleAdminRefusal = (res: any) => res.status(403).json({
  error: 'Staff accounts cannot use Google sign-in. Please use the staff login.',
  code: 'GOOGLE_ADMIN_NOT_ALLOWED',
});

function handleGoogleError(err: unknown, res: any) {
  if (err instanceof GoogleAuthConfigError) {
    console.error('[auth] Google sign-in is not configured:', err.message);
    return res.status(503).json({ error: 'Google sign-in is not available right now.', code: 'GOOGLE_NOT_CONFIGURED' });
  }
  if (err instanceof GoogleTokenError) {
    console.warn('[auth] Rejected Google token:', err.message);
    return res.status(401).json({ error: 'Google sign-in could not be verified. Please try again.', code: 'GOOGLE_TOKEN_INVALID' });
  }
  console.error('[auth] Google sign-in failed:', err);
  return res.status(500).json({ error: 'Google sign-in failed. Please try again.', code: 'GOOGLE_FAILED' });
}

export const googleSignIn = async (req: any, res: any) => {
  const { credential } = req.body || {};
  if (!credential || typeof credential !== 'string') {
    return res.status(400).json({ error: 'Google credential is required.', code: 'GOOGLE_TOKEN_INVALID' });
  }

  let identity;
  try {
    identity = await verifyGoogleIdToken(credential);
  } catch (err) {
    return handleGoogleError(err, res);
  }

  if (!identity.emailVerified) {
    return res.status(403).json({ error: 'Your Google email address is not verified.', code: 'GOOGLE_EMAIL_UNVERIFIED' });
  }

  const db = await readDbAsync();

  const linked = db.users.find(u => u.googleId === identity.sub);
  if (linked) {
    if (linked.role === 'admin') return googleAdminRefusal(res);
    return res.json({ status: 'signed_in', token: issueSessionToken(linked), user: publicUser(linked) });
  }

  const existing = findByEmail(db.users, identity.email);
  if (existing) {
    if (existing.role === 'admin') return googleAdminRefusal(res);
    const linkToken = issuePurposeToken(GOOGLE_LINK_PURPOSE, { sub: identity.sub, email: identity.email, userId: existing.id }, '10m');
    return res.status(409).json({
      status: 'link_required',
      code: 'GOOGLE_LINK_REQUIRED',
      error: 'An account with this email already exists. Enter its password once to connect Google.',
      linkToken,
      email: identity.email,
    });
  }

  const signupToken = issuePurposeToken(GOOGLE_SIGNUP_PURPOSE, { sub: identity.sub, email: identity.email, name: identity.name }, '15m');
  return res.json({ status: 'signup_required', signupToken, profile: { name: identity.name, email: identity.email } });
};

export const googleCompleteSignup = async (req: any, res: any) => {
  const { signupToken, phone, address } = req.body || {};
  const ticket = typeof signupToken === 'string' ? verifyPurposeToken<GoogleSignupTicket>(signupToken, GOOGLE_SIGNUP_PURPOSE) : null;
  if (!ticket) {
    return res.status(401).json({ error: 'This Google sign-up has expired. Please continue with Google again.', code: 'GOOGLE_TICKET_EXPIRED' });
  }

  const cleanPhone = typeof phone === 'string' ? phone.trim() : '';
  if (cleanPhone.replace(/\D/g, '').length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.', code: 'PHONE_INVALID' });
  }

  const db = await readDbAsync();
  // Check again: the account may have been created since the ticket was issued
  if (db.users.some(u => u.googleId === ticket.sub) || findByEmail(db.users, ticket.email)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please continue with Google again.', code: 'EMAIL_EXISTS' });
  }

  const newUser: User = {
    id: 'u_' + crypto.randomBytes(6).toString('hex'),
    name: ticket.name,
    email: ticket.email,
    role: 'patient', // Google sign-up only ever creates patients
    phone: cleanPhone,
    address: typeof address === 'string' ? address.trim() : '',
    createdAt: new Date().toISOString(),
    googleId: ticket.sub,
  };
  // No password is stored: the person can add one later with "Forgot password"
  db.users.push(newUser);
  writeDb(db);

  res.status(201).json({ status: 'signed_in', token: issueSessionToken(newUser), user: publicUser(newUser) });
};

export const googleLinkAccount = async (req: any, res: any) => {
  const { linkToken, password } = req.body || {};
  const ticket = typeof linkToken === 'string' ? verifyPurposeToken<GoogleLinkTicket>(linkToken, GOOGLE_LINK_PURPOSE) : null;
  if (!ticket) {
    return res.status(401).json({ error: 'This request has expired. Please continue with Google again.', code: 'GOOGLE_TICKET_EXPIRED' });
  }
  if (!password || typeof password !== 'string') {
    return res.status(400).json({ error: 'Password is required.', code: 'PASSWORD_REQUIRED' });
  }

  const db = await readDbAsync();
  const user = db.users.find(u => u.id === ticket.userId);
  if (!user || (user.email || '').toLowerCase().trim() !== ticket.email) {
    return res.status(401).json({ error: 'This request has expired. Please continue with Google again.', code: 'GOOGLE_TICKET_EXPIRED' });
  }
  if (user.role === 'admin') return googleAdminRefusal(res);
  if (user.googleId && user.googleId !== ticket.sub) {
    return res.status(409).json({ error: 'This account is already connected to a different Google account.', code: 'GOOGLE_ALREADY_LINKED' });
  }
  if (db.users.some(u => u.googleId === ticket.sub && u.id !== user.id)) {
    return res.status(409).json({ error: 'This Google account is already connected to another account.', code: 'GOOGLE_ALREADY_LINKED' });
  }

  const passwordHash = db.passwords[user.id];
  if (!passwordHash) {
    return res.status(400).json({ error: 'This account has no password yet. Use "Forgot password" to set one, then try again.', code: 'NO_PASSWORD_SET' });
  }
  if (!bcrypt.compareSync(password, passwordHash)) {
    return res.status(401).json({ error: 'Incorrect password.', code: 'INVALID_PASSWORD' });
  }

  user.googleId = ticket.sub;
  writeDb(db);

  res.json({ status: 'signed_in', token: issueSessionToken(user), user: publicUser(user) });
};
