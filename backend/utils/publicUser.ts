import { User } from '../../frontend/src/types';

// The user fields that may leave the server. Reset tokens and the Google account id stay private.
export function publicUser(user: User): User {
  const { resetToken, resetTokenExpires, googleId, ...rest } = user;
  return { ...rest, googleLinked: !!googleId };
}
