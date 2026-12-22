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

// Cache real-time API results per domain for 24h (capped at 5,000 entries to prevent memory leaks)
const DOMAIN_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const DOMAIN_CACHE_MAX_SIZE = 5000;
const domainReputationCache = new Map();

function setCachedDomain(domain, isDisposable) {
  const now = Date.now();
  if (domainReputationCache.has(domain)) {
    domainReputationCache.delete(domain);
  } else if (domainReputationCache.size >= DOMAIN_CACHE_MAX_SIZE) {
    // First remove expired entries
    for (const [key, entry] of domainReputationCache) {
      if (entry.expiresAt <= now) {
        domainReputationCache.delete(key);
      }
    }
    // If still at capacity, evict oldest entry (FIFO / Map insertion order)
    if (domainReputationCache.size >= DOMAIN_CACHE_MAX_SIZE) {
      const oldestKey = domainReputationCache.keys().next().value;
      if (oldestKey !== undefined) {
        domainReputationCache.delete(oldestKey);
      }
    }
  }
  domainReputationCache.set(domain, {
    isDisposable,
    expiresAt: now + DOMAIN_CACHE_TTL_MS,
  });
}

const EMAIL_FORMAT_REGEX = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

/**
- Check whether an email's domain (or any parent domain) is a known disposable/temp email service.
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

const API_TIMEOUT_MS = 1500;
const MX_TIMEOUT_MS = 1500;

/**
- Check real-time free disposable email APIs (MailCheck.ai + DeBounce) in parallel.
- Returns true immediately as soon as either API flags the domain, without waiting for the slower one.
 */
async function checkRealtimeDisposableApis(email, domain) {
  if (TRUSTED_DOMAINS.has(domain)) return false;

  const cached = domainReputationCache.get(domain);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.isDisposable;
  }

  return new Promise((resolve) => {
    let settled = false;
    let remaining = 2;
    let anyResponded = false;

    const finish = (isDisposable, shouldCache = true) => {
      if (settled) return;
      settled = true;
      if (shouldCache) {
        setCachedDomain(domain, isDisposable);
      }
      resolve(isDisposable);
    };

    const handleResult = (data, isFlagged) => {
      if (data) anyResponded = true;
      if (isFlagged) {
        finish(true, true);
        return;
      }
      remaining -= 1;
      if (remaining === 0) {
        finish(false, anyResponded);
      }
    };

    fetchJsonWithTimeout(
      `https://api.mailcheck.ai/domain/${encodeURIComponent(domain)}`,
      API_TIMEOUT_MS
    ).then((res) =>
      handleResult(res, Boolean(res && (res.disposable === true || res.spam === true)))
    );

    fetchJsonWithTimeout(
      `https://disposable.debounce.io/?email=${encodeURIComponent(email)}`,
      API_TIMEOUT_MS
    ).then((res) =>
      handleResult(res, Boolean(res && (res.disposable === true || res.disposable === 'true')))
    );
  });
}

/**
- Validate email syntax, reject disposable/temp domains (offline + real-time APIs),
- and verify the domain has MX records in parallel for minimum latency.
- Returns { valid: true } or { valid: false, error: string, code: string }.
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

  // Layer 1: Offline static list (0ms, 121,570+ known disposable domains + subdomains)
  if (isDisposableEmail(trimmed)) {
    return {
      valid: false,
      error: 'Temporary or disposable email addresses are not allowed. Please use a permanent email.',
      code: 'DISPOSABLE_EMAIL',
    };
  }

  const domain = trimmed.split('@')[1];
  if (TRUSTED_DOMAINS.has(domain)) {
    return { valid: true };
  }

  // Layers 2 & 3 in parallel with short-circuit: reject immediately as soon as either MX or API fails
  return new Promise((resolve) => {
    let settled = false;
    let remaining = 2;

    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve(result);
    };

    const doneOne = () => {
      remaining -= 1;
      if (remaining === 0) {
        finish({ valid: true });
      }
    };

    resolveMxWithTimeout(domain, MX_TIMEOUT_MS)
      .then((records) => {
        const hasValidMx =
          Array.isArray(records) &&
          records.some((r) => {
            const exchange = typeof r?.exchange === 'string' ? r.exchange.trim() : '';
            return exchange !== '' && exchange !== '.';
          });
        if (!hasValidMx) {
          finish({
            valid: false,
            error: 'This email domain does not exist or cannot receive emails.',
            code: 'INVALID_EMAIL_DOMAIN',
          });
          return;
        }
        doneOne();
      })
      .catch((err) => {
        if (err.code === 'ENOTFOUND' || err.code === 'ENODATA') {
          finish({
            valid: false,
            error: 'This email domain does not exist or cannot receive emails.',
            code: 'INVALID_EMAIL_DOMAIN',
          });
          return;
        }
        console.warn(`⚠️ MX lookup skipped for ${domain} (${err.code || err.message})`);
        doneOne();
      });

    checkRealtimeDisposableApis(trimmed, domain).then((isRealtimeDisposable) => {
      if (isRealtimeDisposable) {
        finish({
          valid: false,
          error: 'Temporary or disposable email addresses are not allowed. Please use a permanent email.',
          code: 'DISPOSABLE_EMAIL',
        });
        return;
      }
      doneOne();
    });
  });
}
