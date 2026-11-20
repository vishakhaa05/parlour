const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// POST /api/contacts - Submit contact inquiry (Public)
router.post('/', async (req, res) => {
  try {
    const { name, email, phone, serviceOfInterest, subject, message } = req.body;

    if (!name || !email || !message) {
      return res.status(400).json({ 
        success: false, 
        message: 'Full Name, Email, and Message are required.' 
      });
    }

    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      return res.status(400).json({ 
        success: false, 
        message: 'Please provide a valid email address.' 
      });
    }

    if (phone && phone.trim()) {
      const cleanPhone = phone.replace(/[\s\-\(\)\+]/g, '');
      if (cleanPhone.length < 7 || cleanPhone.length > 15 || !/^\d+$/.test(cleanPhone)) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a valid phone number (e.g. +91 98765 43210).'
        });
      }
    }

    const Contact = getModel('Contact');
    const newContact = await Contact.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone ? phone.trim() : '',
      serviceOfInterest: (serviceOfInterest || subject || 'General Inquiry').trim(),
      message: message.trim(),
      status: 'New'
    });

    res.status(201).json({
      success: true,
      message: 'Thank you! Your message has been sent. We will contact you shortly.',
      contact: {
        _id: newContact._id,
        createdAt: newContact.createdAt
      }
    });
  } catch (error) {
    console.error('Error submitting contact form:', error);
    res.status(500).json({ success: false, message: 'Server error while sending message.' });
  }
});

// GET /api/contacts - View all contact inquiries (Admin / Owner only)
router.get('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Contact = getModel('Contact');
    let inquiries = await Contact.find().sort({ createdAt: -1 });

    const list = Array.isArray(inquiries) ? inquiries : [];
    res.json(list);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/contacts/:id/status - Update message status (Admin / Owner only)
router.patch('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { status } = req.body;
    if (!['New', 'Read', 'Replied'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Invalid status.' });
    }

    const Contact = getModel('Contact');
    const updated = await Contact.findByIdAndUpdate(req.params.id, { status }, { new: true });
    if (!updated) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    res.json({
      success: true,
      message: `Inquiry status updated to ${status}.`,
      contact: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/contacts/:id - Delete inquiry (Admin / Owner only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Contact = getModel('Contact');
    const target = await Contact.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Inquiry not found.' });
    }

    await Contact.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Inquiry deleted successfully.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
