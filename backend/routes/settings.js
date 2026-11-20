const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const DEFAULT_SETTINGS = {
  parlourName: 'Shree Ambika Beauty Parlour & Spa',
  tagline: 'Beauty That Glows Naturally',
  phone: '+91 98765 43210',
  whatsappNumber: '919876543210',
  email: 'shreeambika@gmail.com',
  address: 'Shop No. 12, Ambika Galleria, Main Road, City Center',
  timings: 'Monday - Sunday: 9:00 AM - 8:00 PM',
  cancellationPolicy: 'Free cancellation or rescheduling up to 2 hours before your scheduled appointment.',
  currency: 'INR (₹)',
  socialLinks: {
    instagram: 'https://instagram.com/shreeambikabeauty',
    facebook: 'https://facebook.com/shreeambikabeauty',
    whatsapp: 'https://wa.me/919876543210'
  }
};

// GET /api/settings - Public business information & settings
router.get('/', async (req, res) => {
  try {
    const Setting = getModel('Setting');
    let settingDoc = await Setting.findOne({ key: 'general' });

    if (!settingDoc) {
      settingDoc = await Setting.create({ key: 'general', value: DEFAULT_SETTINGS });
    }

    res.json(settingDoc.value || DEFAULT_SETTINGS);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PUT /api/settings - Update business settings (Admin / Owner only)
router.put('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const updates = req.body;
    const Setting = getModel('Setting');

    let settingDoc = await Setting.findOne({ key: 'general' });
    const merged = {
      ...(settingDoc ? settingDoc.value : DEFAULT_SETTINGS),
      ...updates
    };

    if (settingDoc) {
      settingDoc.value = merged;
      await settingDoc.save();
    } else {
      settingDoc = await Setting.create({ key: 'general', value: merged });
    }

    res.json({
      success: true,
      message: 'Business settings updated successfully!',
      settings: merged
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
