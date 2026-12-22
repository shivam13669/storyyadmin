import crypto from 'crypto';

/**
 * Generate a cryptographically secure random 6-digit OTP
 * @returns {string} 6-digit OTP code
 */
export function generateOTP() {
  return crypto.randomInt(100000, 1000000).toString();
}

/**
 * Get OTP expiration time (5 minutes from now)
 * @returns {string} ISO timestamp for expiration
 */
export function getOTPExpirationTime() {
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5 minutes
  return expiresAt.toISOString();
}

/**
 * Check if OTP has expired
 * @param {string} expiresAt - ISO timestamp of expiration
 * @returns {boolean} True if OTP has expired or date is invalid
 */
export function isOTPExpired(expiresAt) {
  if (!expiresAt) return true;
  const expiryTime = new Date(expiresAt).getTime();
  if (Number.isNaN(expiryTime)) return true;
  return Date.now() > expiryTime;
}

/**
 * Verify OTP code safely using constant-time comparison
 * @param {string} inputOTP - OTP entered by user
 * @param {string} storedOTP - OTP stored in database
 * @param {string} expiresAt - Expiration timestamp
 * @returns {Object} Verification result with status and message
 */
export function verifyOTP(inputOTP, storedOTP, expiresAt) {
  // Check if OTP has expired
  if (isOTPExpired(expiresAt)) {
    return {
      success: false,
      message: 'OTP has expired. Please request a new one.',
      code: 'OTP_EXPIRED',
    };
  }

  // Safely convert to trimmed strings to prevent crashes on null/number inputs
  const inputStr = String(inputOTP ?? '').trim();
  const storedStr = String(storedOTP ?? '').trim();

  if (!inputStr || !storedStr) {
    return {
      success: false,
      message: 'Invalid OTP. Please check and try again.',
      code: 'INVALID_OTP',
    };
  }

  // Timing-safe comparison
  const inputBuf = Buffer.from(inputStr, 'utf8');
  const storedBuf = Buffer.from(storedStr, 'utf8');

  const isMatch =
    inputBuf.length === storedBuf.length &&
    crypto.timingSafeEqual(inputBuf, storedBuf);

  if (!isMatch) {
    return {
      success: false,
      message: 'Invalid OTP. Please check and try again.',
      code: 'INVALID_OTP',
    };
  }

  return {
    success: true,
    message: 'OTP verified successfully',
    code: 'OTP_VERIFIED',
  };
}

/**
 * Check if email has exceeded OTP send limit for a specific purpose
 * @param {Array} sendHistory - Array of send history records
 * @param {number} limit - Maximum OTPs allowed (default 3)
 * @returns {Object} Check result with exceeded flag and remaining count
 */
export function checkOTPSendLimit(sendHistory = [], limit = 3) {
  const safeHistory = Array.isArray(sendHistory) ? sendHistory : [];
  const count = safeHistory.length;
  const exceeded = count >= limit;

  return {
    exceeded,
    count,
    limit,
    remaining: Math.max(0, limit - count),
  };
}

/**
 * Check if resend is allowed based on cooldown
 * @param {Object} lastOTPData - Last OTP record
 * @param {number} cooldownSeconds - Cooldown period in seconds (default 30)
 * @returns {Object} Check result with allowed flag and remaining seconds
 */
export function checkResendCooldown(lastOTPData, cooldownSeconds = 30) {
  if (!lastOTPData || !lastOTPData.createdAt) {
    return {
      allowed: true,
      remaining: 0,
    };
  }

  const createdTime = new Date(lastOTPData.createdAt).getTime();
  if (Number.isNaN(createdTime)) {
    return {
      allowed: true,
      remaining: 0,
    };
  }

  const elapsedSeconds = Math.floor((Date.now() - createdTime) / 1000);
  const remaining = Math.max(0, cooldownSeconds - elapsedSeconds);

  return {
    allowed: remaining === 0,
    remaining,
  };
}

/**
 * Check if wrong OTP attempts exceed limit
 * @param {Array} attempts - Array of attempt records
 * @param {number} limit - Maximum attempts allowed (default 3)
 * @returns {Object} Check result with exceeded flag and attempt count
 */
export function checkWrongAttemptLimit(attempts = [], limit = 3) {
  const safeAttempts = Array.isArray(attempts) ? attempts : [];
  const wrongAttempts = safeAttempts.filter((a) => !a?.isCorrect).length;
  const exceeded = wrongAttempts >= limit;

  return {
    exceeded,
    wrongAttempts,
    limit,
    remaining: Math.max(0, limit - wrongAttempts),
  };
}

/**
 * Check if email is currently blocked
 * @param {Object} activeBlock - Active block record from database
 * @returns {Object} Check result with blocked flag and remaining time
 */
export function checkEmailBlock(activeBlock) {
  if (!activeBlock || !activeBlock.unblockAt) {
    return {
      blocked: false,
      remaining: 0,
    };
  }

  const unblockTime = new Date(activeBlock.unblockAt).getTime();
  if (Number.isNaN(unblockTime)) {
    return {
      blocked: false,
      remaining: 0,
    };
  }

  const remainingMs = Math.max(0, unblockTime - Date.now());
  const remainingMinutes = Math.ceil(remainingMs / (60 * 1000));

  return {
    blocked: remainingMs > 0,
    remaining: remainingMinutes,
    unblockAt: activeBlock.unblockAt,
  };
}

function getSignupTokenSecret() {
  return (
    process.env.SIGNUP_TOKEN_SECRET ||
    process.env.JWT_SECRET ||
    process.env.DATABASE_URL ||
    'sbf-local-dev-signup-secret'
  );
}

/**
 * Create a short-lived HMAC-signed token proving an email passed signup OTP verification.
 */
export function createSignupVerificationToken(email, ttlMs = 10 * 60 * 1000) {
  const payload = Buffer.from(
    JSON.stringify({
      email: String(email || '').trim().toLowerCase(),
      purpose: 'signup',
      exp: Date.now() + ttlMs,
    }),
    'utf8'
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', getSignupTokenSecret())
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

/**
 * Verify a signup OTP verification token against the expected email address.
 */
export function verifySignupVerificationToken(token, expectedEmail) {
  if (!token || typeof token !== 'string') {
    return { valid: false, reason: 'missing' };
  }

  const parts = token.split('.');
  if (parts.length !== 2) {
    return { valid: false, reason: 'malformed' };
  }

  const [payload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSignupTokenSecret())
    .update(payload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { valid: false, reason: 'invalid_signature' };
  }

  let data;
  try {
    data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return { valid: false, reason: 'invalid_payload' };
  }

  if (data.purpose !== 'signup') {
    return { valid: false, reason: 'wrong_purpose' };
  }

  if (!data.exp || Date.now() > data.exp) {
    return { valid: false, reason: 'expired' };
  }

  const normalizedExpected = String(expectedEmail || '').trim().toLowerCase();
  if (!normalizedExpected || data.email !== normalizedExpected) {
    return { valid: false, reason: 'email_mismatch' };
  }

  return { valid: true };
}