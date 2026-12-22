import express from 'express';
import { getDB } from '../db/index.js';
import { validatePasswordStrength } from '../utils/passwordUtils.js';
import { validateMobileNumber } from '../utils/phoneUtils.js';

const router = express.Router();

/**
 * GET /api/admin/health
 * Health check endpoint (no auth required)
 */
router.get('/health', (req, res) => {
  res.json({ status: 'ok', message: 'Admin routes are working' });
});

/**
 * Middleware to check if user is admin
 */
async function isAdmin(req, res, next) {
  try {
    // Get userId from header (sent by frontend)
    // Express converts header names to lowercase
    const userIdHeader = req.headers.userid;

    if (!userIdHeader) {
      console.warn('⚠️ Admin request missing userid header');
      return res.status(401).json({ error: 'Unauthorized - User ID required' });
    }

    const userId = parseInt(userIdHeader);

    if (!userId || isNaN(userId)) {
      console.warn('⚠️ Admin request invalid userid:', userIdHeader);
      return res.status(401).json({ error: 'Unauthorized - Invalid User ID' });
    }

    const db = getDB();
    const user = await db.getUserById(userId);

    if (!user) {
      console.warn(`⚠️ User not found: ${userId}`);
      return res.status(401).json({ error: 'User not found' });
    }

    if (user.role !== 'admin') {
      console.warn(`⚠️ Non-admin user ${userId} attempted admin access`);
      return res.status(403).json({ error: 'Forbidden - Admin access required' });
    }

    console.log(`✅ Admin request authorized for user: ${user.email}`);

    // Attach user to request for use in route handlers
    req.user = user;
    next();
  } catch (error) {
    console.error('❌ Admin check error:', error);
    res.status(500).json({ error: error.message });
  }
}

/**
 * POST /api/admin/create-admin
 * Create a new admin user
 */
router.post('/create-admin', async (req, res) => {
  try {
    const {
      full_name,
      email,
      country_code,
      mobile_number,
      password,
      admin_type,
      state,
      district
    } = req.body;

    if (!full_name || !email || !password) {
      return res.status(400).json({ error: 'Name, email and password are required' });
    }

    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.error, code: passwordCheck.code });
    }

    if (mobile_number) {
      const phoneCheck = validateMobileNumber(mobile_number, country_code || 'IN');
      if (!phoneCheck.valid) {
        return res.status(400).json({ error: phoneCheck.error, code: phoneCheck.code });
      }
    }

    const db = getDB();
    const existing = await db.getUserByEmail(email.trim().toLowerCase());
    if (existing) {
      return res.status(400).json({ error: 'An account with this email already exists' });
    }

    const newUser = await db.createUser({
      fullName: full_name,
      email: email.trim().toLowerCase(),
      password,
      mobileNumber: mobile_number || '0000000000',
      countryCode: country_code || 'IN',
      role: 'admin',
      testimonialAllowed: 1,
      isSuspended: 0
    });

    if (state || district) {
      try {
        await db.updateUserProfile(newUser.id, { state, district });
      } catch (e) {
        console.warn('Could not update admin state/district:', e);
      }
    }

    console.log(`👤 New admin user created: ${newUser.email}`);

    res.status(201).json({
      message: 'Admin user created successfully',
      user: {
        id: newUser.id,
        full_name: newUser.fullName,
        email: newUser.email,
        role: newUser.role
      }
    });
  } catch (error) {
    console.error('❌ Create admin error:', error);
    res.status(500).json({ error: error.message || 'Failed to create admin user' });
  }
});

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
