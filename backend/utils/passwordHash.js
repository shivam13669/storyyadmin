import bcrypt from 'bcrypt';

// Keep the work factor consistent across signup, password reset, and password changes.
// Cost 10 is retained to preserve the existing security level and stored-hash compatibility.
export const PASSWORD_HASH_ROUNDS = 10;

export function hashUserPassword(password) {
  return bcrypt.hash(password, PASSWORD_HASH_ROUNDS);
}

export function verifyUserPassword(password, hashedPassword) {
  return bcrypt.compare(password, hashedPassword);
}
