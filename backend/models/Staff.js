const mongoose = require('mongoose');

const staffSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Staff name is required'],
    trim: true
  },
  role: {
    type: String,
    required: [true, 'Role/designation is required'],
    trim: true
  },
  specialization: {
    type: [String],
    default: []
  },
  experience: {
    type: String,
    default: '3+ years'
  },
  phone: {
    type: String,
    default: ''
  },
  email: {
    type: String,
    default: ''
  },
  image: {
    type: String,
    default: '/image1.png'
  },
  status: {
    type: String,
    enum: ['Active', 'On Leave', 'Inactive'],
    default: 'Active'
  },
  workingHours: {
    type: String,
    default: '9:00 AM - 7:00 PM'
  },
  daysOff: {
    type: [String],
    default: ['Tuesday']
  }
}, {
  timestamps: true
});

module.exports = mongoose.model('Staff', staffSchema);
