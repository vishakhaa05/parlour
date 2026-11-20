const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// All endpoints in this file require Owner / Admin authentication
router.use(authenticateToken, requireAdmin);

// GET /api/users - List users with search, filter, and pagination
router.get('/', async (req, res) => {
  try {
    const User = getModel('User');
    const { search, status, page = 1, limit = 50 } = req.query;

    let users = await User.find().sort({ createdAt: -1 });

    // Apply filtering in memory if collection query is simple
    let filtered = Array.isArray(users) ? users : [];

    if (status && status !== 'all') {
      filtered = filtered.filter(u => (u.status || '').toLowerCase() === status.toLowerCase());
    }

    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      filtered = filtered.filter(u => 
        (u.name && u.name.toLowerCase().includes(q)) || 
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.phone && u.phone.includes(q))
      );
    }

    // Sanitize - never send passwords
    const sanitized = filtered.map(u => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      role: u.role || 'user',
      status: u.status || 'Active',
      phone: u.phone || '',
      joinDate: u.joinDate || (u.createdAt ? u.createdAt.split('T')[0] : 'N/A'),
      createdAt: u.createdAt
    }));

    res.json(sanitized);
  } catch (error) {
    console.error('Error fetching users:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/users/:id - Get single user details
router.get('/:id', async (req, res) => {
  try {
    const User = getModel('User');
    const user = await User.findById(req.params.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    res.json({
      _id: user._id,
      name: user.name,
      email: user.email,
      role: user.role || 'user',
      status: user.status || 'Active',
      phone: user.phone || '',
      joinDate: user.joinDate || 'N/A',
      createdAt: user.createdAt
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/users - Create new user (by Admin/Owner)
router.post('/', async (req, res) => {
  try {
    const { name, email, password, role = 'user', status = 'Active', phone } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required.' });
    }

    const User = getModel('User');
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      role: role === 'owner' && req.user.role !== 'owner' ? 'user' : role,
      status: ['Active', 'Inactive', 'Suspended'].includes(status) ? status : 'Active',
      phone: (phone || '').trim(),
      joinDate: new Date().toISOString().split('T')[0]
    });

    res.status(201).json({
      success: true,
      message: 'User created successfully.',
      user: {
        _id: newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        status: newUser.status,
        phone: newUser.phone,
        joinDate: newUser.joinDate
      }
    });
  } catch (error) {
    console.error('Error creating user:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// PUT /api/users/:id - Update user info / status
router.put('/:id', async (req, res) => {
  try {
    const User = getModel('User');
    const targetUser = await User.findById(req.params.id);

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    const { name, email, status, phone, role, password } = req.body;

    // Safeguard: cannot disable or deactivate the owner account!
    if (targetUser.role === 'owner' && status && status !== 'Active') {
      return res.status(400).json({ 
        success: false, 
        message: 'The Owner account cannot be deactivated or suspended.' 
      });
    }

    // Safeguard: cannot change role of owner unless current user is owner
    if (targetUser.role === 'owner' && role && role !== 'owner') {
      return res.status(400).json({ 
        success: false, 
        message: 'The Owner role cannot be demoted.' 
      });
    }

    // Check email uniqueness if email changed
    if (email && email.toLowerCase() !== targetUser.email.toLowerCase()) {
      const duplicate = await User.findOne({ email: email.toLowerCase() });
      if (duplicate && String(duplicate._id) !== String(targetUser._id)) {
        return res.status(409).json({ success: false, message: 'Email address already in use by another user.' });
      }
    }

    const updates = {};
    if (name) updates.name = name.trim();
    if (email) updates.email = email.toLowerCase().trim();
    if (phone !== undefined) updates.phone = phone.trim();
    if (status && ['Active', 'Inactive', 'Suspended'].includes(status)) updates.status = status;
    if (role && ['user', 'admin'].includes(role) && targetUser.role !== 'owner') updates.role = role;

    // Optional password reset by owner
    if (password && password.length >= 6) {
      const salt = await bcrypt.genSalt(10);
      updates.password = await bcrypt.hash(password, salt);
    }

    const updated = await User.findByIdAndUpdate(req.params.id, updates, { new: true });

    res.json({
      success: true,
      message: 'User updated successfully.',
      user: {
        _id: updated._id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        status: updated.status,
        phone: updated.phone || '',
        joinDate: updated.joinDate
      }
    });
  } catch (error) {
    console.error('Error updating user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/users/:id - Delete user with safeguards
router.delete('/:id', async (req, res) => {
  try {
    const User = getModel('User');
    const targetUser = await User.findById(req.params.id);

    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found.' });
    }

    // Safeguard 1: Cannot delete the owner account
    if (targetUser.role === 'owner') {
      return res.status(403).json({ 
        success: false, 
        message: 'The Owner account cannot be deleted.' 
      });
    }

    // Safeguard 2: Cannot delete your own currently logged-in account
    if (String(targetUser._id) === String(req.user._id)) {
      return res.status(400).json({ 
        success: false, 
        message: 'You cannot delete your own logged-in account.' 
      });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: `User ${targetUser.name} (${targetUser.email}) has been permanently deleted.`
    });
  } catch (error) {
    console.error('Error deleting user:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
