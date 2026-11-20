const mongoose = require('mongoose');

const packageSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: [true, 'Package name is required'],
    trim: true,
    maxlength: [120, 'Package name cannot exceed 120 characters']
  },
  category: { 
    type: String, 
    required: [true, 'Category is required'],
    trim: true,
    lowercase: true,
    default: 'skin'
  },
  price: { 
    type: String, 
    required: [true, 'Price is required'],
    trim: true
  },
  specialBenefit: {
    type: String,
    trim: true,
    default: ''
  },
  duration: {
    type: String,
    trim: true,
    default: '45 mins'
  },
  desc: { 
    type: String, 
    required: [true, 'Description is required'],
    trim: true
  },
  includes: [{
    type: String,
    trim: true
  }],
  image: {
    type: String,
    default: ''
  },
  status: { 
    type: String, 
    enum: ['Active', 'Inactive'], 
    default: 'Active' 
  },
  isFeatured: {
    type: Boolean,
    default: false
  },
  order: {
    type: Number,
    default: 0
  }
}, { 
  timestamps: true 
});

module.exports = mongoose.model('Package', packageSchema);
