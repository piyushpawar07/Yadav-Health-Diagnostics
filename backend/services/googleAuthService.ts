import { OAuth2Client } from 'google-auth-library';

// OAuth client IDs (not secrets) whose ID tokens this backend accepts: the website's Web client,
// and the mobile app's Android/iOS/Web clients. Comma separated.
// This is separate from GOOGLE_CLIENT_ID, which belongs to the Gmail API used for sending email.
function allowedClientIds(): string[] {
  return (process.env.GOOGLE_SIGNIN_CLIENT_IDS || '')
    .split(',')
    .map(id => id.trim())
    .filter(Boolean);
}

const client = new OAuth2Client();

export interface VerifiedGoogleIdentity {
  sub: string;        // Google's stable account id: the only value used to identify the account
  email: string;
  emailVerified: boolean;
  name: string;
}

export class GoogleAuthConfigError extends Error {}
export class GoogleTokenError extends Error {}

export function isGoogleSignInConfigured(): boolean {
  return allowedClientIds().length > 0;
}

// Checks the signature, expiry, issuer and audience of a Google ID token with Google's public keys.
// Nothing else the client sends (email, name, role, user id) is trusted.
export async function verifyGoogleIdToken(idToken: string): Promise<VerifiedGoogleIdentity> {
  const audience = allowedClientIds();
  if (audience.length === 0) {
    throw new GoogleAuthConfigError('GOOGLE_SIGNIN_CLIENT_IDS is not configured on the server.');
  }

  let payload;
  try {
    const ticket = await client.verifyIdToken({ idToken, audience });
    payload = ticket.getPayload();
  } catch (err: any) {
    throw new GoogleTokenError(err?.message || 'Google token verification failed');
  }

  if (!payload || !payload.sub || !payload.email) {
    throw new GoogleTokenError('Google token is missing the account id or email');
  }

  return {
    sub: payload.sub,
    email: payload.email.toLowerCase().trim(),
    emailVerified: payload.email_verified === true,
    name: (payload.name || payload.email.split('@')[0]).trim(),
  };
}
