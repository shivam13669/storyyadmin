import express from 'express';
import { getDB } from '../db/index.js';
import { verifyAuthToken } from '../middleware/auth.js';

const router = express.Router();

/**
 * GET /api/admin/health
 * Health check endpoint (no auth required)
 */
router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Admin routes are working' });
});

/**
 * Verify a signed session, then read the current role from the database.
 * The database role is authoritative so manual role changes/revocations apply immediately.
 */
async function isAdmin(req, res, next) {
  try {
    const authorization = req.headers.authorization || '';
    const match = authorization.match(/^Bearer (.+)$/i);
    const claims = match ? verifyAuthToken(match[1]) : null;
    if (!claims) return res.status(401).json({ error: 'Authentication required' });

    const user = await getDB().getUserById(claims.userId);
    if (!user || user.isSuspended) {
      return res.status(401).json({ error: 'User session is no longer valid' });
    }
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Admin access required' });
    }

    req.user = user;
    return next();
  } catch (error) {
    console.error('Admin authorization error:', error);
    return res.status(500).json({ error: 'Unable to verify admin access' });
  }
}

/**
 * GET /api/admin/otp/customer/:email
 * Get OTP statistics for a specific customer
 */
router.get('/otp/customer/:email', isAdmin, async (req, res) => {
  try {
    const rawEmail = req.params.email;
    if (!rawEmail || rawEmail === '[object Object]' || !rawEmail.trim()) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
    const email = rawEmail.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email address. Mobile numbers and plain text are not supported.' });
    }
    const db = getDB();

    // Get OTP send history (24h and 7d)
    const sendHistory24h = await db.getOTPSendHistory(email, 'signup', 24);
    const sendHistory7d = await db.getOTPSendHistory(email, 'signup', 24 * 7);
    const passwordResetHistory24h = await db.getOTPSendHistory(email, 'password-reset', 24);
    const passwordResetHistory7d = await db.getOTPSendHistory(email, 'password-reset', 24 * 7);

    // Get current active block
    const activeBlock = await db.getActiveOTPBlock(email);

    // Get failed attempt blocks in last 24h
    const failedBlocksInDay = await db.getFailedAttemptBlocksInDay(email);

    res.json({
      email,
      signup: {
        sentToday: sendHistory24h.length,
        sentThisWeek: sendHistory7d.length,
        history24h: sendHistory24h,
      },
      passwordReset: {
        sentToday: passwordResetHistory24h.length,
        sentThisWeek: passwordResetHistory7d.length,
        history24h: passwordResetHistory24h,
      },
      activeBlock,
      failedAttemptsBlocksInDay: failedBlocksInDay,
    });
  } catch (error) {
    console.error('Get customer OTP stats error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/admin/otp/block/:email
 * Remove OTP block for an email (admin override)
 */
router.delete('/otp/block/:email', isAdmin, async (req, res) => {
  try {
    const rawEmail = req.params.email;
    if (!rawEmail || rawEmail === '[object Object]' || !rawEmail.trim()) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
    const email = rawEmail.trim().toLowerCase();
    const db = getDB();

    const removed = await db.removeOTPBlock(email);

    res.json({
      message: 'OTP block removed successfully',
      email,
      blockRemoved: removed
    });
  } catch (error) {
    console.error('Remove OTP block error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/admin/otp/reset-send-limit/:email/:purpose
 * Reset OTP send history for a specific purpose (admin override)
 */
router.post('/otp/reset-send-limit/:email/:purpose', isAdmin, async (req, res) => {
  try {
    const rawEmail = req.params.email;
    if (!rawEmail || rawEmail === '[object Object]' || !rawEmail.trim()) {
      return res.status(400).json({ error: 'Valid email address is required' });
    }
    const email = rawEmail.trim().toLowerCase();
    let purpose = req.params.purpose; // 'signup' or 'password-reset'

    console.log(`🔧 Admin reset OTP limit for: ${email} (purpose: "${purpose}")`);

    // Normalize purpose - handle 'password_reset' to 'password-reset'
    if (purpose === 'password_reset') {
      purpose = 'password-reset';
    }

    if (!['signup', 'password-reset'].includes(purpose)) {
      console.error(`❌ Invalid purpose received: "${purpose}"`);
      return res.status(400).json({ error: 'Invalid purpose. Must be "signup" or "password-reset".' });
    }

    const db = getDB();

    // Get current send history before clearing
    const sendHistoryBefore = await db.getOTPSendHistory(email, purpose, 24);
    console.log(`📊 Send history before clear: ${sendHistoryBefore.length} records for ${purpose}`);

    // Clear OTP send history to reset the daily limit
    console.log(`📝 Clearing OTP send history for ${email} (${purpose})...`);
    await db.clearOTPSendHistory(email, purpose);

    // Verify it was cleared
    const sendHistoryAfter = await db.getOTPSendHistory(email, purpose, 24);
    console.log(`✅ Send history after clear: ${sendHistoryAfter.length} records for ${purpose}`);

    // Also remove any active OTP and blocks
    console.log(`🗑️  Removing OTP and blocks...`);
    await db.deleteOTP(email);
    await db.removeOTPBlock(email);

    console.log(`✅ OTP limit reset complete for ${email}`);
    res.json({
      message: `OTP send limit reset for ${purpose}`,
      email,
      purpose,
      note: 'User can now request a new OTP',
      debug: {
        recordsCleared: sendHistoryBefore.length,
        recordsRemaining: sendHistoryAfter.length
      }
    });
  } catch (error) {
    console.error('❌ Reset send limit error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/admin/otp/blocked-emails
 * Get list of all currently blocked emails
 */
router.get('/otp/blocked-emails', isAdmin, async (req, res) => {
  try {
    const db = getDB();
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;
    const offset = (page - 1) * limit;

    // Query blocked emails (this would need to be added to database)
    // For now, we'll query the otp_blocks table directly
    const now = new Date().toISOString();
    
    // Get all active blocks
    let blockedEmails = [];
    
    // Note: Since we don't have a direct method to get all active blocks,
    // we would need to add this to the database interface
    // For now, returning a placeholder response
    
    res.json({
      message: 'Blocked emails list',
      blockedEmails,
      pagination: {
        page,
        limit,
        total: blockedEmails.length
      },
      note: 'To implement this fully, add getActiveOTPBlocks method to database'
    });
  } catch (error) {
    console.error('Get blocked emails error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/admin/otp/clear-all-blocks
 * Clear all OTP blocks (admin override - use with caution)
 */
router.post('/otp/clear-all-blocks', isAdmin, async (req, res) => {
  try {
    // This would need a method to clear all blocks
    // For security, we should require additional confirmation
    
    res.json({
      message: 'This endpoint requires database method implementation',
      note: 'Would clear all active OTP blocks'
    });
  } catch (error) {
    console.error('Clear all blocks error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;
