import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import { initDB, getDB } from './backend/db/index.js';
import authRoutes from './backend/routes/auth.js';
import bookingRoutes from './backend/routes/bookings.js';
import testimonialRoutes from './backend/routes/testimonials.js';
import couponRoutes from './backend/routes/coupons.js';
import adminRoutes from './backend/routes/admin.js';
import pricingRoutes from './backend/routes/pricing.js';
import proxyMiddleware from 'express-http-proxy';
import { validateAuthConfig } from './backend/utils/tokenUtils.js';
import { validateOTPConfig } from './backend/utils/otpUtils.js';
import { detectRegionFromRequest, getMarkupMultiplier, refreshPricingCache } from './backend/utils/pricingUtils.js';

// Fail fast at startup in production if required secrets are missing or too weak
validateAuthConfig();
validateOTPConfig();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
// Trust the first proxy hop (e.g., Render) so req.ip cannot be spoofed via raw X-Forwarded-For
app.set('trust proxy', 1);

// Basic security headers (zero dependencies, ~0 ms overhead)
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
// Use PORT env variable if available, otherwise use 3001 for dev, 5000 for production
const PORT = parseInt(process.env.PORT || (process.env.NODE_ENV === 'production' ? '5000' : '3001'));

// Middleware - Restrict CORS to trusted origins (allows no-Origin clients like Postman/server-to-server)
const defaultAllowedOrigins = [
  'https://www.storiesbyfoot.com',
  'https://storiesbyfoot.com',
  'http://localhost:5000',
  'http://localhost:3001',
  'http://127.0.0.1:5000',
  'http://127.0.0.1:3001',
];
const envAllowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
const ALLOWED_ORIGINS = new Set([...defaultAllowedOrigins, ...envAllowedOrigins]);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || ALLOWED_ORIGINS.has(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'userId'],
  credentials: false
}));
app.use(express.json());

// Initialize database and warm in-memory pricing cache
initDB()
  .then(async (db) => {
    const { getDB } = await import('./backend/db/index.js');
    await refreshPricingCache(db || getDB());
  })
  .catch(err => {
    console.error('Failed to initialize database:', err);
    process.exit(1);
  });

// Periodic cleanup of expired OTPs (every 10 minutes)
setInterval(async () => {
  try {
    const { getDB } = await import('./backend/db/index.js');
    const db = getDB();
    if (db && typeof db.deleteExpiredOTPs === 'function') {
      const deletedCount = await db.deleteExpiredOTPs();
      if (deletedCount > 0) {
        console.log(`🗑️ Cleanup: Deleted ${deletedCount} expired OTP(s)`);
      }
    }
  } catch (error) {
    console.error('❌ OTP cleanup error:', error);
  }
}, 10 * 60 * 1000); // 10 minutes

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/testimonials', testimonialRoutes);
app.use('/api/coupons', couponRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/pricing', pricingRoutes);

// Health check: verify both the API process and its database connection.
// Support GET (JSON response) and HEAD (status only) for uptime monitors.
const healthCheckHandler = async (req, res) => {
  try {
    await getDB().checkHealth();
    return res.status(200).json({ status: 'ok', message: 'Server and database are running' });
  } catch (error) {
    console.error('Health check failed:', error.message);
    return res.status(503).json({ status: 'error', message: 'Database unavailable' });
  }
};

app.get('/api/health', healthCheckHandler);
app.head('/api/health', healthCheckHandler);

// Region detection endpoint (query override disabled in production to prevent markup bypass)
app.get('/api/region', (req, res) => {
  const region = detectRegionFromRequest(req);
  res.json({
    region,
    markupMultiplier: getMarkupMultiplier(region),
  });
});

// Return JSON 404 for unknown API endpoints (instead of Express default HTML error page)
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found' });
});

// Return clean JSON errors (prevents leaking HTML stack traces and internal file paths)
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  if (err.type === 'entity.too.large' || err.status === 413) {
    return res.status(413).json({ error: 'Request payload is too large' });
  }
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({ error: 'Invalid JSON payload' });
  }
  console.error('Unhandled server error:', err);
  return res.status(err.status || 500).json({ error: 'Internal server error' });
});

// Serve frontend
if (process.env.NODE_ENV === 'production') {
  // Production: Serve static files from dist folder
  const distPath = path.join(__dirname, 'dist');
  app.use(express.static(distPath));

  // SPA: Send index.html for any non-API route
  app.get('*', (req, res) => {
    res.sendFile(path.join(distPath, 'index.html'));
  });
} else {
  // Development: Proxy non-API requests to Vite dev server
  const viteUrl = process.env.VITE_DEV_SERVER_URL || 'http://localhost:5000';

  app.use((req, res, next) => {
    // Skip proxying for API routes - they're handled by Express
    if (req.path.startsWith('/api')) {
      return next();
    }

    // Proxy everything else to Vite dev server
    proxyMiddleware(viteUrl, {
      proxyReqPathResolver: (req) => req.path + req.url.slice(req.path.length),
    })(req, res, next);
  });
}

// Start server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`✅ Backend server running on http://0.0.0.0:${PORT}`);
  if (process.env.NODE_ENV === 'production') {
    console.log(`📦 Production mode: Serving static files from ./dist`);
  } else {
    console.log(`🚀 Development mode:`);
    console.log(`   Access app from: http://0.0.0.0:${PORT}`);
    console.log(`   Frontend: Vite dev server (http://localhost:5000)`);
    console.log(`   API endpoint: http://0.0.0.0:${PORT}/api`);
    console.log(`   Non-API requests proxy to Vite`);
  }
});
