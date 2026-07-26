/**
 * Authentication Controller
 * Handles user registration, login, profile, and avatar updates
 */

const jwt = require('jsonwebtoken');
const { validationResult } = require('express-validator');
const User = require('../models/User');

// Generate JWT token
const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET || 'fallback_secret',
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

/**
 * POST /api/auth/register
 * Register a new user
 */
const register = async (req, res) => {
  try {
    console.log('📝 Register attempt:', { name: req.body.name, email: req.body.email });

    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ Validation failed:', errors.array());
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      console.log('❌ Missing fields:', { name: !!name, email: !!email, password: !!password });
      return res.status(400).json({ error: 'Name, email and password are all required.' });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase().trim() });
    if (existingUser) {
      console.log('❌ Email already in use:', email);
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    // Create user
    const user = new User({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password
    });

    await user.save();
    console.log('✅ User created successfully:', user._id, user.email);

    // Generate token
    const token = generateToken(user._id);

    res.status(201).json({
      message: 'Account created successfully!',
      token,
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('❌ Register error full details:', error);

    // Mongoose validation error
    if (error.name === 'ValidationError') {
      const msg = Object.values(error.errors).map(e => e.message).join(', ');
      return res.status(400).json({ error: msg });
    }

    // Duplicate key error (race condition on email unique index)
    if (error.code === 11000) {
      return res.status(400).json({ error: 'An account with this email already exists.' });
    }

    res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
};

/**
 * POST /api/auth/login
 * Log in an existing user
 */
const login = async (req, res) => {
  try {
    console.log('🔑 Login attempt:', req.body.email);

    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: errors.array()[0].msg });
    }

    const { email, password } = req.body;

    // Find user with password (select:false means we must explicitly ask for it)
    const user = await User.findOne({ email: email.toLowerCase().trim() }).select('+password');
    if (!user) {
      console.log('❌ No user found for email:', email);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      console.log('❌ Wrong password for:', email);
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    // Update last login
    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user._id);
    console.log('✅ Login successful:', user._id, user.email);

    res.json({
      message: 'Login successful!',
      token,
      user: user.toPublicJSON()
    });
  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
};

/**
 * GET /api/auth/profile
 * Get current user's profile
 */
const getProfile = async (req, res) => {
  try {
    const NewsAnalysis = require('../models/NewsAnalysis');

    // Get user stats
    const [totalAnalyses, sentimentStats] = await Promise.all([
      NewsAnalysis.countDocuments({ userId: req.userId }),
      NewsAnalysis.aggregate([
        { $match: { userId: req.userId } },
        { $group: { _id: '$sentiment', count: { $sum: 1 } } }
      ])
    ]);

    const stats = { total: totalAnalyses, positive: 0, negative: 0, neutral: 0 };
    sentimentStats.forEach(s => {
      stats[s._id.toLowerCase()] = s.count;
    });

    res.json({
      user: req.user.toPublicJSON(),
      stats
    });
  } catch (error) {
    console.error('Profile error:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
};

/**
 * PATCH /api/auth/avatar
 * Update the logged-in user's avatar (base64 image string)
 */
const updateAvatar = async (req, res) => {
  try {
    const { avatar } = req.body;

    // avatar can be a base64 data URL (e.g. "data:image/png;base64,...") or null to remove it
    if (avatar && typeof avatar === 'string') {
      // Basic size guard — base64 images can get large; cap around ~2MB encoded
      if (avatar.length > 2_800_000) {
        return res.status(400).json({ error: 'Image is too large. Please use an image under 2MB.' });
      }
      if (!avatar.startsWith('data:image/')) {
        return res.status(400).json({ error: 'Invalid image format.' });
      }
    }

    req.user.avatar = avatar || null;
    await req.user.save();

    console.log('🖼️  Avatar updated for user:', req.user._id);

    res.json({
      message: 'Avatar updated successfully!',
      user: req.user.toPublicJSON()
    });
  } catch (error) {
    console.error('Update avatar error:', error);
    res.status(500).json({ error: 'Failed to update avatar.' });
  }
};

module.exports = { register, login, getProfile, updateAvatar };
