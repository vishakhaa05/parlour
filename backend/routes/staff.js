const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// GET /api/staff - Public list of active staff members
router.get('/', async (req, res) => {
  try {
    const Staff = getModel('Staff');
    const { all } = req.query;

    let staffMembers = await Staff.find();
    let list = Array.isArray(staffMembers) ? staffMembers : [];

    if (all !== 'true') {
      list = list.filter(s => s.status === 'Active');
    }

    res.json(list);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/staff - Add new staff member (Admin / Owner only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, role, specialization, experience, phone, email, image, workingHours, daysOff, status } = req.body;

    if (!name || !role) {
      return res.status(400).json({ success: false, message: 'Staff name and role are required.' });
    }

    let parsedSpec = specialization;
    if (typeof specialization === 'string') {
      parsedSpec = specialization.split(',').map(s => s.trim()).filter(Boolean);
    } else if (!Array.isArray(specialization)) {
      parsedSpec = [];
    }

    let parsedDaysOff = daysOff;
    if (typeof daysOff === 'string') {
      parsedDaysOff = daysOff.split(',').map(s => s.trim()).filter(Boolean);
    } else if (!Array.isArray(daysOff)) {
      parsedDaysOff = ['Monday'];
    }

    const Staff = getModel('Staff');
    const newStaff = await Staff.create({
      name: name.trim(),
      role: role.trim(),
      specialization: parsedSpec,
      experience: experience ? experience.trim() : '2+ years',
      phone: phone ? phone.trim() : '',
      email: email ? email.trim().toLowerCase() : '',
      image: image || '/image1.png',
      workingHours: workingHours || '09:00 AM - 07:00 PM',
      daysOff: parsedDaysOff,
      status: status || 'Active'
    });

    res.status(201).json({
      success: true,
      message: 'Staff specialist profile added!',
      staff: newStaff
    });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
});

// PUT /api/staff/:id - Update staff profile (Admin / Owner only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Staff = getModel('Staff');
    const target = await Staff.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Staff member not found.' });
    }

    const { name, role, specialization, experience, phone, email, image, workingHours, daysOff, status } = req.body;
    const updates = {};
    if (name) updates.name = name.trim();
    if (role) updates.role = role.trim();
    if (experience) updates.experience = experience.trim();
    if (phone !== undefined) updates.phone = phone.trim();
    if (email !== undefined) updates.email = email.trim();
    if (image) updates.image = image;
    if (workingHours) updates.workingHours = workingHours;
    if (status) updates.status = status;

    if (specialization !== undefined) {
      if (typeof specialization === 'string') {
        updates.specialization = specialization.split(',').map(s => s.trim()).filter(Boolean);
      } else if (Array.isArray(specialization)) {
        updates.specialization = specialization;
      }
    }

    if (daysOff !== undefined) {
      if (typeof daysOff === 'string') {
        updates.daysOff = daysOff.split(',').map(s => s.trim()).filter(Boolean);
      } else if (Array.isArray(daysOff)) {
        updates.daysOff = daysOff;
      }
    }

    const updated = await Staff.findByIdAndUpdate(req.params.id, updates, { new: true });

    res.json({
      success: true,
      message: 'Staff profile updated successfully.',
      staff: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/staff/:id - Delete staff member (Admin / Owner only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Staff = getModel('Staff');
    const target = await Staff.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Staff member not found.' });
    }

    await Staff.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Staff record deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
