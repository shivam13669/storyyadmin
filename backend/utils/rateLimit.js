const MAX_RATE_LIMIT_ENTRIES = 10000;

/**
 * Lightweight fixed-window in-memory rate limiter (0 external deps, no setInterval).
 */
export function createRateLimiter({ windowMs, max, message }) {
  const hits = new Map();

  return (req, res, next) => {
    // Use Express's verified req.ip (respects app.set('trust proxy', 1)) instead of trusting raw X-Forwarded-For
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();

    let entry = hits.get(ip);
    if (!entry || now > entry.resetAt) {
      if (hits.size >= MAX_RATE_LIMIT_ENTRIES) {
        for (const [key, val] of hits) {
          if (now > val.resetAt) hits.delete(key);
        }
        if (hits.size >= MAX_RATE_LIMIT_ENTRIES) {
          const oldest = hits.keys().next().value;
          if (oldest !== undefined) hits.delete(oldest);
        }
      }
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(ip, entry);
    }

    entry.count += 1;

    if (entry.count > max) {
      const retryAfterSec = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));
      res.set('Retry-After', String(retryAfterSec));
      return res.status(429).json({
        error: message || 'Too many requests. Please try again later.',
        code: 'RATE_LIMITED',
        retryAfterSeconds: retryAfterSec,
      });
    }

    next();
  };
}
