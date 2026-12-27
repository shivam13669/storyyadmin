import crypto from 'crypto';

const MIN_SECRET_LENGTH = 32;

function getEncryptionKey() {
  const secret =
    process.env.OTP_HASH_SECRET ||
    process.env.SIGNUP_TOKEN_SECRET ||
    process.env.AUTH_TOKEN_SECRET;

  if (!secret && process.env.NODE_ENV === 'production') {
    throw new Error('OTP_HASH_SECRET (or SIGNUP_TOKEN_SECRET / AUTH_TOKEN_SECRET) must be configured for encrypted OTP email delivery.');
  }
  if (secret && process.env.NODE_ENV === 'production' && secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`OTP encryption secret must be at least ${MIN_SECRET_LENGTH} characters in production.`);
  }
  return crypto.createHash('sha256').update(secret || 'sbf-local-dev-otp-secret').digest();
}

export function encryptOTPForEmail(otp) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const ciphertext = Buffer.concat([cipher.update(String(otp), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [iv, tag, ciphertext].map(part => part.toString('base64url')).join('.');
}

export function decryptOTPForEmail(payload) {
  const [ivPart, tagPart, ciphertextPart] = String(payload || '').split('.');
  if (!ivPart || !tagPart || !ciphertextPart) throw new Error('Invalid encrypted OTP email payload');
  const decipher = crypto.createDecipheriv('aes-256-gcm', getEncryptionKey(), Buffer.from(ivPart, 'base64url'));
  decipher.setAuthTag(Buffer.from(tagPart, 'base64url'));
  return Buffer.concat([
    decipher.update(Buffer.from(ciphertextPart, 'base64url')),
    decipher.final()
  ]).toString('utf8');
}
