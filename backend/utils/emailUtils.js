import dns from 'dns/promises';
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

function resolveMxWithTimeout(domain, timeoutMs = 3000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('DNS MX lookup timed out');
      err.code = 'ETIMEOUT';
      reject(err);
    }, timeoutMs);

    dns.resolveMx(domain)
      .then((records) => {
        clearTimeout(timer);
        resolve(records);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

/**
 * Validate email syntax, reject disposable/temp domains, and verify the domain has MX records.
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

  const domain = trimmed.split('@')[1];
  try {
    const mxRecords = await resolveMxWithTimeout(domain, 3000);
    if (!mxRecords || mxRecords.length === 0) {
      return {
        valid: false,
        error: 'This email domain cannot receive emails. Please enter a valid email address.',
        code: 'INVALID_EMAIL_DOMAIN',
      };
    }
  } catch (err) {
    // Only reject when DNS explicitly confirms the domain/MX record does not exist
    if (err.code === 'ENOTFOUND' || err.code === 'ENODATA') {
      return {
        valid: false,
        error: 'This email domain does not exist or cannot receive emails.',
        code: 'INVALID_EMAIL_DOMAIN',
      };
    }
    // Fail open on transient DNS timeouts/network errors so legitimate users are not blocked
    console.warn(`⚠️ MX lookup skipped for ${domain} (${err.code || err.message})`);
  }

  return { valid: true };
}
