const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema({
  user: { 
    type: String, 
    required: [true, 'Customer name is required'],
    trim: true 
  },
  email: { 
    type: String,
    trim: true,
    lowercase: true,
    default: ''
  },
  phone: { 
    type: String,
    trim: true,
    default: ''
  },
  service: { 
    type: String, 
    required: [true, 'Service name is required'],
    trim: true 
  },
  date: { 
    type: String, 
    required: [true, 'Appointment date is required'],
    trim: true 
  },
  time: { 
    type: String, 
    required: [true, 'Appointment time is required'],
    trim: true 
  },
  bookingRef: {
    type: String,
    unique: true,
    sparse: true,
    trim: true
  },
  staff: {
    type: String,
    trim: true,
    default: 'Any Available Specialist'
  },
  duration: {
    type: String,
    trim: true,
    default: '45 mins'
  },
  amount: { 
    type: String, 
    required: [true, 'Amount is required'],
    trim: true 
  },
  originalAmount: {
    type: String,
    trim: true,
    default: ''
  },
  discountAmount: {
    type: String,
    trim: true,
    default: ''
  },
  couponCode: {
    type: String,
    trim: true,
    default: ''
  },
  status: { 
    type: String, 
    enum: ['Pending', 'Confirmed', 'Completed', 'Cancelled', 'No-show'], 
    default: 'Confirmed' 
  },
  cancellationReason: {
    type: String,
    trim: true,
    default: ''
  },
  rescheduledFrom: {
    type: String,
    trim: true,
    default: ''
  },
  notes: {
    type: String,
    trim: true,
    default: ''
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  }
}, { 
  timestamps: true 
});

module.exports = mongoose.model('Appointment', appointmentSchema);
