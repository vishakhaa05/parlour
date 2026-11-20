const express = require('express');
const router = express.Router();
const { getModel } = require('../db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// GET /api/stats/dashboard - Real database metrics for owner dashboard
router.get('/dashboard', authenticateToken, requireAdmin, async (req, res) => {
  try {
    const User = getModel('User');
    const Package = getModel('Package');
    const GalleryImage = getModel('GalleryImage');
    const Appointment = getModel('Appointment');
    const Contact = getModel('Contact');

    const [allUsers, allPackages, allImages, allAppointments, allContacts] = await Promise.all([
      User.find(),
      Package.find(),
      GalleryImage.find(),
      Appointment.find(),
      Contact.find()
    ]);

    const usersList = Array.isArray(allUsers) ? allUsers : [];
    const packagesList = Array.isArray(allPackages) ? allPackages : [];
    const imagesList = Array.isArray(allImages) ? allImages : [];
    const appointmentsList = Array.isArray(allAppointments) ? allAppointments : [];
    const contactsList = Array.isArray(allContacts) ? allContacts : [];

    // Calculate revenue
    const todayStr = new Date().toISOString().split('T')[0];
    let totalRevenue = 0;
    let todayRevenue = 0;

    appointmentsList.forEach(app => {
      const numericAmount = parseInt(String(app.amount || '').replace(/\D/g, '') || '0', 10);
      if (app.status === 'Completed' || app.status === 'Confirmed') {
        totalRevenue += numericAmount;
        if (app.date === todayStr) {
          todayRevenue += numericAmount;
        }
      }
    });

    // Recent items sorted descending
    const sortedAppointments = [...appointmentsList].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
    const sortedContacts = [...contactsList].sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

    res.json({
      success: true,
      stats: {
        totalUsers: usersList.length,
        activePackages: packagesList.filter(p => p.status === 'Active').length,
        totalPackages: packagesList.length,
        totalGalleryImages: imagesList.filter(i => i.isActive !== false).length,
        totalAppointments: appointmentsList.length,
        confirmedAppointments: appointmentsList.filter(a => a.status === 'Confirmed').length,
        pendingAppointments: appointmentsList.filter(a => a.status === 'Pending').length,
        completedAppointments: appointmentsList.filter(a => a.status === 'Completed').length,
        cancelledAppointments: appointmentsList.filter(a => a.status === 'Cancelled').length,
        noShowAppointments: appointmentsList.filter(a => a.status === 'No-show').length,
        totalRevenue,
        todayRevenue,
        totalInquiries: contactsList.length,
        newInquiries: contactsList.filter(c => c.status === 'New').length
      },
      recentAppointments: sortedAppointments.slice(0, 5),
      recentInquiries: sortedContacts.slice(0, 5)
    });
  } catch (error) {
    console.error('Error fetching dashboard stats:', error);
    res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
