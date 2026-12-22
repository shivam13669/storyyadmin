import crypto from 'node:crypto';
import { getDB } from '../db/index.js';

const AUTH_TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MIN_SECRET_LENGTH = 32;
const AUTH_STATUS_CACHE_TTL_MS = 30 * 1000; // 30 seconds
const AUTH_STATUS_CACHE_MAX_SIZE = 1000;
const authStatusCache = new Map();

function getAuthSecret() {
  const configuredSecret =
    process.env.AUTH_TOKEN_SECRET ||
    process.env.JWT_SECRET ||
    process.env.SIGNUP_TOKEN_SECRET;

  if (configuredSecret) {
    if (process.env.NODE_ENV === 'production' && configuredSecret.length < MIN_SECRET_LENGTH) {
      throw new Error(
        `AUTH_TOKEN_SECRET must be at least ${MIN_SECRET_LENGTH} characters in production.`
      );
    }
    return configuredSecret;
  }

  if (process.env.NODE_ENV === 'production') {
    throw new Error(
      'AUTH_TOKEN_SECRET must be set in production environment variables.'
    );
  }

  return process.env.DATABASE_URL || 'sbf-local-dev-auth-secret';
}

/**
 * Validate required authentication secret configuration at server startup.
 */
export function validateAuthConfig() {
  getAuthSecret();
}

function setCachedUserStatus(userId, status) {
  const now = Date.now();
  if (authStatusCache.has(userId)) {
    authStatusCache.delete(userId);
  } else if (authStatusCache.size >= AUTH_STATUS_CACHE_MAX_SIZE) {
    for (const [key, entry] of authStatusCache) {
      if (entry.expiresAt <= now) authStatusCache.delete(key);
    }
    if (authStatusCache.size >= AUTH_STATUS_CACHE_MAX_SIZE) {
      const oldestKey = authStatusCache.keys().next().value;
      if (oldestKey !== undefined) authStatusCache.delete(oldestKey);
    }
  }
  authStatusCache.set(userId, { ...status, expiresAt: now + AUTH_STATUS_CACHE_TTL_MS });
}

/**
 * Immediately invalidate cached role/suspension status for a user (e.g., on suspend/delete).
 */
export function invalidateAuthUserCache(userId) {
  authStatusCache.delete(Number(userId));
}

async function getLiveUserStatus(userId) {
  const id = Number(userId);
  const cached = authStatusCache.get(id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached;
  }

  const db = getDB();
  const user = await db.getUserById(id);
  const status = user
    ? { exists: true, role: user.role, isSuspended: Boolean(user.isSuspended) }
    : { exists: false, role: null, isSuspended: true };

  setCachedUserStatus(id, status);
  return status;
}

/**
 * Create a stateless HMAC-SHA256 signed auth token.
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
 * Require a valid signed Bearer token (and verify account isn't suspended via 30s cache).
 */
export async function requireAuth(req, res, next) {
  try {
    const token = extractBearerToken(req);
    const authUser = verifyAuthToken(token);
    if (!authUser) {
      return res.status(401).json({ error: 'Unauthorized - Please log in again' });
    }
    const liveStatus = await getLiveUserStatus(authUser.id);
    if (!liveStatus.exists || liveStatus.isSuspended) {
      return res.status(403).json({ error: 'Your account is no longer active' });
    }
    req.authUser = { ...authUser, role: liveStatus.role };
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Require a valid signed Bearer token AND live admin role (30s cached, instant invalidation on suspend/delete).
 */
export async function requireAdmin(req, res, next) {
  try {
    const token = extractBearerToken(req);
    const authUser = verifyAuthToken(token);
    if (!authUser) {
      return res.status(401).json({ error: 'Unauthorized - Admin login required' });
    }
    const liveStatus = await getLiveUserStatus(authUser.id);
    if (!liveStatus.exists || liveStatus.isSuspended) {
      return res.status(403).json({ error: 'Your account is no longer active' });
    }
    if (liveStatus.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden - Admin access required' });
    }
    req.authUser = { ...authUser, role: liveStatus.role };
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Require either the resource owner (matching userId) or an active admin.
 */
export function requireSelfOrAdmin(getTargetUserId) {
  return async (req, res, next) => {
    try {
      const token = extractBearerToken(req);
      const authUser = verifyAuthToken(token);
      if (!authUser) {
        return res.status(401).json({ error: 'Unauthorized - Please log in again' });
      }
      const liveStatus = await getLiveUserStatus(authUser.id);
      if (!liveStatus.exists || liveStatus.isSuspended) {
        return res.status(403).json({ error: 'Your account is no longer active' });
      }
      const targetId = Number(getTargetUserId(req));
      if (liveStatus.role !== 'admin' && authUser.id !== targetId) {
        return res.status(403).json({ error: 'Forbidden - Access denied' });
      }
      req.authUser = { ...authUser, role: liveStatus.role };
      next();
    } catch (error) {
      next(error);
    }
  };
}
