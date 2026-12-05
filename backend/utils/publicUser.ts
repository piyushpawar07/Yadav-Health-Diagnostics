import { User } from '../../frontend/src/types';

// The user fields that may leave the server, even to the account owner or an admin.
// Password reset details and the Google account id stay private; the client only learns whether Google is linked.
export function toPublicUser(user: User): User {
  const { resetToken, resetTokenExpires, googleId, ...rest } = user;
  return { ...rest, googleLinked: !!googleId };
}

export const publicUser = toPublicUser;
