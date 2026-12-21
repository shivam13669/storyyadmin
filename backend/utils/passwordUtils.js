const MAX_PASSWORD_LENGTH = 128;

/**
 * Validate password strength matching frontend requirements:
 * - Between 8 and 128 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
export function validatePasswordStrength(password) {
  if (!password || typeof password !== 'string') {
    return {
      valid: false,
      error: 'Password is required.',
      code: 'WEAK_PASSWORD',
    };
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return {
      valid: false,
      error: `Password must not exceed ${MAX_PASSWORD_LENGTH} characters.`,
      code: 'PASSWORD_TOO_LONG',
    };
  }

  const meetsAll =
    password.length >= 8 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);

  if (!meetsAll) {
    return {
      valid: false,
      error:
        'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character.',
      code: 'WEAK_PASSWORD',
    };
  }

  return { valid: true };
}
