/**
 * Authentication Routes
 */

const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const { register, login, getProfile, updateAvatar } = require('../controllers/authController');
const authMiddleware = require('../middleware/auth');

// Validation rules
// NOTE: Do NOT use normalizeEmail() — it modifies emails (e.g. strips dots in Gmail)
// which causes login to fail after registration.
const registerValidation = [
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
  body('email').trim().isEmail().withMessage('Please enter a valid email'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
];

const loginValidation = [
  body('email').trim().isEmail().withMessage('Please enter a valid email'),
  body('password').notEmpty().withMessage('Password is required'),
];

// Routes
router.post('/register', registerValidation, register);
router.post('/login', loginValidation, login);
router.get('/profile', authMiddleware, getProfile);
router.patch('/avatar', authMiddleware, updateAvatar);

module.exports = router;
