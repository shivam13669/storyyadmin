import dns from 'dns/promises';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
const disposableDomainsList = require('disposable-email-domains');
const DISPOSABLE_DOMAINS = new Set(disposableDomainsList.map((d) => String(d).toLowerCase()));

const TRUSTED_DOMAINS = new Set([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.in',
  'yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'zoho.com',
  'zohomail.in',
  'rediffmail.com',
]);

// Cache real-time API results per domain for 24h to keep lookups fast and avoid rate limits
const DOMAIN_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const domainReputationCache = new Map();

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

async function fetchJsonWithTimeout(url, timeoutMs = 3000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Check real-time free disposable email APIs (MailCheck.ai + DeBounce)
 * to catch newer/rotating temp domains like necub.com not yet in the static npm list.
 */
async function checkRealtimeDisposableApis(email, domain) {
  if (TRUSTED_DOMAINS.has(domain)) return false;

  const cached = domainReputationCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.isDisposable;
  }

  const [mailcheckRes, debounceRes] = await Promise.all([
    fetchJsonWithTimeout(`https://api.mailcheck.ai/domain/${encodeURIComponent(domain)}`, 3000),
    fetchJsonWithTimeout(`https://disposable.debounce.io/?email=${encodeURIComponent(email)}`, 3000),
  ]);

  const mailcheckFlagged =
    mailcheckRes && (mailcheckRes.disposable === true || mailcheckRes.spam === true);
  const debounceFlagged =
    debounceRes && (debounceRes.disposable === true || debounceRes.disposable === 'true');

  const isDisposable = Boolean(mailcheckFlagged || debounceFlagged);

  // Only cache when at least one API returned a real response
  if (mailcheckRes || debounceRes) {
    domainReputationCache.set(domain, {
      isDisposable,
      expiresAt: Date.now() + DOMAIN_CACHE_TTL_MS,
    });
  }

  return isDisposable;
}

/**
 * Validate email syntax, reject disposable/temp domains (offline + real-time APIs),
 * and verify the domain has MX records.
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

  // Layer 1: Offline static list (121,570+ known disposable domains + subdomains)
  if (isDisposableEmail(trimmed)) {
    return {
      valid: false,
      error: 'Temporary or disposable email addresses are not allowed. Please use a permanent email.',
      code: 'DISPOSABLE_EMAIL',
    };
  }

  const domain = trimmed.split('@')[1];

  // Layer 2: DNS MX record check (rejects fake/non-existent domains)
  if (!TRUSTED_DOMAINS.has(domain)) {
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
      if (err.code === 'ENOTFOUND' || err.code === 'ENODATA') {
        return {
          valid: false,
          error: 'This email domain does not exist or cannot receive emails.',
          code: 'INVALID_EMAIL_DOMAIN',
        };
      }
      console.warn(`⚠️ MX lookup skipped for ${domain} (${err.code || err.message})`);
    }
  }

  // Layer 3: Real-time disposable email APIs (catches rotating temp domains like necub.com)
  const isRealtimeDisposable = await checkRealtimeDisposableApis(trimmed, domain);
  if (isRealtimeDisposable) {
    return {
      valid: false,
      error: 'Temporary or disposable email addresses are not allowed. Please use a permanent email.',
      code: 'DISPOSABLE_EMAIL',
    };
  }

  return { valid: true };
}
