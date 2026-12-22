import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_TTL_SECONDS = 12 * 60 * 60;

function getSecret() {
  const secret = process.env.AUTH_TOKEN_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('AUTH_TOKEN_SECRET must be configured with at least 32 characters');
  }
  return secret;
}

export function createAuthToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  const payload = Buffer.from(JSON.stringify({ sub: String(userId), iat: now, exp: now + TOKEN_TTL_SECONDS })).toString('base64url');
  const signature = createHmac('sha256', getSecret()).update(payload).digest('base64url');
  return `${payload}.${signature}`;
}

export function verifyAuthToken(token) {
  if (typeof token !== 'string' || token.length > 2048) return null;
  const [payload, signature, extra] = token.split('.');
  if (!payload || !signature || extra !== undefined) return null;

  let expected;
  try {
    expected = createHmac('sha256', getSecret()).update(payload).digest();
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return null;
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    const now = Math.floor(Date.now() / 1000);
    if (!claims.sub || !/^\d+$/.test(claims.sub) || !Number.isInteger(claims.iat) || !Number.isInteger(claims.exp) || claims.iat > now + 60 || claims.exp <= now || claims.exp <= claims.iat || !Number.isSafeInteger(Number(claims.sub)) || Number(claims.sub) <= 0) return null;
    return { userId: Number(claims.sub), expiresAt: claims.exp };
  } catch {
    return null;
  }
}

export function requireAuth(req, res, next) {
  const authorization = req.headers.authorization || '';
  const match = authorization.match(/^Bearer (.+)$/i);
  const claims = match ? verifyAuthToken(match[1]) : null;
  if (!claims) return res.status(401).json({ error: 'Authentication required' });
  req.auth = claims;
  next();
}
