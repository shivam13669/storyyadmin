import express from 'express';
import { createVerify, createHash, randomBytes } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { UserRepository } from '../repositories/UserRepository.js';
import { sendOTPEmail } from '../services/emailService.js';
import {
  generateOTP,
  getOTPExpirationTime,
  hashOTP,
  verifyOTP,
  checkOTPSendLimit,
  checkResendCooldown,
  checkWrongAttemptLimit,
  checkEmailBlock,
  createSignupVerificationToken,
  verifySignupVerificationToken
} from '../utils/otpUtils.js';
import { getDB } from '../db/index.js';
import { validateEmailForSignup } from '../utils/emailUtils.js';
import { validatePasswordStrength } from '../utils/passwordUtils.js';
import { validateMobileNumber } from '../utils/phoneUtils.js';
import {
  signAuthToken,
  requireAuth,
  requireAdmin,
  requireSelfOrAdmin,
  invalidateAuthUserCache
} from '../utils/tokenUtils.js';
import { createRateLimiter } from '../utils/rateLimit.js';

const router = express.Router();
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;
const loginRateLimit = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 15,
  message: 'Too many login attempts. Please try again in 15 minutes.',
});

let googleCertCache = {
  certs: null,
  expiresAt: 0
};
let googleCertFetchPromise = null;

async function getGoogleCertificates() {
  if (googleCertCache.certs && Date.now() < googleCertCache.expiresAt) {
    return googleCertCache.certs;
  }

  // Coalesce simultaneous cold-cache requests into one Google certificate fetch.
  if (!googleCertFetchPromise) {
    googleCertFetchPromise = (async () => {
      const response = await fetch('https://www.googleapis.com/oauth2/v1/certs', {
        signal: AbortSignal.timeout(5000)
      });
      if (!response.ok) {
        throw new Error('Unable to verify Google credential');
      }

      const certs = await response.json();
      const cacheControl = response.headers.get('cache-control') || '';
      const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
      const maxAgeSeconds = maxAgeMatch ? Math.min(Number(maxAgeMatch[1]), 86400) : 300;

      googleCertCache = {
        certs,
        expiresAt: Date.now() + Math.max(maxAgeSeconds, 60) * 1000
      };
      return certs;
    })().finally(() => {
      googleCertFetchPromise = null;
    });
  }

  return googleCertFetchPromise;
}

// Warm the certificate cache in the background after startup. Login verification
// still uses the same lazy-fetch path if this best-effort request fails.
void getGoogleCertificates().catch(() => {});

async function verifyGoogleCredential(credential) {
  if (typeof credential !== 'string' || credential.length > 16384) {
    throw new Error('Invalid Google credential');
  }

  const parts = credential.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Google credential');
  }

  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8'));
  } catch {
    throw new Error('Invalid Google credential');
  }

  if (header.alg !== 'RS256' || typeof header.kid !== 'string') {
    throw new Error('Invalid Google credential');
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  if (!clientId) {
    throw new Error('Google sign-in is not configured on the server');
  }

  const googleCerts = await getGoogleCertificates();
  const certificate = googleCerts[header.kid];
  if (!certificate) {
    googleCertCache.expiresAt = 0;
    throw new Error('Invalid Google credential');
  }

  const verifier = createVerify('RSA-SHA256');
  verifier.update(parts[0] + '.' + parts[1]);
  verifier.end();

  let signatureValid = false;
  try {
    signatureValid = verifier.verify(certificate, Buffer.from(parts[2], 'base64url'));
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    throw new Error('Invalid Google credential');
  }

  const now = Math.floor(Date.now() / 1000);
  const issuerValid = payload.iss === 'accounts.google.com' || payload.iss === 'https://accounts.google.com';
  const audienceValid = payload.aud === clientId;
  const authorizedPartyValid = !payload.azp || payload.azp === clientId;

  if (
    !issuerValid ||
    !audienceValid ||
    !authorizedPartyValid ||
    typeof payload.exp !== 'number' ||
    payload.exp <= now ||
    (typeof payload.iat === 'number' && payload.iat > now + 300) ||
    typeof payload.sub !== 'string' ||
    !payload.sub ||
    typeof payload.email !== 'string' ||
    payload.email_verified !== true
  ) {
    throw new Error('Invalid or expired Google credential');
  }

  return payload;
}


function calculateAgeFromDateOfBirth(dateOfBirth) {
  if (!dateOfBirth) return null;

  const [yearStr, monthStr, dayStr] = dateOfBirth.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!year || !month || !day) return null;

  const today = new Date();
  const birthdayThisYear = new Date(today.getFullYear(), month - 1, day);
  let age = today.getFullYear() - year;

  if (today < birthdayThisYear) {
    age -= 1;
  }

  return age;
}

/**
 * POST /api/auth/signup
 * Register a new user
 */
router.post('/signup', async (req, res) => {
  try {
    const { fullName, email, password, mobileNumber, countryCode, verificationToken } = req.body;

    // Validate input
    if (!fullName || !email || !password || !mobileNumber || !countryCode) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Require proof that this email completed OTP verification before creating an account
    const tokenCheck = verifySignupVerificationToken(verificationToken, email);
    if (!tokenCheck.valid) {
      return res.status(403).json({
        error: 'Please verify your email with OTP before signing up.',
        code: 'OTP_VERIFICATION_REQUIRED'
      });
    }

    // Validate mobile number for the selected country (length + prefix)
    const phoneCheck = validateMobileNumber(mobileNumber, countryCode);
    if (!phoneCheck.valid) {
      return res.status(400).json({ error: phoneCheck.error, code: phoneCheck.code });
    }

    // Validate password strength before the potentially slower email-domain check.
    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.error, code: passwordCheck.code });
    }

    // Block disposable/temp emails and invalid domains.
    const emailCheck = await validateEmailForSignup(email);
    if (!emailCheck.valid) {
      return res.status(400).json({ error: emailCheck.error, code: emailCheck.code });
    }

    // Create user through repository
    const user = await UserRepository.create(fullName, email, password, mobileNumber, countryCode);

    console.log(`✅ User created: ${email}`);

    res.status(201).json({
      message: 'User created successfully',
      user
    });
  } catch (error) {
    console.error('Signup error:', error);

    if (error.message.includes('already registered') || error.message.includes('already registered')) {
      return res.status(409).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/login
 * Authenticate user
 */
router.post('/login', loginRateLimit, async (req, res) => {
  const loginStartedAt = performance.now();
  const phaseTimings = {};
  let phaseStartedAt = loginStartedAt;

  // Emit aggregate and phase timings without logging credentials or personal data.
  res.once('finish', () => {
    const totalMs = Number((performance.now() - loginStartedAt).toFixed(1));
    const phases = Object.entries(phaseTimings)
      .map(([name, duration]) => `${name}=${duration}ms`)
      .join(' ');
    console.info(`[AUTH_LOGIN_TIMING] total=${totalMs}ms ${phases}`.trim());
  });

  const markPhase = (name) => {
    const now = performance.now();
    phaseTimings[name] = Number((now - phaseStartedAt).toFixed(1));
    phaseStartedAt = now;
  };

  try {
    const { email, password } = req.body;

    // Validate input
    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    const emailLower = email.trim().toLowerCase();
    // Avoid logging personal email addresses.

    // Get user by email (includes password for verification)
    const user = await UserRepository.getByEmail(emailLower);
    markPhase('user_lookup');

    if (!user) {
      console.info('[AUTH_LOGIN] User lookup did not match.');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    console.info('[AUTH_LOGIN] User lookup succeeded.');

    // Check if user is suspended
    if (user.isSuspended) {
      return res.status(403).json({ error: 'Your account has been suspended' });
    }

    // Verify password
    console.info('[AUTH_LOGIN] Verifying password.');
    const isValidPassword = await UserRepository.verifyPassword(user.password, password);
    markPhase('password_verify');

    if (!isValidPassword) {
      console.info('[AUTH_LOGIN] Password verification failed.');
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    console.info('[AUTH_LOGIN] Password verified.');

    // Return minimal auth user data (sensitive documents are fetched via protected GET /api/auth/user/:id)
    const token = signAuthToken(user);
    markPhase('token_sign');
    res.json({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        mobileNumber: user.mobileNumber,
        countryCode: user.countryCode,
        testimonialAllowed: user.testimonialAllowed === 1,
        signupDate: user.signupDate,
        phoneLastChangedAt: user.phoneLastChangedAt || null,
        gender: user.gender || null,
        dateOfBirth: user.dateOfBirth || null,
        age: user.age ?? null,
        nationality: user.nationality || null,
        maritalStatus: user.maritalStatus || null,
        anniversary: user.anniversary || null,
        state: user.state || null,
        district: user.district || null
      }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/auth/user/:id
 * Get user by ID
 */
router.get('/user/:id', requireSelfOrAdmin((req) => req.params.id), async (req, res) => {
  try {
    const { id } = req.params;
    const user = await UserRepository.getById(parseInt(id));

    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * PATCH /api/auth/user/:id
 * Update user profile (fullName, personal info, and document details)
 */
router.patch('/user/:id', requireSelfOrAdmin((req) => req.params.id), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      fullName,
      mobileNumber,
      countryCode,
      gender,
      dateOfBirth,
      nationality,
      maritalStatus,
      anniversary,
      state,
      district,
      passportNumber,
      passportExpiryDate,
      passportIssuingCountry,
      panCardNumber,
      aadhaarCardNo
    } = req.body;
    const updates = {};

    console.log(`🔄 Updating user ${id} with data:`, {
      fullName, gender, dateOfBirth, nationality, maritalStatus,
      anniversary, state, district, passportNumber, passportExpiryDate,
      passportIssuingCountry, panCardNumber, aadhaarCardNo
    });

    if (fullName !== undefined) {
      if (!fullName) {
        return res.status(400).json({ error: 'Full name is required' });
      }
      updates.fullName = fullName;
    }

    if (mobileNumber !== undefined || countryCode !== undefined) {
      if (!mobileNumber || !countryCode) {
        return res.status(400).json({ error: 'Mobile number and country code are required' });
      }

      const currentUser = await UserRepository.getById(parseInt(id));
      const normalizedMobileNumber = mobileNumber.trim();
      const normalizedCountryCode = countryCode.trim().toUpperCase();
      const isPhoneActuallyChanging =
        currentUser.mobileNumber !== normalizedMobileNumber || currentUser.countryCode !== normalizedCountryCode;

      if (isPhoneActuallyChanging) {
        if (currentUser.role !== 'admin' && currentUser.phoneLastChangedAt) {
          const lastChangedAt = new Date(currentUser.phoneLastChangedAt).getTime();
          if (Date.now() - lastChangedAt < THIRTY_DAYS_MS) {
            const daysRemaining = Math.ceil((THIRTY_DAYS_MS - (Date.now() - lastChangedAt)) / (24 * 60 * 60 * 1000));
            return res.status(403).json({
              error: `Phone number can be changed again after ${daysRemaining} day${daysRemaining === 1 ? '' : 's'}`
            });
          }
        }

        if (await getDB().mobileNumberExists(normalizedMobileNumber) && currentUser.mobileNumber !== normalizedMobileNumber) {
          return res.status(409).json({ error: 'Mobile number already registered' });
        }

        updates.mobileNumber = normalizedMobileNumber;
        updates.countryCode = normalizedCountryCode;

        const hadRealPhoneBefore = !!currentUser.mobileNumber && !currentUser.mobileNumber.startsWith('GOOGLE_');
        if (currentUser.role !== 'admin' && hadRealPhoneBefore) {
          updates.phoneLastChangedAt = new Date().toISOString();
        }
      }
    }

    // Handle general information fields
    if (gender !== undefined) updates.gender = gender;
    if (dateOfBirth !== undefined) {
      updates.dateOfBirth = dateOfBirth;
      updates.age = calculateAgeFromDateOfBirth(dateOfBirth);
    }
    if (nationality !== undefined) updates.nationality = nationality;
    if (maritalStatus !== undefined) updates.maritalStatus = maritalStatus;
    if (anniversary !== undefined) updates.anniversary = anniversary;
    if (state !== undefined) updates.state = state;
    if (district !== undefined) updates.district = district;

    // Handle document fields
    if (passportNumber !== undefined) updates.passportNumber = passportNumber;
    if (passportExpiryDate !== undefined) updates.passportExpiryDate = passportExpiryDate;
    if (passportIssuingCountry !== undefined) updates.passportIssuingCountry = passportIssuingCountry;
    if (panCardNumber !== undefined) updates.panCardNumber = panCardNumber;
    if (aadhaarCardNo !== undefined) updates.aadhaarCardNo = aadhaarCardNo;

    // Handle documents array (convert to JSON string for storage)
    if (req.body.documents !== undefined) {
      updates.documents = req.body.documents ? JSON.stringify(req.body.documents) : null;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const user = await UserRepository.update(parseInt(id), updates);

    console.log(`✅ User updated: ${user.email}`);

    res.json({
      message: 'User profile updated successfully',
      user
    });
  } catch (error) {
    console.error('Update user error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * PATCH /api/auth/user/:id/documents
 * Update user document details (passport, PAN, aadhaar, and documents array)
 */
router.patch('/user/:id/documents', requireSelfOrAdmin((req) => req.params.id), async (req, res) => {
  try {
    const { id } = req.params;
    const {
      passportNumber,
      passportExpiryDate,
      passportIssuingCountry,
      panCardNumber,
      aadhaarCardNo,
      documents
    } = req.body;
    const updates = {};

    // Handle document fields
    if (passportNumber !== undefined) updates.passportNumber = passportNumber;
    if (passportExpiryDate !== undefined) updates.passportExpiryDate = passportExpiryDate;
    if (passportIssuingCountry !== undefined) updates.passportIssuingCountry = passportIssuingCountry;
    if (panCardNumber !== undefined) updates.panCardNumber = panCardNumber;
    if (aadhaarCardNo !== undefined) updates.aadhaarCardNo = aadhaarCardNo;

    // Handle documents array (convert to JSON string for storage)
    if (documents !== undefined) {
      updates.documents = documents && documents.length > 0 ? JSON.stringify(documents) : null;
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    const user = await UserRepository.update(parseInt(id), updates);

    console.log(`✅ User documents updated: ${user.email}`);

    res.json({
      message: 'User documents updated successfully',
      user
    });
  } catch (error) {
    console.error('Update user documents error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/auth/users
 * Get all users (admin endpoint)
 */
router.get('/users', requireAdmin, async (req, res) => {
  try {
    const users = await UserRepository.getAll();
    res.json({ users });
  } catch (error) {
    console.error('Get all users error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/users/:id/toggle-testimonial
 * Toggle testimonial permission for a user
 */
router.post('/users/:id/toggle-testimonial', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const testimonialAllowed = await UserRepository.toggleTestimonialPermission(userId);

    res.json({ message: 'Testimonial permission toggled', testimonialAllowed });
  } catch (error) {
    console.error('Toggle testimonial permission error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/users/:id/suspend
 * Suspend a user
 */
router.post('/users/:id/suspend', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    await UserRepository.suspend(userId);
    invalidateAuthUserCache(userId);

    res.json({ message: 'User suspended' });
  } catch (error) {
    console.error('Suspend user error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    if (error.message.includes('Cannot suspend')) {
      return res.status(403).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/users/:id/unsuspend
 * Unsuspend a user
 */
router.post('/users/:id/unsuspend', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    await UserRepository.unsuspend(userId);
    invalidateAuthUserCache(userId);

    res.json({ message: 'User unsuspended' });
  } catch (error) {
    console.error('Unsuspend user error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/auth/users/:id
 * Delete a user
 */
router.delete('/users/:id', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    await UserRepository.delete(userId);
    invalidateAuthUserCache(userId);

    res.json({ message: 'User deleted' });
  } catch (error) {
    console.error('Delete user error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    if (error.message.includes('Cannot delete')) {
      return res.status(403).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/users/:id/reset-password
 * Reset user password (admin function)
 */
router.post('/users/:id/reset-password', requireAdmin, async (req, res) => {
  try {
    const userId = parseInt(req.params.id);
    const { password } = req.body;

    const passwordCheck = validatePasswordStrength(password);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.error, code: passwordCheck.code });
    }

    await UserRepository.resetPassword(userId, password);

    res.json({ message: 'Password reset' });
  } catch (error) {
    console.error('Reset password error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    res.status(400).json({ error: error.message });
  }
});

/**
 * POST /api/auth/change-password
 * Change user password
 */
router.post('/change-password', requireAuth, async (req, res) => {
  try {
    const userId = req.authUser.id;
    const { oldPassword, newPassword } = req.body;

    if (!userId) {
      return res.status(401).json({ error: 'User not authenticated' });
    }

    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Old password and new password required' });
    }

    const passwordCheck = validatePasswordStrength(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.error, code: passwordCheck.code });
    }

    await UserRepository.changePassword(parseInt(userId), oldPassword, newPassword);

    res.json({ message: 'Password changed successfully' });
  } catch (error) {
    console.error('Change password error:', error);

    if (error.message.includes('not found')) {
      return res.status(404).json({ error: error.message });
    }

    if (error.message.includes('incorrect') || error.message.includes('different')) {
      return res.status(400).json({ error: error.message });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/send-otp
 * Send OTP to email (for signup verification or password reset)
 * Body: { email, purpose: 'signup' | 'password-reset' }
 */
router.post('/send-otp', async (req, res) => {
  try {
    const { email, purpose = 'signup', mobileNumber, countryCode } = req.body;

    // Validate input
    if (!email) {
      return res.status(400).json({ error: 'Email is required' });
    }

    const emailLower = email.trim().toLowerCase();
    const db = getDB();
    console.info('[AUTH_OTP] Sending OTP.', { purpose });

    if (purpose === 'signup' && (!mobileNumber || !countryCode)) {
      return res.status(400).json({ error: 'Mobile number and country code are required' });
    }

    if (purpose === 'signup') {
      const phoneCheck = validateMobileNumber(mobileNumber, countryCode);
      if (!phoneCheck.valid) {
        return res.status(400).json({ error: phoneCheck.error, code: phoneCheck.code });
      }
    }

    // Run fast database checks in parallel before any external email-domain validation.
    const [
      activeBlock,
      sendHistory,
      lastOTP,
      emailAlreadyExists,
      mobileAlreadyExists,
      resetUser,
    ] = await Promise.all([
      db.getActiveOTPBlock(emailLower),
      db.getOTPSendHistory(emailLower, purpose, 24),
      db.getOTP(emailLower),
      purpose === 'signup' ? db.emailExists(emailLower) : Promise.resolve(false),
      purpose === 'signup' ? db.mobileNumberExists(mobileNumber) : Promise.resolve(false),
      purpose === 'password-reset' ? UserRepository.getByEmail(emailLower) : Promise.resolve(null),
    ]);

    // Check if email is currently blocked
    if (activeBlock) {
      const blockStatus = checkEmailBlock(activeBlock);
      if (blockStatus.blocked) {
        return res.status(429).json({
          error: `OTP limit reached. Try again in ${blockStatus.remaining} minute${blockStatus.remaining !== 1 ? 's' : ''}.`,
          code: 'EMAIL_BLOCKED',
          remainingMinutes: blockStatus.remaining
        });
      }
    }

    // Check OTP send history for daily limit (3 per email per purpose per 24h)
    const sendLimitCheck = checkOTPSendLimit(sendHistory, 3);
    if (sendLimitCheck.exceeded) {
      return res.status(429).json({
        error: 'OTP limit reached. Try again in 24 hours.',
        code: 'DAILY_LIMIT_EXCEEDED'
      });
    }

    // Check resend cooldown (30 seconds)
    if (lastOTP) {
      const cooldownCheck = checkResendCooldown(lastOTP, 30);
      if (!cooldownCheck.allowed) {
        return res.status(429).json({
          error: `Please wait ${cooldownCheck.remaining} second${cooldownCheck.remaining !== 1 ? 's' : ''} before requesting another OTP.`,
          code: 'RESEND_COOLDOWN',
          remainingSeconds: cooldownCheck.remaining
        });
      }
    }

    // If this is for signup, reject duplicates before the slower external email-domain check.
    if (purpose === 'signup') {
      if (emailAlreadyExists) {
        return res.status(409).json({ error: 'Email already registered' });
      }

      if (mobileAlreadyExists) {
        return res.status(409).json({ error: 'Mobile number already registered' });
      }

      const emailCheck = await validateEmailForSignup(emailLower);
      if (!emailCheck.valid) {
        return res.status(400).json({ error: emailCheck.error, code: emailCheck.code });
      }
    }

    // If this is for password reset, verify email exists
    if (purpose === 'password-reset' && !resetUser) {
      return res.status(404).json({ error: 'This email doesn\'t associated to any account' });
    }

    // Generate OTP
    const otp = generateOTP();
    const expiresAt = getOTPExpirationTime();

    // Store keyed HMAC hash of OTP in database (never plaintext)
    await db.storeOTP(emailLower, hashOTP(otp, emailLower), expiresAt, purpose);

    // Send OTP via email
    await sendOTPEmail(emailLower, otp);

    res.json({
      message: 'OTP sent successfully',
      email: emailLower,
      expiresIn: '5 minutes',
      remaining: sendLimitCheck.remaining - 1
    });
  } catch (error) {
    console.error('Send OTP error:', error);

    if (error.message.includes('Failed to send OTP email')) {
      return res.status(500).json({ error: 'Failed to send OTP. Please try again.' });
    }

    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/verify-otp
 * Verify OTP code (for signup or password reset)
 */
router.post('/verify-otp', async (req, res) => {
  try {
    const { email, otp } = req.body;

    // Validate input
    if (!email || !otp) {
      return res.status(400).json({ error: 'Email and OTP are required' });
    }

    const emailLower = email.trim().toLowerCase();
    const db = getDB();
    console.info('[AUTH_OTP] Verifying OTP.');

    // Check if email is currently blocked
    const activeBlock = await db.getActiveOTPBlock(emailLower);
    if (activeBlock) {
      const blockStatus = checkEmailBlock(activeBlock);
      if (blockStatus.blocked) {
        return res.status(429).json({
          error: `Too many wrong attempts. Try again in ${blockStatus.remaining} minute${blockStatus.remaining !== 1 ? 's' : ''}.`,
          code: 'EMAIL_BLOCKED_ATTEMPTS'
        });
      }
    }

    // Get stored OTP from database
    const storedOTPData = await db.getOTP(emailLower);

    if (!storedOTPData) {
      return res.status(400).json({ error: 'Please request a new OTP.' });
    }

    // Verify OTP (bound to email hash)
    const verificationResult = verifyOTP(otp, storedOTPData.otp, storedOTPData.expiresAt, emailLower);

    if (!verificationResult.success) {
      // Record the failed attempt
      await db.recordOTPAttempt(emailLower, storedOTPData.id, storedOTPData.purpose, false);

      // Get recent attempts for this OTP
      const attempts = await db.getRecentOTPAttempts(emailLower, storedOTPData.id);
      const attemptCheck = checkWrongAttemptLimit(attempts, 3);

      // If OTP expired, delete it from database and return
      if (verificationResult.code === 'OTP_EXPIRED') {
        await db.deleteOTP(emailLower);
        console.info('[AUTH_OTP] Expired OTP deleted.');
        return res.status(400).json({ error: verificationResult.message });
      }

      // If wrong OTP attempts exceed limit (3 strikes)
      if (attemptCheck.exceeded) {
        // Invalidate the current OTP
        await db.deleteOTP(emailLower);

        // Check if this is repeated abuse (multiple blocks in 24h)
        const failedBlocksInDay = await db.getFailedAttemptBlocksInDay(emailLower);
        const blockDuration = failedBlocksInDay >= 2 ? 24 * 60 : 15; // 24 hours if 3+ blocks, else 15 minutes

        // Add OTP block
        await db.addOTPBlock(emailLower, `Too many wrong attempts (${attemptCheck.wrongAttempts})`, blockDuration);

        console.info('[AUTH_OTP] Attempt limit exceeded.', { blockDuration });

        return res.status(429).json({
          error: `Too many wrong attempts. Try again in ${blockDuration === 1440 ? '24 hours' : '15 minutes'}.`,
          code: 'TOO_MANY_WRONG_ATTEMPTS'
        });
      }

      // Show remaining attempts (1st and 2nd wrong)
      const remainingAttempts = attemptCheck.remaining;
      console.info('[AUTH_OTP] Incorrect code.', { remainingAttempts });

      return res.status(400).json({
        error: `Invalid OTP. Please check and try again. (${remainingAttempts} attempt${remainingAttempts !== 1 ? 's' : ''} remaining)`,
        code: 'INVALID_OTP',
        attemptsRemaining: remainingAttempts
      });
    }

    // Record successful attempt and consume the OTP.
    await db.recordOTPAttempt(emailLower, storedOTPData.id, storedOTPData.purpose, true);
    await db.deleteOTP(emailLower);

    // A password-reset OTP must produce a short-lived, single-use capability.
    // The raw token is returned once; only its SHA-256 hash is stored.
    let resetToken;
    let verificationToken;
    if (storedOTPData.purpose === 'password-reset') {
      resetToken = randomBytes(32).toString('base64url');
      const tokenHash = createHash('sha256').update(resetToken).digest('hex');
      const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
      await db.storePasswordResetToken(emailLower, tokenHash, expiresAt);
    } else if (storedOTPData.purpose === 'signup') {
      verificationToken = createSignupVerificationToken(emailLower);
    }

    res.json({
      message: 'OTP verified successfully',
      email: emailLower,
      verified: true,
      purpose: storedOTPData.purpose,
      ...(resetToken ? { resetToken } : {}),
      ...(verificationToken ? { verificationToken } : {})
    });
  } catch (error) {
    console.error('Verify OTP error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * POST /api/auth/reset-password-with-email
 * Reset password by email (after OTP verification for forgot password flow)
 */
router.post('/reset-password-with-email', async (req, res) => {
  try {
    const { resetToken, newPassword } = req.body;

    if (typeof resetToken !== 'string' || resetToken.length < 40 || resetToken.length > 128 || !newPassword) {
      return res.status(400).json({ error: 'A valid password-reset verification is required.' });
    }

    const passwordCheck = validatePasswordStrength(newPassword);
    if (!passwordCheck.valid) {
      return res.status(400).json({ error: passwordCheck.error, code: passwordCheck.code });
    }

    const tokenHash = createHash('sha256').update(resetToken).digest('hex');
    const db = getDB();
    const email = await db.consumePasswordResetToken(tokenHash);
    if (!email) {
      return res.status(400).json({ error: 'Password-reset verification is invalid or expired. Please request a new OTP.' });
    }
    const user = await UserRepository.getByEmail(email);
    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    await UserRepository.resetPassword(user.id, newPassword);

    res.json({ message: 'Password reset successfully' });
  } catch (error) {
    console.error('Reset password error:', error);
    if (error.message.includes('must be at least')) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: 'Unable to reset password. Please try again.' });
  }
});

/**
 * POST /api/auth/google
 * Handle Google OAuth login/signup
 */
router.post('/google', async (req, res) => {

  try {
    const { credential } = req.body;

    if (!credential) {
      return res.status(400).json({ error: 'Google credential required' });
    }
    let googleData;
    try {
      googleData = await verifyGoogleCredential(credential);
    } catch (error) {
      if (error.message === 'Google sign-in is not configured on the server') {
        console.error('[GOOGLE_AUTH_CONFIG] GOOGLE_CLIENT_ID is missing');
        return res.status(503).json({ error: 'Google sign-in is temporarily unavailable' });
      }
      return res.status(401).json({ error: 'Invalid Google credential' });
    }
    const user = await UserRepository.googleLogin(googleData);

    const token = signAuthToken(user);
    res.json({
      message: 'Google login successful',
      token,
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        mobileNumber: user.mobileNumber,
        countryCode: user.countryCode,
        testimonialAllowed: user.testimonialAllowed === 1,
        signupDate: user.signupDate,
        phoneLastChangedAt: user.phoneLastChangedAt || null,
        gender: user.gender || null,
        dateOfBirth: user.dateOfBirth || null,
        age: user.age ?? null,
        nationality: user.nationality || null,
        maritalStatus: user.maritalStatus || null,
        anniversary: user.anniversary || null,
        state: user.state || null,
        district: user.district || null
      }
    });
  } catch (error) {
    if (error.message.includes('suspended')) {
      return res.status(403).json({ error: error.message });
    }

    console.error('Google login error:', error);
    res.status(500).json({ error: 'Google login failed' });
  }
});

export default router;