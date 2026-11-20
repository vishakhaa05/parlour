require('dotenv').config();
const { connectDB, ensureInitialSeed, getModel } = require('./db');
const bcrypt = require('bcryptjs');

async function seed() {
  console.log('--- Starting Database Seeder ---');
  await connectDB();
  await ensureInitialSeed();

  const User = getModel('User');
  const Package = getModel('Package');
  const Appointment = getModel('Appointment');
  const GalleryImage = getModel('GalleryImage');

  console.log('\n--- Seeding Summary ---');
  console.log(`Users in database: ${await User.countDocuments()}`);
  console.log(`Packages in database: ${await Package.countDocuments()}`);
  console.log(`Appointments in database: ${await Appointment.countDocuments()}`);
  console.log(`Gallery images in database: ${await GalleryImage.countDocuments()}`);

  const ownerEmail = (process.env.OWNER_EMAIL || 'owner@parlour.com').toLowerCase();
  console.log(`\nOwner Account: ${ownerEmail}`);
  console.log(`Default Password: ${process.env.OWNER_PASSWORD || 'Owner@Parlour123'}`);
  console.log('--------------------------------\n');
  process.exit(0);
}

seed().catch(err => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
