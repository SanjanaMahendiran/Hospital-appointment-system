const jwt = require('jsonwebtoken');
const User = require('../models/user');

// Creates a login token that contains the user's id and role
// (this is what middleware/auth.js reads as req.user)
const signToken = (user) =>
  jwt.sign({ id: user._id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });

// POST /api/auth/register
exports.register = async (req, res) => {
  try {
    const { name, email, password, phone, age, gender } = req.body;

    // Note: role is NOT taken from the request, so nobody can register as admin.
    // The model hashes the password automatically before saving.
    const user = await User.create({ name, email, password, phone, age, gender });

    res.status(201).json({ token: signToken(user), user });
  } catch (err) {
    // Email already exists
    if (err.code === 11000) {
      return res.status(400).json({ message: 'This email is already registered' });
    }
    // Model validation errors (short password, bad email, etc.)
    if (err.name === 'ValidationError') {
      const message = Object.values(err.errors).map((e) => e.message).join(', ');
      return res.status(400).json({ message });
    }
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/auth/login
exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    // password has select:false in the model, so we must ask for it here
    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }

    res.json({ token: signToken(user), user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/auth/me  (needs a valid token)
exports.me = async (req, res) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.json({ user });
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
};