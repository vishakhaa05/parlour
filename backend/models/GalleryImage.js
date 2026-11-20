const mongoose = require('mongoose');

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

const galleryImageSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Image title is required'],
    trim: true,
    maxlength: [150, 'Title cannot exceed 150 characters'],
    default: 'Parlour Treatment'
  },
  category: {
    type: String,
    required: [true, 'Category is required'],
    trim: true,
    default: 'Other Treatments'
  },
  tags: [{
    type: String,
    trim: true
  }],
  description: {
    type: String,
    trim: true,
    default: ''
  },
  base64String: { 
    type: String, 
    required: [true, 'Image data or URL is required'] 
  },
  isPublished: {
    type: Boolean,
    default: true
  },
  isActive: {
    type: Boolean,
    default: true
  },
  uploadDate: {
    type: String,
    default: () => new Date().toISOString().split('T')[0]
  }
}, { 
  timestamps: true 
});

module.exports = mongoose.model('GalleryImage', galleryImageSchema);
module.exports.DEFAULT_CATEGORIES = DEFAULT_CATEGORIES;
