const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, 'Enter a valid email'],
    },
    // select:false means queries never return the hash unless you ask for it
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      select: false,
    },
    phone: { type: String, trim: true, match: [/^[0-9]{10}$/, 'Enter a 10-digit phone number'] },
    age: { type: Number, min: [1, 'Age must be between 1 and 120'], max: [120, 'Age must be between 1 and 120'] },
    gender: { type: String, enum: ['Female', 'Male', 'Other'] },
    role: { type: String, enum: ['patient', 'admin'], default: 'patient' },
  },
  { timestamps: true }
);

// Hash the password before saving, whenever it is new or changed
userSchema.pre('save', async function () {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, 10);
});

userSchema.methods.comparePassword = function (plain) {
  return bcrypt.compare(plain, this.password);
};

// Never include the password when a user is sent as JSON
userSchema.set('toJSON', {
  versionKey: false,
  transform: (_doc, ret) => { delete ret.password; return ret; },
});

module.exports = mongoose.model('User', userSchema);