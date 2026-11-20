const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin, optionalAuth } = require('../middleware/auth');

// GET /api/packages - Get all packages (Public sees Active, Admin can see all)
router.get('/', optionalAuth, async (req, res) => {
  try {
    const Package = getModel('Package');
    const { category, all } = req.query;

    let packages = await Package.find().sort({ order: 1 });

    let list = Array.isArray(packages) ? packages : [];

    // If not authenticated as admin, only return Active packages
    const isAdmin = req.user && (req.user.role === 'owner' || req.user.role === 'admin');
    if (!isAdmin && all !== 'true') {
      list = list.filter(p => p.status === 'Active');
    }

    if (category && category !== 'all') {
      list = list.filter(p => (p.category || '').toLowerCase() === category.toLowerCase());
    }

    res.json(list);
  } catch (error) {
    console.error('Error fetching packages:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// GET /api/packages/:id - Get single package
router.get('/:id', async (req, res) => {
  try {
    const Package = getModel('Package');
    const pkg = await Package.findById(req.params.id);
    if (!pkg) {
      return res.status(404).json({ success: false, message: 'Package not found.' });
    }
    res.json(pkg);
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// POST /api/packages - Create package (Admin / Owner only)
router.post('/', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const { name, category, price, duration, desc, includes, image, status, isFeatured, specialBenefit } = req.body;

    if (!name || !price || !desc) {
      return res.status(400).json({ 
        success: false, 
        message: 'Package name, price, and description are required.' 
      });
    }

    const Package = getModel('Package');

    // Parse includes if passed as string
    let parsedIncludes = includes;
    if (typeof includes === 'string') {
      parsedIncludes = includes.split(',').map(s => s.trim()).filter(Boolean);
    } else if (!Array.isArray(includes)) {
      parsedIncludes = [];
    }

    let formattedPrice = price.trim();
    if (formattedPrice.toLowerCase().includes('contact')) {
      formattedPrice = 'Contact for Pricing';
    } else if (!formattedPrice.startsWith('₹')) {
      formattedPrice = `₹${formattedPrice}`;
    }

    const newPackage = await Package.create({
      name: name.trim(),
      category: (category || 'Skin Care').trim(),
      price: formattedPrice,
      duration: duration ? duration.trim() : '45 mins',
      desc: desc.trim(),
      includes: parsedIncludes,
      image: image || '/images/facial-treatment.jpg',
      status: status === 'Inactive' ? 'Inactive' : 'Active',
      isFeatured: Boolean(isFeatured),
      specialBenefit: specialBenefit ? specialBenefit.trim() : '',
      order: Date.now()
    });

    res.status(201).json({
      success: true,
      message: 'Package created successfully.',
      package: newPackage
    });
  } catch (error) {
    console.error('Error creating package:', error);
    res.status(400).json({ success: false, message: error.message });
  }
});

// PUT /api/packages/:id - Update package (Admin / Owner only)
router.put('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Package = getModel('Package');
    const target = await Package.findById(req.params.id);

    if (!target) {
      return res.status(404).json({ success: false, message: 'Package not found.' });
    }

    const { name, category, price, duration, desc, includes, image, status, isFeatured, specialBenefit } = req.body;

    const updates = {};
    if (name) updates.name = name.trim();
    if (category) updates.category = category.trim();
    if (price) {
      let formattedPrice = price.trim();
      if (formattedPrice.toLowerCase().includes('contact')) {
        formattedPrice = 'Contact for Pricing';
      } else if (!formattedPrice.startsWith('₹')) {
        formattedPrice = `₹${formattedPrice}`;
      }
      updates.price = formattedPrice;
    }
    if (duration !== undefined) updates.duration = duration.trim();
    if (desc) updates.desc = desc.trim();
    if (image !== undefined) updates.image = image;
    if (status && ['Active', 'Inactive'].includes(status)) updates.status = status;
    if (isFeatured !== undefined) updates.isFeatured = Boolean(isFeatured);
    if (specialBenefit !== undefined) updates.specialBenefit = specialBenefit.trim();

    if (includes !== undefined) {
      if (typeof includes === 'string') {
        updates.includes = includes.split(',').map(s => s.trim()).filter(Boolean);
      } else if (Array.isArray(includes)) {
        updates.includes = includes;
      }
    }

    const updated = await Package.findByIdAndUpdate(req.params.id, updates, { new: true });

    res.json({
      success: true,
      message: 'Package updated successfully.',
      package: updated
    });
  } catch (error) {
    console.error('Error updating package:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

// PATCH /api/packages/:id/status - Quick toggle status
router.patch('/:id/status', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Package = getModel('Package');
    const target = await Package.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Package not found.' });
    }

    const newStatus = target.status === 'Active' ? 'Inactive' : 'Active';
    const updated = await Package.findByIdAndUpdate(req.params.id, { status: newStatus }, { new: true });

    res.json({
      success: true,
      message: `Package status changed to ${newStatus}.`,
      package: updated
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
});

// DELETE /api/packages/:id - Delete package (Admin / Owner only)
router.delete('/:id', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const Package = getModel('Package');
    const Appointment = getModel('Appointment');

    const target = await Package.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ success: false, message: 'Package not found.' });
    }

    // Check if referenced by existing appointments
    const appointmentCount = await Appointment.countDocuments({ service: target.name });
    if (appointmentCount > 0 && req.query.force !== 'true') {
      // Auto deactivate to preserve historical booking records
      await Package.findByIdAndUpdate(req.params.id, { status: 'Inactive' });
      return res.json({
        success: true,
        deactivated: true,
        message: `Package has ${appointmentCount} booking history record(s). It has been safely deactivated instead of deleted to protect customer records.`
      });
    }

    await Package.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: `Package '${target.name}' has been permanently deleted.`
    });
  } catch (error) {
    console.error('Error deleting package:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
