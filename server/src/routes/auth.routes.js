const express = require('express');
const authController = require('../controllers/auth.controller');
const { protect } = require('../middleware/auth');
const rateLimit = require('express-rate-limit');

const router = express.Router();

const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 10,
  message: 'Too many requests, please try again later.'
});

const hospitalController = require('../controllers/hospital.controller');

router.post('/register', strictLimiter, authController.register);
router.post('/register-hospital', strictLimiter, hospitalController.registerHospital);
router.post('/login', strictLimiter, authController.login);
router.post('/logout', authController.logout);
router.post('/refresh', authController.refresh);
router.post('/forgot-password', strictLimiter, authController.forgotPassword);
router.post('/reset-password', strictLimiter, authController.resetPassword);

router.use(protect);
router.get('/me', authController.getMe);
router.post('/change-password', authController.changePassword);

module.exports = router;