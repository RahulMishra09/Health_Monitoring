const express = require('express');
const { authLimiter } = require('../middleware/rateLimiter.middleware');
const { protect } = require('../middleware/auth.middleware');
const authController = require('../controllers/auth.controller');
const authValidation = require('../validations/auth.validation');

const router = express.Router();

// Public routes (with rate limiting)
router.post('/register', authLimiter, authValidation.validateRegister, authController.register);
router.post('/login', authLimiter, authValidation.validateLogin, authController.login);
router.post('/refresh-token', authValidation.validateRefreshToken, authController.refreshToken);
router.post('/forgot-password', authLimiter, authValidation.validateForgotPassword, authController.forgotPassword);
router.post('/reset-password', authLimiter, authValidation.validateResetPassword, authController.resetPassword);
router.post('/verify-email', authValidation.validateVerifyEmail, authController.verifyEmail);
router.post('/resend-verification', authLimiter, authValidation.validateResendVerification, authController.resendVerification);

// Protected routes
router.post('/logout', protect, authController.logout);
router.post('/change-password', protect, authValidation.validateChangePassword, authController.changePassword);
router.get('/me', protect, authController.getMe);
router.put('/profile', protect, authValidation.validateUpdateProfile, authController.updateProfile);

module.exports = router;