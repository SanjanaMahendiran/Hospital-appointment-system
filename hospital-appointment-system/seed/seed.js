require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/user');
const Doctor = require('../models/doctor');
const Appointment = require('../models/appointment');
const { parseAvailability } = require('../utils/days');

const doctors = [
  { name: 'Dr. Priya Sharma', specialization: 'Cardiology', experience: 12, fee: 800, availability: 'Mon, Wed, Fri', rating: 4.8, bio: 'Heart specialist focused on preventive care and patient education.', type: 'In-person and Online' },
  { name: 'Dr. Ananya Rao', specialization: 'General Medicine', experience: 10, fee: 500, availability: 'Mon - Sat', rating: 4.7, bio: 'Experienced physician for routine checkups and family healthcare.', type: 'In-person and Online' },
  { name: 'Dr. Karan Singh', specialization: 'Pediatrics', experience: 9, fee: 600, availability: 'Mon - Fri', rating: 4.9, bio: 'Compassionate pediatrician caring for children of every age.', type: 'In-person' },
  { name: 'Dr. Meera Iyer', specialization: 'Dermatology', experience: 8, fee: 650, availability: 'Tue, Thu, Sat', rating: 4.6, bio: 'Provides clinical and cosmetic skin-care consultations.', type: 'In-person and Online' },
  { name: 'Dr. Vikram Rao', specialization: 'Orthopedics', experience: 14, fee: 700, availability: 'Mon - Sat', rating: 4.8, bio: 'Treats bone, joint, and sports-related conditions.', type: 'In-person' },
  { name: 'Dr. Neha Kapoor', specialization: 'Neurology', experience: 11, fee: 750, availability: 'Tue - Sat', rating: 4.7, bio: 'Specialist in brain, nerve, and headache disorders.', type: 'In-person and Online' },
  { name: 'Dr. Arjun Das', specialization: 'Cardiology', experience: 6, fee: 700, availability: 'Tue, Thu, Sat', rating: 4.5, bio: 'Supports patients with cardiac diagnostics and recovery plans.', type: 'In-person' },
  { name: 'Dr. Riya Patel', specialization: 'General Medicine', experience: 5, fee: 450, availability: 'Mon, Wed, Fri', rating: 4.6, bio: 'Offers friendly primary care for common health concerns.', type: 'In-person and Online' },
];

const demoUsers = [
  { name: 'Sanjana', email: 'patient@gmail.com', password: '123456', phone: '9876543210', age: 20, gender: 'Female', role: 'patient' },
  { name: 'Hospital Admin', email: 'admin@medicare.com', password: 'Admin@123', role: 'admin' },
];

(async () => {
  await connectDB();

  // npm run seed:reset  ->  wipe everything first
  if (process.argv.includes('--reset')) {
    await Promise.all([User.deleteMany({}), Doctor.deleteMany({}), Appointment.deleteMany({})]);
    console.log('Cleared users, doctors and appointments.');
  }

  for (const d of doctors) {
    const { type, ...rest } = d;
    if (await Doctor.findOne({ name: d.name })) continue; // already there
    await Doctor.create({
      ...rest,
      availableDays: parseAvailability(d.availability),  // "Mon - Sat" -> ['Mon',...,'Sat']
      consultationTypes: type.split(' and '),            // "In-person and Online" -> ['In-person','Online']
    });
  }
  console.log(`Doctors in database: ${await Doctor.countDocuments()}`);

  for (const u of demoUsers) {
    if (!(await User.findOne({ email: u.email }))) await User.create(u); // password is hashed by the model
  }
  console.log('Demo accounts ready:');
  console.log('  patient -> patient@gmail.com / 123456');
  console.log('  admin   -> admin@medicare.com / Admin@123');

  await Appointment.init(); // builds the anti-double-booking index
  await mongoose.disconnect();
})().catch((e) => { console.error(e); process.exit(1); });