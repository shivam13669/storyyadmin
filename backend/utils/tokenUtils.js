import crypto from 'node:crypto';

const AUTH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function getAuthSecret() {
  return (
    process.env.AUTH_TOKEN_SECRET ||
    process.env.JWT_SECRET ||
    process.env.SIGNUP_TOKEN_SECRET ||
    process.env.DATABASE_URL ||
    'sbf-local-dev-auth-secret'
  );
}

/**
 * Create a stateless HMAC-SHA256 signed auth token (0 DB queries to verify).
 */
export function signAuthToken(user, ttlMs = AUTH_TOKEN_TTL_MS) {
  const payload = Buffer.from(
    JSON.stringify({
      id: user.id,
      email: String(user.email || '').trim().toLowerCase(),
      role: user.role || 'user',
      exp: Date.now() + ttlMs,
    }),
    'utf8'
  ).toString('base64url');

  const sig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(payload)
    .digest('base64url');

  return `${payload}.${sig}`;
}

/**
 * Verify an auth token using constant-time signature comparison.
 * Returns { id, email, role, exp } or null if invalid/expired.
 */
export function verifyAuthToken(token) {
  if (!token || typeof token !== 'string') return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payload, providedSig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getAuthSecret())
    .update(payload)
    .digest('base64url');

  const providedBuf = Buffer.from(providedSig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (!data?.id || !data?.exp || Date.now() > data.exp) {
      return null;
    }
    return {
      id: Number(data.id),
      email: data.email,
      role: data.role || 'user',
      exp: data.exp,
    };
  } catch {
    return null;
  }
}

export function extractBearerToken(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization;
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice(7).trim() || null;
}

/**
 * Require a valid signed Bearer token.
 */
export function requireAuth(req, res, next) {
  const token = extractBearerToken(req);
  const authUser = verifyAuthToken(token);
  if (!authUser) {
    return res.status(401).json({ error: 'Unauthorized - Please log in again' });
  }
  req.authUser = authUser;
  next();
}

/**
 * Require a valid signed Bearer token with role === 'admin'.
 */
export function requireAdmin(req, res, next) {
  const token = extractBearerToken(req);
  const authUser = verifyAuthToken(token);
  if (!authUser) {
    return res.status(401).json({ error: 'Unauthorized - Admin login required' });
  }
  if (authUser.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden - Admin access required' });
  }
  req.authUser = authUser;
  next();
}

/**
 * Require either the resource owner (matching userId) or an admin.
 */
export function requireSelfOrAdmin(getTargetUserId) {
  return (req, res, next) => {
    const token = extractBearerToken(req);
    const authUser = verifyAuthToken(token);
    if (!authUser) {
      return res.status(401).json({ error: 'Unauthorized - Please log in again' });
    }
    const targetId = Number(getTargetUserId(req));
    if (authUser.role !== 'admin' && authUser.id !== targetId) {
      return res.status(403).json({ error: 'Forbidden - Access denied' });
    }
    req.authUser = authUser;
    next();
  };
}
