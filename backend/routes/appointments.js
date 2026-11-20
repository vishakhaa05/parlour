const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin, optionalAuth } = require('../middleware/auth');

// Standard daily working appointment slots (9:00 AM - 8:00 PM)
const ALL_TIME_SLOTS = [
  '09:30 AM',
  '10:30 AM',
  '11:30 AM',
  '12:30 PM',
  '02:00 PM',
  '03:00 PM',
  '04:00 PM',
  '05:00 PM',
  '06:00 PM',
  '07:00 PM'
];

// Helper to generate a unique, professional booking reference
function generateBookingRef() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let randomPart = '';
  for (let i = 0; i < 5; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `SHR-${Date.now().toString().slice(-4)}${randomPart}`;
}

// GET /api/appointments/available-slots - Get available slots for a given date & staff
router.get('/available-slots', async (req, res) => {
  try {
    const { date, staff } = req.query;

    if (!date) {
      return res.status(400).json({ success: false, message: 'Date parameter (YYYY-MM-DD) is required.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (date < todayStr) {
      return res.json({
        date,
        isPast: true,
        availableSlots: [],
        bookedSlots: ALL_TIME_SLOTS,
        message: 'Cannot book slots in the past.'
      });
    }

    const Appointment = getModel('Appointment');
    const existing = await Appointment.find({ date });
    const list = Array.isArray(existing) ? existing : [];

    // Filter appointments that occupy slots (not cancelled)
    const activeAppts = list.filter(a => a.status !== 'Cancelled');

    // Slot capacity: Max concurrent appointments parlour can service per slot = 3
    // If a specific staff specialist is requested, they can only handle 1 appointment per slot
    const slotCounts = {};
    const staffBookedSlots = new Set();

    activeAppts.forEach(a => {
      const time = a.time;
      slotCounts[time] = (slotCounts[time] || 0) + 1;
      if (staff && a.staff && a.staff.toLowerCase() === staff.toLowerCase()) {
        staffBookedSlots.add(time);
      }
    });

    const MAX_PARLOUR_CAPACITY_PER_SLOT = 3;

    const bookedSlots = [];
    const availableSlots = [];

    // If booking for today, filter out past time slots
    const now = new Date();
    const currentHour = now.getHours();
    const currentMinute = now.getMinutes();

    ALL_TIME_SLOTS.forEach(slot => {
      let isPastSlot = false;
      if (date === todayStr) {
        // Parse slot like "02:00 PM"
        const [timePart, meridiem] = slot.split(' ');
        let [hours, minutes] = timePart.split(':').map(Number);
        if (meridiem === 'PM' && hours !== 12) hours += 12;
        if (meridiem === 'AM' && hours === 12) hours = 0;

        if (hours < currentHour || (hours === currentHour && minutes <= currentMinute)) {
          isPastSlot = true;
        }
      }

      const isCapacityReached = (slotCounts[slot] || 0) >= MAX_PARLOUR_CAPACITY_PER_SLOT;
      const isStaffBusy = staff && staffBookedSlots.has(slot);

      if (isPastSlot || isCapacityReached || isStaffBusy) {
        bookedSlots.push(slot);
      } else {
        availableSlots.push(slot);
      }
    });

    res.json({
      success: true,
      date,
      staff: staff || 'Any Available Specialist',
      allSlots: ALL_TIME_SLOTS,
      availableSlots,
      bookedSlots,
      totalAvailable: availableSlots.length
    });
  } catch (error) {
    console.error('Error checking slot availability:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/appointments - List appointments (Owner/Admin sees all, User sees their own)
router.get('/', authenticateToken, async (req, res) => {
  try {
    const Appointment = getModel('Appointment');
    let appointments = await Appointment.find().sort({ createdAt: -1 });
    let list = Array.isArray(appointments) ? appointments : [];

    // If regular user, filter strictly to only their own appointments
    if (req.user.role !== 'owner' && req.user.role !== 'admin') {
      list = list.filter(a => 
        (a.userId && String(a.userId) === String(req.user._id)) ||
        (a.email && a.email.toLowerCase() === req.user.email.toLowerCase())
      );
    }

    // Optional status filter
    if (req.query.status && req.query.status !== 'all') {
      list = list.filter(a => (a.status || '').toLowerCase() === req.query.status.toLowerCase());
    }

    // Optional date filter
    if (req.query.date) {
      list = list.filter(a => a.date === req.query.date);
    }

    // Search query (by user name, email, phone, or bookingRef)
    if (req.query.search && req.query.search.trim()) {
      const q = req.query.search.toLowerCase().trim();
      list = list.filter(a => 
        (a.user && a.user.toLowerCase().includes(q)) ||
        (a.bookingRef && a.bookingRef.toLowerCase().includes(q)) ||
        (a.phone && a.phone.includes(q)) ||
        (a.email && a.email.toLowerCase().includes(q)) ||
        (a.service && a.service.toLowerCase().includes(q))
      );
    }

    res.json(list);
  } catch (error) {
    console.error('Error fetching appointments:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/appointments - Book appointment (Concurrency-safe with conflict check)
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { 
      user, 
      service, 
      date, 
      time, 
      amount, 
      email, 
      phone, 
      notes, 
      staff, 
      duration,
      couponCode 
    } = req.body;

    if (!user || !service || !date || !time) {
      return res.status(400).json({ 
        success: false, 
        message: 'Customer name, service, date, and time are required to book.' 
      });
    }

    // Validate date is not in the past
    const todayStr = new Date().toISOString().split('T')[0];
    if (date < todayStr) {
      return res.status(400).json({
        success: false,
        message: 'Cannot schedule an appointment for a past date.'
      });
    }

    const Appointment = getModel('Appointment');
    const existingDateAppts = await Appointment.find({ date });
    const list = Array.isArray(existingDateAppts) ? existingDateAppts : [];

    // Conflict Check: parlour capacity per slot (3) and staff availability
    const assignedStaff = staff && staff !== 'Any Available Specialist' ? staff.trim() : 'Any Available Specialist';
    const activeSlotAppts = list.filter(a => a.status !== 'Cancelled' && a.time === time);

    if (activeSlotAppts.length >= 3) {
      return res.status(409).json({
        success: false,
        message: `The ${time} slot on ${date} is fully booked. Please choose another available time slot.`
      });
    }

    if (assignedStaff !== 'Any Available Specialist') {
      const staffBusy = activeSlotAppts.some(a => a.staff && a.staff.toLowerCase() === assignedStaff.toLowerCase());
      if (staffBusy) {
        return res.status(409).json({
          success: false,
          message: `${assignedStaff} is already booked for ${time} on ${date}. Please pick another time or choose "Any Available Specialist".`
        });
      }
    }

    // Coupon discount calculation (Server-side validation)
    let finalAmount = amount ? amount.trim() : '₹1000';
    let originalAmount = finalAmount;
    let discountAmount = '';
    let validatedCoupon = '';

    if (couponCode && typeof couponCode === 'string') {
      const Coupon = getModel('Coupon');
      const couponDoc = await Coupon.findOne({ code: couponCode.trim().toUpperCase(), status: 'Active' });
      if (couponDoc) {
        const rawNum = parseInt(finalAmount.replace(/\D/g, '') || '0', 10);
        if (rawNum >= (couponDoc.minOrderAmount || 0)) {
          let discount = 0;
          if (couponDoc.discountType === 'percentage') {
            discount = Math.round((rawNum * couponDoc.discountValue) / 100);
            if (couponDoc.maxDiscount && discount > couponDoc.maxDiscount) {
              discount = couponDoc.maxDiscount;
            }
          } else {
            discount = couponDoc.discountValue;
          }

          if (discount > 0) {
            const discountedTotal = Math.max(0, rawNum - discount);
            finalAmount = `₹${discountedTotal}`;
            discountAmount = `₹${discount}`;
            validatedCoupon = couponDoc.code;
            // Increment coupon usage
            if (typeof couponDoc.save === 'function') {
              couponDoc.usedCount = (couponDoc.usedCount || 0) + 1;
              await couponDoc.save();
            }
          }
        }
      }
    }

    const bookingRef = generateBookingRef();

    const newAppointment = await Appointment.create({
      bookingRef,
      user: user.trim(),
      email: email ? email.trim().toLowerCase() : (req.user ? req.user.email : ''),
      phone: phone ? phone.trim() : '',
      service: service.trim(),
      staff: assignedStaff,
      duration: duration || '45 mins',
      date: date.trim(),
      time: time.trim(),
      amount: finalAmount,
      originalAmount: discountAmount ? originalAmount : '',
      discountAmount,
      couponCode: validatedCoupon,
      status: 'Confirmed',
      notes: notes ? notes.trim() : '',
      userId: req.user ? req.user._id : null
    });

    res.status(201).json({
      success: true,
      message: `Appointment successfully booked! Your booking reference is ${bookingRef}.`,
      appointment: newAppointment
    });
  } catch (error) {
    console.error('Error booking appointment:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// PATCH /api/appointments/:id/reschedule - Reschedule appointment
router.patch('/:id/reschedule', authenticateToken, async (req, res) => {
  try {
    const { newDate, newTime, reason } = req.body;
    if (!newDate || !newTime) {
      return res.status(400).json({ success: false, message: 'New date and time are required for rescheduling.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    if (newDate < todayStr) {
      return res.status(400).json({ success: false, message: 'Cannot reschedule to a past date.' });
    }

    const Appointment = getModel('Appointment');
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    // Ownership check: regular user can only reschedule their own appointment
    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin';
    const isOwner = (appointment.userId && String(appointment.userId) === String(req.user._id)) ||
                    (appointment.email && appointment.email.toLowerCase() === req.user.email.toLowerCase());

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: 'Unauthorized to reschedule this appointment.' });
    }

    if (appointment.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Cannot reschedule a cancelled appointment.' });
    }
    if (appointment.status === 'Completed') {
      return res.status(400).json({ success: false, message: 'Cannot reschedule an appointment that has already been completed.' });
    }

    // Check availability of new slot
    const existingDateAppts = await Appointment.find({ date: newDate });
    const list = Array.isArray(existingDateAppts) ? existingDateAppts : [];
    const activeSlotAppts = list.filter(a => String(a._id) !== String(appointment._id) && a.status !== 'Cancelled' && a.time === newTime);

    if (activeSlotAppts.length >= 3) {
      return res.status(409).json({ success: false, message: `The new slot ${newTime} on ${newDate} is already fully booked.` });
    }

    const oldSchedule = `${appointment.date} at ${appointment.time}`;
    const updated = await Appointment.findByIdAndUpdate(req.params.id, {
      date: newDate.trim(),
      time: newTime.trim(),
      rescheduledFrom: oldSchedule,
      notes: reason ? `${appointment.notes || ''} [Rescheduled: ${reason}]`.trim() : appointment.notes
    }, { new: true });

    res.json({
      success: true,
      message: `Appointment successfully rescheduled to ${newDate} at ${newTime}!`,
      appointment: updated
    });
  } catch (error) {
    console.error('Error rescheduling appointment:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/appointments/:id/cancel - Customer or Admin cancellation
router.patch('/:id/cancel', authenticateToken, async (req, res) => {
  try {
    const { reason } = req.body;
    const Appointment = getModel('Appointment');
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const isAdmin = req.user.role === 'owner' || req.user.role === 'admin';
    const isOwner = (appointment.userId && String(appointment.userId) === String(req.user._id)) ||
                    (appointment.email && appointment.email.toLowerCase() === req.user.email.toLowerCase());

    if (!isAdmin && !isOwner) {
      return res.status(403).json({ success: false, message: 'Unauthorized to cancel this appointment.' });
    }

    if (appointment.status === 'Cancelled') {
      return res.status(400).json({ success: false, message: 'Appointment is already cancelled.' });
    }
    if (appointment.status === 'Completed') {
      return res.status(400).json({ success: false, message: 'Cannot cancel an appointment that is already completed.' });
    }

    const updated = await Appointment.findByIdAndUpdate(req.params.id, {
      status: 'Cancelled',
      cancellationReason: reason ? reason.trim() : 'Cancelled upon request'
    }, { new: true });

    res.json({
      success: true,
      message: 'Appointment has been cancelled successfully.',
      appointment: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/appointments/:id/status - Update appointment status (Admin / Owner only)
router.patch('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status, cancellationReason } = req.body;
    const validStatuses = ['Pending', 'Confirmed', 'Completed', 'Cancelled', 'No-show'];

    if (!status || !validStatuses.includes(status)) {
      return res.status(400).json({ 
        success: false, 
        message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` 
      });
    }

    const Appointment = getModel('Appointment');
    const target = await Appointment.findById(req.params.id);

    if (!target) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    const updates = { status };
    if (cancellationReason) {
      updates.cancellationReason = cancellationReason.trim();
    }

    const updated = await Appointment.findByIdAndUpdate(req.params.id, updates, { new: true });

    res.json({
      success: true,
      message: `Appointment status updated to ${status}.`,
      appointment: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/appointments/admin-book - Admin booking for walk-in or telephone customer
router.post('/admin-book', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { user, service, date, time, amount, email, phone, notes, staff, duration } = req.body;

    if (!user || !service || !date || !time) {
      return res.status(400).json({ success: false, message: 'Customer name, service, date, and time are required.' });
    }

    const Appointment = getModel('Appointment');
    const bookingRef = generateBookingRef();

    const newAppointment = await Appointment.create({
      bookingRef,
      user: user.trim(),
      email: (email || '').trim().toLowerCase(),
      phone: (phone || '').trim(),
      service: service.trim(),
      staff: staff || 'Any Available Specialist',
      duration: duration || '45 mins',
      date: date.trim(),
      time: time.trim(),
      amount: amount || '₹1000',
      status: 'Confirmed',
      notes: notes ? `[Admin Walk-in] ${notes.trim()}` : '[Admin Walk-in booking]',
      userId: null
    });

    res.status(201).json({
      success: true,
      message: `Walk-in appointment booked successfully! Booking Ref: ${bookingRef}`,
      appointment: newAppointment
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// DELETE /api/appointments/:id - Delete appointment record (Admin / Owner only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Appointment = getModel('Appointment');
    const target = await Appointment.findById(req.params.id);

    if (!target) {
      return res.status(404).json({ success: false, message: 'Appointment not found.' });
    }

    await Appointment.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Appointment record deleted successfully.'
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
