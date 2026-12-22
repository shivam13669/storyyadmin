import express from 'express';
import { BookingRepository } from '../repositories/BookingRepository.js';
import { requireAdmin, requireAuth, requireSelfOrAdmin } from '../utils/tokenUtils.js';
import { detectRegionFromRequest, calculateVerifiedBookingPrice } from '../utils/pricingUtils.js';

const router = express.Router();

/**
 * POST /api/bookings
 * Create a new booking
 */
router.post('/', requireAuth, async (req, res) => {
  try {
    const {
      userId,
      tripName,
      bookingDate,
      tripDate,
      status = 'pending',
      details,
      couponId,
      packageSlug,
      bikeId,
      seatingPreference,
      travelerCount,
    } = req.body;

    // Validate required fields
    if (!userId || !tripName || !bookingDate || !tripDate) {
      return res.status(400).json({ error: 'Missing required fields: userId, tripName, bookingDate, tripDate' });
    }

    if (req.authUser.role !== 'admin' && req.authUser.id !== Number(userId)) {
      return res.status(403).json({ error: 'Forbidden - Cannot create booking for another user' });
    }

    // Regular users cannot self-confirm bookings; always force 'pending'
    const safeStatus = req.authUser.role === 'admin' ? status : 'pending';

    // Parse optional JSON details so we can overwrite any spoofed client pricing
    let parsedDetails = null;
    if (details && typeof details === 'string') {
      try {
        parsedDetails = JSON.parse(details);
      } catch {
        parsedDetails = null;
      }
    } else if (details && typeof details === 'object') {
      parsedDetails = { ...details };
    }

    const region = detectRegionFromRequest(req);
    const effectivePackageSlug = packageSlug || parsedDetails?.packageSlug || null;
    const effectiveBikeId = bikeId || parsedDetails?.bikeId || null;
    const effectiveSeating = seatingPreference || parsedDetails?.seatingPreference || 'solo';
    const effectiveTravelerCount = travelerCount || parsedDetails?.travelerCount || 1;

    // Helper to build final persisted details with server-verified pricing
    const buildSafeDetails = (verifiedPricing) => {
      if (!verifiedPricing) return details;
      const merged = parsedDetails ? { ...parsedDetails } : {};
      merged.basePrice = verifiedPricing.basePrice;
      merged.bikePrice = verifiedPricing.bikePrice;
      merged.markupMultiplier = verifiedPricing.markupMultiplier;
      merged.markupAmount = verifiedPricing.markupAmount;
      merged.couponCode = verifiedPricing.couponCode;
      merged.discountAmount = verifiedPricing.discountAmount;
      merged.totalPrice = verifiedPricing.finalPrice;
      merged.pricingVerified = true;
      merged.verifiedPricing = verifiedPricing;
      return JSON.stringify(merged);
    };

    let booking;
    let coupon = null;
    let verifiedPricing = null;

    if (couponId !== undefined && couponId !== null && couponId !== '') {
      const parsedCouponId = Number(couponId);
      if (!Number.isInteger(parsedCouponId) || parsedCouponId <= 0) {
        return res.status(400).json({ error: 'Invalid couponId' });
      }

      const result = await BookingRepository.createWithCoupon(
        userId,
        tripName,
        bookingDate,
        tripDate,
        safeStatus,
        details,
        parsedCouponId,
        (redeemedCoupon) => {
          verifiedPricing = calculateVerifiedBookingPrice({
            packageSlug: effectivePackageSlug,
            tripName,
            bikeId: effectiveBikeId,
            seatingPreference: effectiveSeating,
            travelerCount: effectiveTravelerCount,
            region,
            coupon: redeemedCoupon,
          });
          return buildSafeDetails(verifiedPricing);
        }
      );
      booking = result.booking;
      coupon = result.coupon;
    } else {
      verifiedPricing = calculateVerifiedBookingPrice({
        packageSlug: effectivePackageSlug,
        tripName,
        bikeId: effectiveBikeId,
        seatingPreference: effectiveSeating,
        travelerCount: effectiveTravelerCount,
        region,
        coupon: null,
      });

      const safeDetails = buildSafeDetails(verifiedPricing);

      booking = await BookingRepository.create(
        userId,
        tripName,
        bookingDate,
        tripDate,
        safeStatus,
        safeDetails
      );
    }

    console.log(`✅ Booking created: ${booking.id} for user ${userId}`);

    res.status(201).json({
      message: 'Booking created successfully',
      booking,
      ...(coupon ? { coupon } : {}),
      ...(verifiedPricing ? { verifiedPricing } : {})
    });
  } catch (error) {
    console.error('Create booking error:', error);
    if (error.message.includes('Coupon not found')) {
      return res.status(404).json({ error: error.message });
    }
    if (
      error.message.includes('Coupon is inactive') ||
      error.message.includes('Coupon has expired') ||
      error.message.includes('Coupon usage limit reached')
    ) {
      return res.status(400).json({ error: error.message });
    }
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/bookings
 * Get all bookings
 */
router.get('/', requireAdmin, async (req, res) => {
  try {
    const bookings = await BookingRepository.getAll();
    res.json({ bookings });
  } catch (error) {
    console.error('Get all bookings error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * GET /api/bookings/user/:userId
 * Get bookings for a specific user
 */
router.get('/user/:userId', requireSelfOrAdmin((req) => req.params.userId), async (req, res) => {
  try {
    const userId = parseInt(req.params.userId);
    const bookings = await BookingRepository.getByUserId(userId);

    res.json({ bookings });
  } catch (error) {
    console.error('Get user bookings error:', error);
    res.status(500).json({ error: error.message });
  }
});

/**
 * DELETE /api/bookings/:id
 * Delete a booking
 */
router.delete('/:id', requireAdmin, async (req, res) => {
  try {
    const bookingId = parseInt(req.params.id);
    await BookingRepository.delete(bookingId);

    console.log(`✅ Booking deleted: ${bookingId}`);

    res.json({ message: 'Booking deleted successfully' });
  } catch (error) {
    console.error('Delete booking error:', error);
    res.status(500).json({ error: error.message });
  }
});

export default router;