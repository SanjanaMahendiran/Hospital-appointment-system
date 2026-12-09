const mongoose = require('mongoose');

const appointmentSchema = new mongoose.Schema(
  {
    appointmentId: { type: String, required: true, unique: true },   // e.g. APT-2026-483920
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    doctor: { type: mongoose.Schema.Types.ObjectId, ref: 'Doctor', required: true },

    // Who the visit is for (a user can book for a family member)
    patient: {
      name: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      phone: { type: String, required: true, match: /^[0-9]{10}$/ },
      age: { type: Number, required: true, min: 1, max: 120 },
      gender: { type: String, required: true, enum: ['Female', 'Male', 'Other'] },
    },

    // Copies kept so the dashboard still reads correctly if a doctor record changes later
    doctorName: { type: String, required: true },
    specialization: { type: String, required: true },

    date: { type: String, required: true },   // "2026-11-02"
    time: { type: String, required: true },   // "09:00 AM"
    consultationType: { type: String, required: true, enum: ['In-person', 'Online'] },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    notes: { type: String, trim: true, maxlength: 500, default: '' },

    status: { type: String, enum: ['Confirmed', 'Completed', 'Cancelled'], default: 'Confirmed' },
    cancelledAt: Date,
  },
  { timestamps: true }
);

// ANTI DOUBLE-BOOKING RULE, enforced by the database itself:
// one doctor can't have two *Confirmed* appointments at the same date and time.
// Cancelled ones are ignored, so a cancelled slot can be booked again.
appointmentSchema.index(
  { doctor: 1, date: 1, time: 1 },
  { unique: true, partialFilterExpression: { status: 'Confirmed' } }
);

appointmentSchema.set('toJSON', { versionKey: false });

module.exports = mongoose.model('Appointment', appointmentSchema);