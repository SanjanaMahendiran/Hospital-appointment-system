const Appointment = require('../models/appointment');
const Doctor = require('../models/doctor');
const User = require('../models/user');

// Same date helpers your doctorController already uses
const { TIME_SLOTS, isValidDateString, weekdayOf, isSlotInPast, todayString } = require('../utils/dates');

// e.g. APT-2026-483920
const makeId = () =>
  `APT-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

// One place to turn database errors into friendly messages
const handleError = (res, err) => {
  // Unique index hit: this doctor already has a Confirmed booking at that date and time
  if (err.code === 11000) {
    return res.status(409).json({ message: 'This time slot is already booked. Please choose another time.' });
  }
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors).map((e) => e.message).join(', ');
    return res.status(400).json({ message });
  }
  if (err.name === 'CastError') {
    return res.status(400).json({ message: 'Invalid id' });
  }
  console.error(err);
  res.status(500).json({ message: 'Server error' });
};

// POST /api/appointments   (logged-in users)
exports.bookAppointment = async (req, res) => {
  try {
    const { doctorId, date, time, consultationType, reason, notes, patient } = req.body;

    if (!doctorId || !date || !time || !consultationType || !reason || !patient) {
      return res.status(400).json({ message: 'Please fill in all required fields' });
    }
    if (!isValidDateString(date)) {
      return res.status(400).json({ message: 'Date must be in YYYY-MM-DD format' });
    }
    if (date < todayString()) {
      return res.status(400).json({ message: 'You cannot book a date in the past' });
    }
    if (!TIME_SLOTS.includes(time)) {
      return res.status(400).json({ message: 'Please choose a valid time slot' });
    }
    if (isSlotInPast(date, time)) {
      return res.status(400).json({ message: 'That time has already passed. Please choose a later slot' });
    }

    const doctor = await Doctor.findById(doctorId);
    if (!doctor || !doctor.isActive) {
      return res.status(404).json({ message: 'Doctor not found' });
    }

    // Is the doctor working on that weekday?
    const weekday = weekdayOf(date);
    if (!doctor.availableDays.includes(weekday)) {
      return res.status(400).json({ message: `${doctor.name} is not available on ${weekday}` });
    }
    if (!doctor.consultationTypes.includes(consultationType)) {
      return res.status(400).json({ message: `${doctor.name} does not offer ${consultationType} consultations` });
    }

    // Create the appointment. If the random id happens to exist already, try a new one.
    let appointment;
    for (let i = 0; i < 5; i++) {
      try {
        appointment = await Appointment.create({
          appointmentId: makeId(),
          user: req.user.id,
          doctor: doctor._id,
          patient,
          doctorName: doctor.name,
          specialization: doctor.specialization,
          date,
          time,
          consultationType,
          reason,
          notes,
        });
        break;
      } catch (err) {
        if (err.code === 11000 && err.keyPattern && err.keyPattern.appointmentId) continue;
        throw err;
      }
    }
    if (!appointment) {
      return res.status(500).json({ message: 'Could not create the appointment, please try again' });
    }

    res.status(201).json({ appointment });
  } catch (err) {
    handleError(res, err);
  }
};

// GET /api/appointments/mine   (the logged-in user's own appointments)
exports.myAppointments = async (req, res) => {
  try {
    const appointments = await Appointment.find({ user: req.user.id }).sort({ date: 1, createdAt: 1 });
    res.json({ count: appointments.length, appointments });
  } catch (err) {
    handleError(res, err);
  }
};

// PATCH /api/appointments/:id/cancel   (:id is the appointmentId, e.g. APT-2026-483920)
exports.cancelAppointment = async (req, res) => {
  try {
    const appointment = await Appointment.findOne({ appointmentId: req.params.id });
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    const isOwner = String(appointment.user) === String(req.user.id);
    if (!isOwner && req.user.role !== 'admin') {
      return res.status(403).json({ message: 'You can only cancel your own appointments' });
    }
    if (appointment.status !== 'Confirmed') {
      return res.status(400).json({ message: 'Only confirmed appointments can be cancelled' });
    }

    appointment.status = 'Cancelled';
    appointment.cancelledAt = new Date();
    await appointment.save();

    res.json({ appointment });
  } catch (err) {
    handleError(res, err);
  }
};

// GET /api/appointments?status=Confirmed   (admin only: every appointment)
exports.allAppointments = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status) filter.status = req.query.status;

    const appointments = await Appointment.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 });

    res.json({ count: appointments.length, appointments });
  } catch (err) {
    handleError(res, err);
  }
};

// PATCH /api/appointments/:id/status   body: { "status": "Completed" }   (admin only)
exports.updateStatus = async (req, res) => {
  try {
    const { status } = req.body;
    if (!['Confirmed', 'Completed', 'Cancelled'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Confirmed, Completed or Cancelled' });
    }

    const appointment = await Appointment.findOne({ appointmentId: req.params.id });
    if (!appointment) {
      return res.status(404).json({ message: 'Appointment not found' });
    }

    appointment.status = status;
    appointment.cancelledAt = status === 'Cancelled' ? new Date() : undefined;
    await appointment.save();

    res.json({ appointment });
  } catch (err) {
    handleError(res, err);
  }
};

// GET /api/appointments/stats   (admin only: numbers for the admin dashboard)
exports.stats = async (_req, res) => {
  try {
    const [total, confirmed, completed, cancelled, patients, doctors] = await Promise.all([
      Appointment.countDocuments(),
      Appointment.countDocuments({ status: 'Confirmed' }),
      Appointment.countDocuments({ status: 'Completed' }),
      Appointment.countDocuments({ status: 'Cancelled' }),
      User.countDocuments({ role: 'patient' }),
      Doctor.countDocuments({ isActive: true }),
    ]);

    res.json({ total, confirmed, completed, cancelled, patients, doctors });
  } catch (err) {
    handleError(res, err);
  }
};