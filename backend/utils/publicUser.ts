import { User } from '../../frontend/src/types';

// Password reset details must never leave the server, not even to the account owner or an admin
export const toPublicUser = ({ resetToken, resetTokenExpires, ...user }: User): User => user;
