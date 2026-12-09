const mongoose = require('mongoose');
const Doctor = require('../models/doctor.js');
const Appointment = require('../models/appointment.js');
const AppError = require('../utils/AppError');
const { parseAvailability } = require('../utils/days');
const { TIME_SLOTS, isValidDateString, weekdayOf, isSlotInPast, todayString } = require('../utils/dates');

// Make user text safe to use inside a search pattern
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

async function findActiveDoctor(id) {
  if (!mongoose.isValidObjectId(id)) throw new AppError('Doctor not found', 404);
  const doctor = await Doctor.findOne({ _id: id, isActive: true });
  if (!doctor) throw new AppError('Doctor not found', 404);
  return doctor;
}

// GET /api/doctors?search=&specialization=&experience=0-5|5-10|10+
exports.listDoctors = async (req, res) => {
  const { search, specialization, experience } = req.query;
  const filter = { isActive: true };

  if (typeof specialization === 'string' && specialization) filter.specialization = specialization;

  if (typeof search === 'string' && search.trim()) {
    const rx = new RegExp(escapeRegex(search.trim()), 'i'); // 'i' = ignore upper/lower case
    filter.$or = [{ name: rx }, { specialization: rx }];
  }

  if (experience === '0-5') filter.experience = { $lte: 5 };
  else if (experience === '5-10') filter.experience = { $gt: 5, $lte: 10 };
  else if (experience === '10+') filter.experience = { $gt: 10 };

  const doctors = await Doctor.find(filter).sort({ _id: 1 });
  res.json({ count: doctors.length, doctors });
};

// GET /api/doctors/:id
exports.getDoctor = async (req, res) => {
  res.json({ doctor: await findActiveDoctor(req.params.id) });
};

// GET /api/doctors/:id/slots?date=YYYY-MM-DD
// Tells the booking page which time buttons are free for that doctor on that day
exports.getSlots = async (req, res) => {
  const doctor = await findActiveDoctor(req.params.id);
  const { date } = req.query;
  if (!isValidDateString(date)) throw new AppError('Date must be in YYYY-MM-DD format', 400);
  if (date < todayString()) throw new AppError('Please choose today or a future date', 400);

  // Doctor doesn't work that weekday: every slot is unavailable
  if (!doctor.availableDays.includes(weekdayOf(date))) {
    return res.json({
      date,
      workingDay: false,
      message: `${doctor.name} is not available on ${weekdayOf(date)}. Available: ${doctor.availability}.`,
      slots: TIME_SLOTS.map((time) => ({ time, available: false })),
    });
  }

  // Which slots are already taken by Confirmed appointments?
  const booked = await Appointment.find({ doctor: doctor._id, date, status: 'Confirmed' }).select('time');
  const bookedTimes = new Set(booked.map((a) => a.time));

  res.json({
    date,
    workingDay: true,
    slots: TIME_SLOTS.map((time) => ({
      time,
      available: !bookedTimes.has(time) && !isSlotInPast(date, time),
    })),
  });
};

// ---------- Admin only ----------

// POST /api/doctors
exports.createDoctor = async (req, res) => {
  const body = { ...req.body };
  if (!body.availableDays?.length) body.availableDays = parseAvailability(body.availability);
  if (!body.consultationTypes?.length) body.consultationTypes = ['In-person'];
  const doctor = await Doctor.create(body);
  res.status(201).json({ doctor });
};

// PUT /api/doctors/:id
exports.updateDoctor = async (req, res) => {
  const doctor = await findActiveDoctor(req.params.id);
  const body = { ...req.body };
  delete body._id;
  if (body.availability && !body.availableDays) body.availableDays = parseAvailability(body.availability);
  doctor.set(body);
  await doctor.save();
  res.json({ doctor });
};

// DELETE /api/doctors/:id
// "Soft delete": we hide the doctor instead of erasing the record,
// so old appointments that point to this doctor keep working
exports.deleteDoctor = async (req, res) => {
  const doctor = await findActiveDoctor(req.params.id);
  doctor.isActive = false;
  await doctor.save();
  res.json({ message: `${doctor.name} has been removed from the doctors list.` });
};