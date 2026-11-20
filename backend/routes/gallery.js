const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const DEFAULT_CATEGORIES = [
  'Party Makeup & Makeover',
  'Bridal Makeup & Makeover',
  'Hair Styling & Hairstyles',
  'Nail Art',
  'Manicure',
  'Pedicure',
  'Foot Massage',
  'Other Treatments'
];

// GET /api/gallery/categories - List available gallery categories
router.get('/categories', (req, res) => {
  res.json(DEFAULT_CATEGORIES);
});

// GET /api/gallery - Public: get published gallery images
router.get('/', async (req, res) => {
  try {
    const GalleryImage = getModel('GalleryImage');
    const { category, tag, search } = req.query;

    let images = await GalleryImage.find().sort({ createdAt: -1 });
    let list = Array.isArray(images) ? images : [];

    // Filter to only published entries for public visitors
    list = list.filter(img => (img.isPublished !== false && img.isActive !== false));

    // Category filter
    if (category && category !== 'All' && category !== 'all') {
      const targetCat = category.toLowerCase().trim();
      list = list.filter(img => {
        const cat = (img.category || '').toLowerCase().trim();
        const hasTag = Array.isArray(img.tags) && img.tags.some(t => t.toLowerCase().trim() === targetCat);
        return cat === targetCat || hasTag;
      });
    }

    // Tag filter
    if (tag && tag.trim()) {
      const targetTag = tag.toLowerCase().trim();
      list = list.filter(img => 
        Array.isArray(img.tags) && img.tags.some(t => t.toLowerCase().trim() === targetTag)
      );
    }

    // Search query
    if (search && search.trim()) {
      const q = search.toLowerCase().trim();
      list = list.filter(img => 
        (img.title && img.title.toLowerCase().includes(q)) ||
        (img.category && img.category.toLowerCase().includes(q)) ||
        (img.description && img.description.toLowerCase().includes(q)) ||
        (Array.isArray(img.tags) && img.tags.some(t => t.toLowerCase().includes(q)))
      );
    }

    res.json(list);
  } catch (error) {
    console.error('Error fetching public gallery images:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/gallery/admin - Admin: get all gallery entries (published & unpublished)
router.get('/admin', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const GalleryImage = getModel('GalleryImage');
    let images = await GalleryImage.find().sort({ createdAt: -1 });
    res.json(Array.isArray(images) ? images : []);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/gallery - Upload new gallery image (Admin / Owner only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { 
      base64String, 
      title = 'Parlour Treatment', 
      category = 'Other Treatments', 
      tags, 
      description = '', 
      isPublished = true 
    } = req.body;

    if (!base64String || typeof base64String !== 'string') {
      return res.status(400).json({ success: false, message: 'Valid image data is required.' });
    }

    // Validation: Image format and size
    if (!base64String.startsWith('data:image/') && !base64String.startsWith('/') && !base64String.startsWith('http')) {
      return res.status(400).json({ success: false, message: 'Only image files (JPEG, PNG, WebP) are supported.' });
    }

    // Size limit check: approx 10MB in base64
    if (base64String.length > 15 * 1024 * 1024) {
      return res.status(400).json({ success: false, message: 'Image size exceeds maximum limit of 10MB.' });
    }

    // Parse tags if provided as string or array
    let parsedTags = [];
    if (Array.isArray(tags)) {
      parsedTags = tags.map(t => String(t).trim()).filter(Boolean);
    } else if (typeof tags === 'string') {
      parsedTags = tags.split(',').map(t => t.trim()).filter(Boolean);
    }

    const GalleryImage = getModel('GalleryImage');
    const newImage = await GalleryImage.create({
      base64String,
      title: title.trim() || 'Parlour Treatment',
      category: category.trim() || 'Other Treatments',
      tags: parsedTags,
      description: description.trim(),
      isPublished: Boolean(isPublished),
      isActive: Boolean(isPublished),
      uploadDate: new Date().toISOString().split('T')[0]
    });

    res.status(201).json({
      success: true,
      message: 'Treatment image published to gallery!',
      image: newImage
    });
  } catch (error) {
    console.error('Error uploading gallery image:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// PUT /api/gallery/:id - Update image metadata (Admin / Owner only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const GalleryImage = getModel('GalleryImage');
    const target = await GalleryImage.findById(req.params.id);

    if (!target) {
      return res.status(404).json({ success: false, message: 'Image not found.' });
    }

    const { title, category, tags, description, isPublished, base64String } = req.body;
    const updates = {};
    if (title !== undefined) updates.title = title.trim();
    if (category !== undefined) updates.category = category.trim();
    if (description !== undefined) updates.description = description.trim();
    if (isPublished !== undefined) {
      updates.isPublished = Boolean(isPublished);
      updates.isActive = Boolean(isPublished);
    }
    if (base64String) updates.base64String = base64String;

    if (tags !== undefined) {
      if (Array.isArray(tags)) {
        updates.tags = tags.map(t => String(t).trim()).filter(Boolean);
      } else if (typeof tags === 'string') {
        updates.tags = tags.split(',').map(t => t.trim()).filter(Boolean);
      }
    }

    const updated = await GalleryImage.findByIdAndUpdate(req.params.id, updates, { new: true });

    res.json({
      success: true,
      message: 'Gallery entry updated successfully.',
      image: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/gallery/:id/publish - Toggle publish/unpublish status
router.patch('/:id/publish', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const GalleryImage = getModel('GalleryImage');
    const target = await GalleryImage.findById(req.params.id);

    if (!target) {
      return res.status(404).json({ success: false, message: 'Image not found.' });
    }

    const newStatus = target.isPublished === false ? true : false;
    const updated = await GalleryImage.findByIdAndUpdate(req.params.id, { 
      isPublished: newStatus,
      isActive: newStatus
    }, { new: true });

    res.json({
      success: true,
      message: `Image ${newStatus ? 'published' : 'unpublished'}.`,
      image: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/gallery/:id - Delete gallery image (Admin / Owner only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const GalleryImage = getModel('GalleryImage');
    const target = await GalleryImage.findById(req.params.id);

    if (!target) {
      return res.status(404).json({ success: false, message: 'Image not found.' });
    }

    await GalleryImage.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Gallery image deleted successfully.'
    });
  } catch (error) {
    console.error('Error deleting gallery image:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
