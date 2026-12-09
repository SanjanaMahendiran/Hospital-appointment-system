const mongoose = require('mongoose');

const SPECIALIZATIONS = ['Cardiology', 'Neurology', 'Pediatrics', 'Dermatology', 'Orthopedics', 'General Medicine'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const doctorSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    specialization: { type: String, required: true, enum: SPECIALIZATIONS },
    experience: { type: Number, required: true, min: 0 },   // years
    fee: { type: Number, required: true, min: 0 },          // rupees
    availability: { type: String, required: true },         // display text: "Mon, Wed, Fri"
    availableDays: [{ type: String, enum: DAYS }],          // real data used for validation
    consultationTypes: [{ type: String, enum: ['In-person', 'Online'] }],
    rating: { type: Number, min: 0, max: 5, default: 4.5 },
    bio: { type: String, default: '' },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Virtual fields are computed on the fly and are not stored in MongoDB.
// "Dr. Priya Sharma" becomes "PS" (your frontend shows this in the avatar circle)
doctorSchema.virtual('initials').get(function () {
  return this.name.replace(/^Dr\.?\s+/i, '').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
});

// "In-person and Online" (your profile modal shows this)
doctorSchema.virtual('type').get(function () {
  return (this.consultationTypes || []).join(' and ');
});

doctorSchema.set('toJSON', {
  virtuals: true,
  versionKey: false,
  transform: (_doc, ret) => { delete ret.id; return ret; },
});

module.exports = mongoose.model('Doctor', doctorSchema);