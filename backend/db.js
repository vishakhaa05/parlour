const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');

const DATA_DIR = path.join(__dirname, 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

let isMongoConnected = false;

// Real Mongoose Models
const MongooseUser = require('./models/User');
const MongoosePackage = require('./models/Package');
const MongooseAppointment = require('./models/Appointment');
const MongooseGalleryImage = require('./models/GalleryImage');
const MongooseContact = require('./models/Contact');
const MongooseTreatmentImage = require('./models/TreatmentImage');
const MongooseStaff = require('./models/Staff');
const MongooseCoupon = require('./models/Coupon');
const MongooseReview = require('./models/Review');
const MongooseSetting = require('./models/Setting');

// --- Query Helper for File-backed Collection ---
class MockQuery {
  constructor(items) {
    this._items = [...items];
  }

  sort(sortObj) {
    if (sortObj && typeof sortObj === 'object') {
      const [key, order] = Object.entries(sortObj)[0] || [];
      if (key) {
        this._items.sort((a, b) => {
          const valA = a[key] !== undefined ? a[key] : '';
          const valB = b[key] !== undefined ? b[key] : '';
          if (valA < valB) return order === -1 ? 1 : -1;
          if (valA > valB) return order === -1 ? -1 : 1;
          return 0;
        });
      }
    }
    return this;
  }

  limit(n) {
    if (n && n > 0) this._items = this._items.slice(0, n);
    return this;
  }

  skip(n) {
    if (n && n > 0) this._items = this._items.slice(n);
    return this;
  }

  select(fields) {
    return this;
  }

  then(resolve, reject) {
    return Promise.resolve(this._items).then(resolve, reject);
  }
}

// --- File-backed Storage Engine (Fallback for environments without MongoDB daemon) ---
class FileCollection {
  constructor(filename, defaultPreSave = null) {
    this.filePath = path.join(DATA_DIR, `${filename}.json`);
    this.defaultPreSave = defaultPreSave;
    if (!fs.existsSync(this.filePath)) {
      fs.writeFileSync(this.filePath, JSON.stringify([], null, 2), 'utf-8');
    }
  }

  _read() {
    try {
      const data = fs.readFileSync(this.filePath, 'utf-8');
      return JSON.parse(data || '[]');
    } catch {
      return [];
    }
  }

  _write(data) {
    fs.writeFileSync(this.filePath, JSON.stringify(data, null, 2), 'utf-8');
  }

  find(query = {}) {
    let items = this._read();
    items = items.filter(item => {
      for (const key of Object.keys(query)) {
        if (query[key] !== undefined && item[key] !== query[key]) {
          return false;
        }
      }
      return true;
    });

    return new MockQuery(items.map(i => wrapDoc(i, this)));
  }

  async findOne(query = {}) {
    const items = this._read();
    const item = items.find(i => {
      for (const key of Object.keys(query)) {
        if (key === 'email' && typeof query[key] === 'string') {
          if ((i.email || '').toLowerCase() !== query[key].toLowerCase()) return false;
        } else if (query[key] !== undefined && i[key] !== query[key]) {
          return false;
        }
      }
      return true;
    });
    return item ? wrapDoc(item, this) : null;
  }

  async findById(id) {
    const items = this._read();
    const item = items.find(i => String(i._id) === String(id));
    return item ? wrapDoc(item, this) : null;
  }

  async create(data) {
    const items = this._read();
    const doc = {
      _id: 'doc_' + Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    if (this.defaultPreSave) {
      await this.defaultPreSave(doc);
    }
    items.push(doc);
    this._write(items);
    return wrapDoc(doc, this);
  }

  async findByIdAndUpdate(id, updates, options = {}) {
    const items = this._read();
    const index = items.findIndex(i => String(i._id) === String(id));
    if (index === -1) return null;
    
    // Check if updating password
    if (updates.password && this.defaultPreSave) {
      await this.defaultPreSave(updates);
    }

    items[index] = {
      ...items[index],
      ...updates,
      updatedAt: new Date().toISOString()
    };
    this._write(items);
    return wrapDoc(items[index], this);
  }

  async findByIdAndDelete(id) {
    const items = this._read();
    const index = items.findIndex(i => String(i._id) === String(id));
    if (index === -1) return null;
    const [deleted] = items.splice(index, 1);
    this._write(items);
    return wrapDoc(deleted, this);
  }

  async countDocuments(query = {}) {
    const items = this._read();
    return items.filter(item => {
      for (const key of Object.keys(query)) {
        if (query[key] !== undefined && item[key] !== query[key]) {
          return false;
        }
      }
      return true;
    }).length;
  }

  async deleteMany(query = {}) {
    if (Object.keys(query).length === 0) {
      this._write([]);
      return { deletedCount: 0 };
    }
    const items = this._read();
    const remaining = items.filter(item => {
      for (const key of Object.keys(query)) {
        if (query[key] !== undefined && item[key] === query[key]) {
          return false;
        }
      }
      return true;
    });
    const deletedCount = items.length - remaining.length;
    this._write(remaining);
    return { deletedCount };
  }

  async insertMany(docs) {
    const results = [];
    for (const d of docs) {
      results.push(await this.create(d));
    }
    return results;
  }
}

function wrapDoc(rawDoc, collection) {
  if (!rawDoc) return null;
  const doc = { ...rawDoc };

  doc.save = async function() {
    return collection.findByIdAndUpdate(doc._id, doc);
  };

  doc.deleteOne = async function() {
    return collection.findByIdAndDelete(doc._id);
  };

  doc.comparePassword = async function(candidatePassword) {
    if (!doc.password) return false;
    return bcrypt.compare(candidatePassword, doc.password);
  };

  return doc;
}

// User password hashing hook for FileCollection
const userPreSave = async (userDoc) => {
  if (userDoc.password && !userDoc.password.startsWith('$2a$') && !userDoc.password.startsWith('$2b$')) {
    const salt = await bcrypt.genSalt(10);
    userDoc.password = await bcrypt.hash(userDoc.password, salt);
  }
};

const FileUser = new FileCollection('users', userPreSave);
const FilePackage = new FileCollection('packages');
const FileAppointment = new FileCollection('appointments');
const FileGalleryImage = new FileCollection('gallery');
const FileContact = new FileCollection('contacts');
const FileTreatmentImage = new FileCollection('treatment_images');
const FileStaff = new FileCollection('staff');
const FileCoupon = new FileCollection('coupons');
const FileReview = new FileCollection('reviews');
const FileSetting = new FileCollection('settings');

// Connection logic
async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/parlour';
  try {
    console.log(`[DB] Attempting connection to MongoDB at ${uri}...`);
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2500
    });
    isMongoConnected = true;
    console.log('[DB] Successfully connected to MongoDB database!');
  } catch (err) {
    isMongoConnected = false;
    console.warn(`[DB] MongoDB not reachable (${err.message}). Using persistent local JSON store fallback.`);
  }

  // Ensure default seed data exists
  await ensureInitialSeed();
}

async function ensureInitialSeed() {
  try {
    const User = getModel('User');
    const Package = getModel('Package');
    const GalleryImage = getModel('GalleryImage');
    const Appointment = getModel('Appointment');

    // 1. Initial Owner Account
    const ownerEmail = (process.env.OWNER_EMAIL || 'owner@parlour.com').toLowerCase();
    const existingOwner = await User.findOne({ email: ownerEmail });
    if (!existingOwner) {
      console.log(`[DB Seed] Creating initial Owner account (${ownerEmail})...`);
      const defaultPassword = process.env.OWNER_PASSWORD || 'Owner@Parlour123';
      const hashedPassword = await bcrypt.hash(defaultPassword, 10);
      
      await User.create({
        name: process.env.OWNER_NAME || 'Parlour Owner',
        email: ownerEmail,
        password: hashedPassword,
        role: 'owner',
        status: 'Active',
        phone: '+91 98765 43210',
        joinDate: new Date().toISOString().split('T')[0]
      });
      console.log(`[DB Seed] Initial Owner account created successfully! Credentials: ${ownerEmail} / ${defaultPassword}`);
    }

    // 2. Initial Packages
    const packageCount = await Package.countDocuments();
    if (packageCount === 0) {
      console.log('[DB Seed] Seeding default parlour packages...');
      const defaultPackages = [
        // SKIN CARE
        {
          name: 'Facial',
          category: 'Skin Care',
          price: '₹300 – ₹1,250',
          duration: '45–60 mins',
          desc: 'Refresh your skin with relaxing facial treatments designed to cleanse, nourish and enhance your natural glow.',
          includes: ['Deep Pore Cleansing', 'Steam & Exfoliation', 'Nourishing Glow Mask', 'Relaxing Face & Neck Massage'],
          image: '/images/facial-treatment.jpg',
          status: 'Active',
          isFeatured: true,
          order: 1
        },

        // HAIR CARE
        {
          name: 'Hair Spa',
          category: 'Hair Care',
          price: '₹800',
          duration: '60 mins',
          desc: 'Relaxing hair spa treatment to nourish your hair and improve its softness and shine.',
          includes: ['Scalp Detox Massage', 'Deep Conditioning Cream', 'Steam Therapy', 'Gentle Blow Dry'],
          image: '/images/hair-spa.jpg',
          status: 'Active',
          isFeatured: true,
          order: 2
        },
        {
          name: 'Haircut',
          category: 'Hair Care',
          price: '₹250',
          duration: '30 mins',
          desc: 'Professional haircut services to give your hair a fresh and stylish look.',
          includes: ['Hair Texture Consultation', 'Precision Cut & Trimming', 'Styling & Setting'],
          image: '/images/haircut.jpg',
          status: 'Active',
          isFeatured: true,
          order: 3
        },

        // BODY CARE
        {
          name: 'Full Body Wax',
          category: 'Body Care',
          price: '₹800',
          duration: '60 mins',
          desc: 'Full body waxing service for smooth and well-groomed skin.',
          includes: ['Skin Pre-Cleanse & Prep', 'Gentle Organic Wax Application', 'Post-Wax Soothing Aloe Gel'],
          image: '/images/body-wax.jpg',
          status: 'Active',
          isFeatured: true,
          order: 4
        },
        {
          name: 'Manicure & Pedicure',
          category: 'Body Care',
          price: '₹600',
          duration: '60 mins',
          desc: 'Complete hand and foot care with nail grooming and a relaxing beauty treatment.',
          includes: ['Warm Herbal Soak', 'Nail Shaping & Cuticle Care', 'Exfoliating Scrub', 'Hydrating Hand & Foot Massage'],
          image: '/images/nail-art.jpg',
          status: 'Active',
          isFeatured: true,
          order: 5
        },

        // MAKEUP & BRIDAL
        {
          name: 'Party Makeup',
          category: 'Makeup & Bridal',
          price: '₹800',
          duration: '60 mins',
          desc: 'Beautiful party makeup to help you look confident and elegant for special occasions.',
          includes: ['Skin Primer & Base Preparation', 'Eye Makeup & Lash Setting', 'Lip Color & Highlight', 'Long-Lasting Setting Mist'],
          image: '/images/party-makeup.jpg',
          status: 'Active',
          isFeatured: true,
          order: 6
        },
        {
          name: 'Engagement Makeup',
          category: 'Makeup & Bridal',
          price: '₹2,000',
          duration: '90 mins',
          desc: 'Elegant makeup styling for your special engagement celebration.',
          includes: ['HD Flawless Skin Base', 'Contouring & Strobing', 'Dramatic Eye Styling & Lashes', 'Hairstyling Assistance'],
          image: '/images/bridal-makeup.jpg',
          status: 'Active',
          isFeatured: true,
          order: 7
        },
        {
          name: 'Bridal Makeup',
          category: 'Makeup & Bridal',
          price: 'Contact for Pricing',
          specialBenefit: 'One complimentary makeup service with the bridal booking.',
          duration: '120 mins',
          desc: 'Professional bridal makeup to make your special day memorable.',
          includes: ['Waterproof HD Bridal Base', 'Jewelry, Saree & Dupatta Draping', 'Premium False Lashes', 'Complimentary Guest Makeup Service'],
          image: '/images/bridal-makeup.jpg',
          status: 'Active',
          isFeatured: true,
          order: 8
        }
      ];

      for (const pkg of defaultPackages) {
        await Package.create(pkg);
      }
      console.log('[DB Seed] 8 Actual parlour packages created.');
    }

    // 3. Initial Gallery Images
    const galleryCount = await GalleryImage.countDocuments();
    if (galleryCount === 0) {
      console.log('[DB Seed] Seeding initial gallery images...');
      const sampleImages = [
        {
          title: 'Evening Glam Party Makeover',
          category: 'Party Makeup & Makeover',
          tags: ['Party Makeup', 'Glam', 'Evening Glow'],
          description: 'Stunning dewy party makeover with subtle smokey eyes and rose nude lips.',
          base64String: '/image1.png',
          isPublished: true,
          uploadDate: '2026-10-10'
        },
        {
          title: 'Royal HD Bridal Transformation',
          category: 'Bridal Makeup & Makeover',
          tags: ['Bridal', 'HD Makeup', 'Traditional'],
          description: 'Flawless full bridal makeup with waterproof HD base and traditional jewelry setting.',
          base64String: '/image3.png',
          isPublished: true,
          uploadDate: '2026-10-11'
        },
        {
          title: 'Keratin Smoothing & Hollywood Waves',
          category: 'Hair Styling & Hairstyles',
          tags: ['Hair Styling', 'Keratin', 'Waves'],
          description: 'Silky frizz-free finish with textured Hollywood waves and bounce.',
          base64String: '/image2.png',
          isPublished: true,
          uploadDate: '2026-10-12'
        },
        {
          title: 'Rose Gold Chrome Nail Extensions',
          category: 'Nail Art',
          tags: ['Nail Art', 'Chrome', 'Gel Extension'],
          description: 'Hand-painted intricate chrome floral accents on custom gel extensions.',
          base64String: '/image1.png',
          isPublished: true,
          uploadDate: '2026-10-12'
        },
        {
          title: 'Organic Rose Blossom Manicure',
          category: 'Manicure',
          tags: ['Manicure', 'Organic', 'Cuticle Care'],
          description: 'Gentle cuticle therapy, dead sea salt scrub, rose petal infusion, and collagen massage.',
          base64String: '/image2.png',
          isPublished: true,
          uploadDate: '2026-10-13'
        },
        {
          title: 'Eucalyptus Detox Spa Pedicure',
          category: 'Pedicure',
          tags: ['Pedicure', 'Spa', 'Callus Care'],
          description: 'Revitalizing foot soak with organic eucalyptus oil and heel smoothing scrub.',
          base64String: '/image3.png',
          isPublished: true,
          uploadDate: '2026-10-13'
        },
        {
          title: 'Herbal Acupressure Foot Massage',
          category: 'Foot Massage',
          tags: ['Foot Massage', 'Reflexology', 'Stress Relief'],
          description: 'Targeted pressure point therapy using warm sesame and camphor oil.',
          base64String: '/hero.png',
          isPublished: true,
          uploadDate: '2026-10-14'
        },
        {
          title: '24K Gold Youth Radiance Facial',
          category: 'Other Treatments',
          tags: ['Facial', '24K Gold', 'Skin Rejuvenation'],
          description: 'Pure 24-karat gold leaf treatment infused with botanical peptides.',
          base64String: '/image1.png',
          isPublished: true,
          uploadDate: '2026-10-14'
        }
      ];
      for (const img of sampleImages) {
        await GalleryImage.create(img);
      }
    }

    // 4. Sample Appointments
    const apptCount = await Appointment.countDocuments();
    if (apptCount === 0) {
      console.log('[DB Seed] Seeding sample appointments...');
      const sampleAppointments = [
        { user: 'Aditi Sharma', email: 'aditi.s@example.com', phone: '9876543211', service: 'Glowing Facial', date: '2026-10-18', time: '10:00 AM', amount: '₹2500', status: 'Confirmed' },
        { user: 'Priya Patel', email: 'priya.p@example.com', phone: '9876543212', service: 'Keratin Smoothing Treatment', date: '2026-10-19', time: '12:30 PM', amount: '₹8000', status: 'Pending' },
        { user: 'Sneha Gupta', email: 'sneha.g@example.com', phone: '9876543213', service: 'Aroma Relaxation Massage', date: '2026-10-20', time: '04:00 PM', amount: '₹4000', status: 'Confirmed' }
      ];
      for (const appt of sampleAppointments) {
        await Appointment.create(appt);
      }
    }
    // 5. Initial Staff Members
    const Staff = getModel('Staff');
    const staffCount = await Staff.countDocuments();
    if (staffCount === 0) {
      console.log('[DB Seed] Seeding parlour staff specialists...');
      const defaultStaff = [
        {
          name: 'Pooja Sharma',
          role: 'Master Hair Stylist & Keratin Expert',
          specialization: ['Hair Styling', 'Balayage & Highlights', 'Keratin Treatments', 'Hair Spa'],
          experience: '8+ years',
          phone: '+91 98765 43221',
          email: 'pooja.stylist@parlour.com',
          image: '/image2.png',
          status: 'Active',
          workingHours: '09:00 AM - 07:00 PM',
          daysOff: ['Monday']
        },
        {
          name: 'Meera Sen',
          role: 'Senior Bridal & HD Makeup Artist',
          specialization: ['HD Bridal Makeup', 'Party Glam', 'Traditional Makeover', 'Draping'],
          experience: '6+ years',
          phone: '+91 98765 43222',
          email: 'meera.bridal@parlour.com',
          image: '/image3.png',
          status: 'Active',
          workingHours: '10:00 AM - 08:00 PM',
          daysOff: ['Tuesday']
        },
        {
          name: 'Ananya Verma',
          role: 'Skincare Specialist & Aesthetician',
          specialization: ['24K Gold Facial', 'Acne Treatments', 'Organic Fruit Packs', 'Anti-Aging Therapy'],
          experience: '5+ years',
          phone: '+91 98765 43223',
          email: 'ananya.skin@parlour.com',
          image: '/image1.png',
          status: 'Active',
          workingHours: '09:30 AM - 07:30 PM',
          daysOff: ['Wednesday']
        },
        {
          name: 'Kavita Nair',
          role: 'Nail Artist & Spa Therapist',
          specialization: ['Gel Extensions', 'Chrome Nail Art', 'Spa Pedicure', 'Reflexology'],
          experience: '4+ years',
          phone: '+91 98765 43224',
          email: 'kavita.nail@parlour.com',
          image: '/hero.png',
          status: 'Active',
          workingHours: '10:00 AM - 08:00 PM',
          daysOff: ['Thursday']
        }
      ];
      for (const s of defaultStaff) {
        await Staff.create(s);
      }
    }

    // 6. Initial Offers & Coupons
    const Coupon = getModel('Coupon');
    const couponCount = await Coupon.countDocuments();
    if (couponCount === 0) {
      console.log('[DB Seed] Seeding initial promotional coupons...');
      const defaultCoupons = [
        {
          code: 'GLOW15',
          discountType: 'percentage',
          discountValue: 15,
          minOrderAmount: 1500,
          maxDiscount: 750,
          description: '15% OFF on all Skincare and Facial Treatments',
          category: 'skin',
          validUntil: '2027-12-31',
          status: 'Active'
        },
        {
          code: 'BRIDAL500',
          discountType: 'fixed',
          discountValue: 500,
          minOrderAmount: 3000,
          maxDiscount: 500,
          description: '₹500 Flat Discount on Bridal and Party Makeover Packages',
          category: 'all',
          validUntil: '2027-12-31',
          status: 'Active'
        },
        {
          code: 'WELCOME10',
          discountType: 'percentage',
          discountValue: 10,
          minOrderAmount: 1000,
          maxDiscount: 500,
          description: '10% OFF for new visitors on your first appointment booking',
          category: 'all',
          validUntil: '2027-12-31',
          status: 'Active'
        }
      ];
      for (const c of defaultCoupons) {
        await Coupon.create(c);
      }
    }

    // 7. Initial Customer Reviews / Testimonials
    const Review = getModel('Review');
    const reviewCount = await Review.countDocuments();
    if (reviewCount === 0) {
      console.log('[DB Seed] Seeding customer testimonials...');
      const defaultReviews = [
        {
          author: 'Sunita Mehra',
          rating: 5,
          service: 'Royal HD Bridal Transformation',
          comment: 'Meera did my bridal makeup and it was an absolute dream! Looked stunning in photos and lasted throughout the entire ceremony without smudging. 💖',
          verified: true,
          isPublished: true,
          date: '2026-10-12'
        },
        {
          author: 'Pooja Agarwal',
          rating: 5,
          service: 'Glowing Facial',
          comment: 'The organic fruit facial gave me the best radiant glow before my cousin wedding. The ambiance was calm, super hygienic, and welcoming.',
          verified: true,
          isPublished: true,
          date: '2026-10-14'
        },
        {
          author: 'Deepika Joshi',
          rating: 5,
          service: 'Keratin Smoothing Treatment',
          comment: 'Pooja is a miracle worker with hair! My frizzy unruly locks are now silky smooth and easy to style. Worth every single rupee.',
          verified: true,
          isPublished: true,
          date: '2026-10-15'
        },
        {
          author: 'Ritika Sengupta',
          rating: 5,
          service: 'Rose Gold Chrome Nail Extensions',
          comment: 'Intricate and gorgeous nail art. It has been over 3 weeks and the gel extensions are still completely intact. Very hygienic setup.',
          verified: true,
          isPublished: true,
          date: '2026-10-16'
        }
      ];
      for (const r of defaultReviews) {
        await Review.create(r);
      }
    }

    // 8. Business Settings
    const Setting = getModel('Setting');
    const settingsCount = await Setting.countDocuments();
    if (settingsCount === 0) {
      console.log('[DB Seed] Seeding default parlour settings...');
      const defaultSettings = {
        key: 'general',
        value: {
          parlourName: 'Shree Ambika Beauty Parlour & Spa',
          tagline: 'Beauty That Glows Naturally',
          phone: '+91 98765 43210',
          whatsappNumber: '919876543210',
          email: 'shreeambika@gmail.com',
          address: 'Shop No. 12, Ambika Galleria, Main Road, City Center',
          timings: 'Monday - Sunday: 9:00 AM - 8:00 PM',
          cancellationPolicy: 'Free cancellation or rescheduling up to 2 hours before your scheduled appointment.',
          currency: 'INR (₹)',
          socialLinks: {
            instagram: 'https://instagram.com/shreeambikabeauty',
            facebook: 'https://facebook.com/shreeambikabeauty',
            whatsapp: 'https://wa.me/919876543210'
          }
        }
      };
      await Setting.create(defaultSettings);
    }
  } catch (seedErr) {
    console.error('[DB Seed] Error during seed check:', seedErr.message);
  }
}

function getModel(name) {
  if (isMongoConnected) {
    switch (name) {
      case 'User': return MongooseUser;
      case 'Package': return MongoosePackage;
      case 'Appointment': return MongooseAppointment;
      case 'GalleryImage': return MongooseGalleryImage;
      case 'Contact': return MongooseContact;
      case 'TreatmentImage': return MongooseTreatmentImage;
      case 'Staff': return MongooseStaff;
      case 'Coupon': return MongooseCoupon;
      case 'Review': return MongooseReview;
      case 'Setting': return MongooseSetting;
    }
  }

  // Fallback store
  switch (name) {
    case 'User': return FileUser;
    case 'Package': return FilePackage;
    case 'Appointment': return FileAppointment;
    case 'GalleryImage': return FileGalleryImage;
    case 'Contact': return FileContact;
    case 'TreatmentImage': return FileTreatmentImage;
    case 'Staff': return FileStaff;
    case 'Coupon': return FileCoupon;
    case 'Review': return FileReview;
    case 'Setting': return FileSetting;
  }
}

module.exports = {
  connectDB,
  ensureInitialSeed,
  getModel,
  get isMongoConnected() {
    return isMongoConnected;
  }
};
