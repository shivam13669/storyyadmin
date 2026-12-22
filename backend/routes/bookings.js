import express from 'express';
import { BookingRepository } from '../repositories/BookingRepository.js';
import { requireAdmin, requireAuth, requireSelfOrAdmin } from '../utils/tokenUtils.js';

const router = express.Router();

/**
 * POST /api/bookings
 * Create a new booking
 */
router.post('/', requireAuth, async (req, res) => {
  try {
    const { userId, tripName, bookingDate, tripDate, status = 'pending', details, couponId } = req.body;

    // Validate required fields
    if (!userId || !tripName || !bookingDate || !tripDate) {
      return res.status(400).json({ error: 'Missing required fields: userId, tripName, bookingDate, tripDate' });
    }

    if (req.authUser.role !== 'admin' && req.authUser.id !== Number(userId)) {
      return res.status(403).json({ error: 'Forbidden - Cannot create booking for another user' });
    }

    // Regular users cannot self-confirm bookings; always force 'pending'
    const safeStatus = req.authUser.role === 'admin' ? status : 'pending';

    let booking;
    let coupon = null;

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
        parsedCouponId
      );
      booking = result.booking;
      coupon = result.coupon;
    } else {
      booking = await BookingRepository.create(
        userId,
        tripName,
        bookingDate,
        tripDate,
        safeStatus,
        details
      );
    }

    console.log(`✅ Booking created: ${booking.id} for user ${userId}`);

    res.status(201).json({
      message: 'Booking created successfully',
      booking,
      ...(coupon ? { coupon } : {})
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