const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin, optionalAuth } = require('../middleware/auth');

// GET /api/reviews - Get published reviews for website
router.get('/', async (req, res) => {
  try {
    const Review = getModel('Review');
    const { all } = req.query;

    let reviews = await Review.find().sort({ createdAt: -1 });
    let list = Array.isArray(reviews) ? reviews : [];

    if (all !== 'true') {
      list = list.filter(r => r.isPublished !== false);
    }

    res.json(list);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/reviews - Submit review (Authenticated or Guest customer)
router.post('/', optionalAuth, async (req, res) => {
  try {
    const { author, rating, service, comment } = req.body;

    if (!author || !comment) {
      return res.status(400).json({ success: false, message: 'Your name and review comment are required.' });
    }

    const Review = getModel('Review');
    const newReview = await Review.create({
      author: author.trim(),
      rating: Math.min(5, Math.max(1, Number(rating) || 5)),
      service: (service || 'General Service').trim(),
      comment: comment.trim(),
      verified: Boolean(req.user),
      isPublished: true,
      date: new Date().toISOString().split('T')[0]
    });

    res.status(201).json({
      success: true,
      message: 'Thank you for your review! 💖',
      review: newReview
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// PATCH /api/reviews/:id/publish - Toggle publish status (Admin / Owner only)
router.patch('/:id/publish', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Review = getModel('Review');
    const target = await Review.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }

    const newStatus = !target.isPublished;
    const updated = await Review.findByIdAndUpdate(req.params.id, { isPublished: newStatus }, { new: true });

    res.json({
      success: true,
      message: `Review ${newStatus ? 'published' : 'hidden'}.`,
      review: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/reviews/:id - Delete review (Admin / Owner only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Review = getModel('Review');
    const target = await Review.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Review not found.' });
    }

    await Review.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Review deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
