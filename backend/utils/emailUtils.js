import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const disposableDomainsList = require('disposable-email-domains');
const DISPOSABLE_DOMAINS = new Set(disposableDomainsList.map((d) => String(d).toLowerCase()));

const EMAIL_FORMAT_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/**
 * Check whether an email's domain (or any parent domain) is a known disposable/temp email service.
 */
export function isDisposableEmail(email) {
  if (!email || typeof email !== 'string') return false;
  const parts = email.trim().toLowerCase().split('@');
  if (parts.length !== 2) return false;
  const domain = parts[1];
  const labels = domain.split('.');

  for (let i = 0; i <= labels.length - 2; i++) {
    const candidate = labels.slice(i).join('.');
    if (DISPOSABLE_DOMAINS.has(candidate)) {
      return true;
    }
  }
  return false;
}

/**
 * Validate email syntax and reject disposable/temp domains.
 * Returns { valid: true } or { valid: false, error: string, code: string }.
 */
export async function validateEmailForSignup(email) {
  const trimmed = String(email || '').trim().toLowerCase();

  if (!EMAIL_FORMAT_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: 'Please enter a valid email address.',
      code: 'INVALID_EMAIL_FORMAT',
    };
  }

  if (isDisposableEmail(trimmed)) {
    return {
      valid: false,
      error: 'Temporary or disposable email addresses are not allowed. Please use a permanent email.',
      code: 'DISPOSABLE_EMAIL',
    };
  }

  return { valid: true };
}
