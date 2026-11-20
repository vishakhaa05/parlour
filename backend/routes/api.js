const express = require('express');
const router = express.Router();

const authRoutes = require('./auth');
const userRoutes = require('./users');
const packageRoutes = require('./packages');
const galleryRoutes = require('./gallery');
const appointmentRoutes = require('./appointments');
const contactRoutes = require('./contacts');
const statsRoutes = require('./stats');
const aiRoutes = require('./ai');
const staffRoutes = require('./staff');
const couponRoutes = require('./coupons');
const reviewRoutes = require('./reviews');
const settingRoutes = require('./settings');
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Mount Sub-routers
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/packages', packageRoutes);
router.use('/gallery', galleryRoutes);
router.use('/appointments', appointmentRoutes);
router.use('/contacts', contactRoutes);
router.use('/stats', statsRoutes);
router.use('/ai', aiRoutes);
router.use('/staff', staffRoutes);
router.use('/coupons', couponRoutes);
router.use('/reviews', reviewRoutes);
router.use('/settings', settingRoutes);

// --- Treatment Images (Maintained for backward compatibility) ---
router.get('/treatment-images', async (req, res) => {
  try {
    const TreatmentImage = getModel('TreatmentImage');
    const images = await TreatmentImage.find();
    const imageMap = {};
    const list = Array.isArray(images) ? images : [];
    list.forEach(img => {
      if (img.treatmentName) {
        imageMap[img.treatmentName] = img.base64String;
      }
    });
    res.json(imageMap);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

router.post('/treatment-images', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { treatmentName, base64String } = req.body;
    if (!treatmentName || !base64String) {
      return res.status(400).json({ success: false, message: 'Treatment name and image data required.' });
    }

    const TreatmentImage = getModel('TreatmentImage');
    let image = await TreatmentImage.findOne({ treatmentName });
    if (image) {
      image.base64String = base64String;
      const updatedImage = await image.save();
      res.json(updatedImage);
    } else {
      const newImage = await TreatmentImage.create({ treatmentName, base64String });
      res.status(201).json(newImage);
    }
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

router.delete('/treatment-images/:name', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const TreatmentImage = getModel('TreatmentImage');
    const image = await TreatmentImage.findOne({ treatmentName: req.params.name });
    if (!image) return res.status(404).json({ success: false, message: 'Image not found.' });
    
    await image.deleteOne();
    res.json({ success: true, message: 'Image deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
