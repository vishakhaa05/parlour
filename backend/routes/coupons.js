const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// GET /api/coupons - List active public coupons or all for admin
router.get('/', async (req, res) => {
  try {
    const Coupon = getModel('Coupon');
    const { all } = req.query;

    let coupons = await Coupon.find();
    let list = Array.isArray(coupons) ? coupons : [];

    if (all !== 'true') {
      list = list.filter(c => c.status === 'Active');
    }

    res.json(list);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/coupons/validate - Validate coupon code against an amount and service
router.post('/validate', async (req, res) => {
  try {
    const { code, amount, service } = req.body;

    if (!code || typeof code !== 'string') {
      return res.status(400).json({ success: false, message: 'Please enter a coupon code.' });
    }

    const Coupon = getModel('Coupon');
    const coupon = await Coupon.findOne({ code: code.trim().toUpperCase(), status: 'Active' });

    if (!coupon) {
      return res.status(404).json({ success: false, message: 'Invalid or expired coupon code.' });
    }

    const rawAmount = parseInt(String(amount || '0').replace(/\D/g, ''), 10);
    if (rawAmount < (coupon.minOrderAmount || 0)) {
      return res.status(400).json({
        success: false,
        message: `Coupon '${coupon.code}' requires a minimum booking amount of ₹${coupon.minOrderAmount}.`
      });
    }

    let discount = 0;
    if (coupon.discountType === 'percentage') {
      discount = Math.round((rawAmount * coupon.discountValue) / 100);
      if (coupon.maxDiscount && discount > coupon.maxDiscount) {
        discount = coupon.maxDiscount;
      }
    } else {
      discount = coupon.discountValue;
    }

    const newTotal = Math.max(0, rawAmount - discount);

    res.json({
      success: true,
      valid: true,
      coupon: {
        code: coupon.code,
        description: coupon.description,
        discountType: coupon.discountType,
        discountValue: coupon.discountValue
      },
      originalAmount: rawAmount,
      discountAmount: discount,
      finalAmount: newTotal,
      message: `Coupon '${coupon.code}' applied! You save ₹${discount} ✨`
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/coupons - Create coupon (Admin / Owner only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { code, discountType, discountValue, minOrderAmount, maxDiscount, description, category, validUntil, status } = req.body;

    if (!code || !discountValue) {
      return res.status(400).json({ success: false, message: 'Coupon code and discount value are required.' });
    }

    const Coupon = getModel('Coupon');
    const existing = await Coupon.findOne({ code: code.trim().toUpperCase() });
    if (existing) {
      return res.status(409).json({ success: false, message: 'A coupon with this code already exists.' });
    }

    const newCoupon = await Coupon.create({
      code: code.trim().toUpperCase(),
      discountType: discountType || 'percentage',
      discountValue: Number(discountValue),
      minOrderAmount: Number(minOrderAmount) || 0,
      maxDiscount: Number(maxDiscount) || 1000,
      description: description ? description.trim() : '',
      category: category || 'all',
      validUntil: validUntil || '2027-12-31',
      status: status || 'Active'
    });

    res.status(201).json({
      success: true,
      message: 'Coupon created successfully!',
      coupon: newCoupon
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// DELETE /api/coupons/:id - Delete coupon (Admin / Owner only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Coupon = getModel('Coupon');
    const target = await Coupon.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Coupon not found.' });
    }

    await Coupon.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Coupon deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
