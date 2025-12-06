const crypto = require('crypto');
const User = require('../models/User');
const { generateTokenPair, verifyRefreshToken } = require('../config/jwt');
const { APIError, asyncHandler } = require('../middleware/error.middleware');
const emailService = require('../services/auth.service');
const logger = require('../utils/logger');

// Register new user
const register = asyncHandler(async (req, res) => {
  const {
    firstName,
    lastName,
    email,
    password,
    phone,
    dateOfBirth,
    gender
  } = req.body;

  // Check if user already exists
  const existingUser = await User.findOne({ email: email.toLowerCase() });
  if (existingUser) {
    throw new APIError('User with this email already exists', 400);
  }

  // Create user
  const user = await User.create({
    firstName,
    lastName,
    email: email.toLowerCase(),
    password,
    phone,
    dateOfBirth,
    gender
  });

  // Generate email verification token
  const verificationToken = user.generateEmailVerificationToken();
  await user.save();

  // Send verification email
  try {
    await emailService.sendVerificationEmail(user.email, verificationToken, user.fullName);
  } catch (error) {
    logger.error('Failed to send verification email:', error);
    // Don't fail registration if email fails
  }

  logger.info(`New user registered: ${user.email}`);

  res.status(201).json({
    success: true,
    message: 'User registered successfully. Please check your email for verification instructions.',
    data: {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        isVerified: user.isVerified
      }
    }
  });
});

// Login user
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // Find user and include password field
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  
  // Check if user exists
  if (!user) {
    throw new APIError('Invalid email or password', 401);
  }

  // Check if account is locked
  if (user.isLocked()) {
    throw new APIError('Account is temporarily locked due to too many failed login attempts', 423);
  }

  // Check if account is active
  if (!user.isActive) {
    throw new APIError('Account is deactivated', 401);
  }

  // Verify password
  const isPasswordValid = await user.comparePassword(password);
  if (!isPasswordValid) {
    await user.incrementLoginAttempts();
    throw new APIError('Invalid email or password', 401);
  }

  // Reset login attempts on successful login
  await user.resetLoginAttempts();

  // Generate token pair
  const tokenPayload = {
    id: user._id,
    email: user.email,
    role: user.role
  };
  
  const { accessToken, refreshToken } = generateTokenPair(tokenPayload);

  // Store refresh token
  user.addRefreshToken(refreshToken);
  await user.save();

  logger.info(`User logged in: ${user.email}`);

  res.json({
    success: true,
    message: 'Login successful',
    data: {
      user: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
        isVerified: user.isVerified,
        profileImage: user.profileImage
      },
      tokens: {
        accessToken,
        refreshToken
      }
    }
  });
});

// Refresh access token
const refreshToken = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;

  if (!refreshToken) {
    throw new APIError('Refresh token is required', 400);
  }

  try {
    // Verify refresh token
    const decoded = verifyRefreshToken(refreshToken);
    
    // Find user and check if refresh token exists
    const user = await User.findById(decoded.id);
    if (!user || !user.isActive) {
      throw new APIError('User not found or inactive', 401);
    }

    // Check if refresh token exists and is not revoked
    const tokenRecord = user.refreshTokens.find(rt => rt.token === refreshToken && !rt.isRevoked);
    if (!tokenRecord) {
      throw new APIError('Invalid refresh token', 401);
    }

    // Generate new token pair
    const tokenPayload = {
      id: user._id,
      email: user.email,
      role: user.role
    };
    
    const tokens = generateTokenPair(tokenPayload);

    // Remove old refresh token and add new one
    user.removeRefreshToken(refreshToken);
    user.addRefreshToken(tokens.refreshToken);
    await user.save();

    res.json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        tokens
      }
    });
  } catch (error) {
    throw new APIError('Invalid or expired refresh token', 401);
  }
});

// Logout user
const logout = asyncHandler(async (req, res) => {
  const { refreshToken } = req.body;
  
  if (refreshToken) {
    // Remove refresh token from user record
    const user = await User.findById(req.user.id);
    if (user) {
      user.removeRefreshToken(refreshToken);
      await user.save();
    }
  }

  logger.info(`User logged out: ${req.user.email}`);

  res.json({
    success: true,
    message: 'Logged out successfully'
  });
});

// Get current user
const getMe = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).populate('connectedDevices');
  
  res.json({
    success: true,
    data: {
      user
    }
  });
});

// Update user profile
const updateProfile = asyncHandler(async (req, res) => {
  const allowedFields = [
    'firstName', 'lastName', 'phone', 'dateOfBirth', 'gender',
    'height', 'weight', 'bloodType', 'medicalConditions',
    'medications', 'allergies', 'emergencyContacts',
    'healthcareProviders', 'healthGoals', 'notifications',
    'privacy', 'timezone'
  ];

  const updates = {};
  Object.keys(req.body).forEach(key => {
    if (allowedFields.includes(key)) {
      updates[key] = req.body[key];
    }
  });

  const user = await User.findByIdAndUpdate(
    req.user.id,
    updates,
    { new: true, runValidators: true }
  );

  logger.info(`User profile updated: ${user.email}`);

  res.json({
    success: true,
    message: 'Profile updated successfully',
    data: {
      user
    }
  });
});

// Change password
const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  // Get user with password
  const user = await User.findById(req.user.id).select('+password');

  // Verify current password
  const isCurrentPasswordValid = await user.comparePassword(currentPassword);
  if (!isCurrentPasswordValid) {
    throw new APIError('Current password is incorrect', 400);
  }

  // Update password
  user.password = newPassword;
  await user.save();

  logger.info(`Password changed for user: ${user.email}`);

  res.json({
    success: true,
    message: 'Password changed successfully'
  });
});

// Forgot password
const forgotPassword = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    // Don't reveal whether user exists
    res.json({
      success: true,
      message: 'If an account with that email exists, a password reset email has been sent.'
    });
    return;
  }

  // Generate reset token
  const resetToken = user.generatePasswordResetToken();
  await user.save();

  // Send reset email
  try {
    await emailService.sendPasswordResetEmail(user.email, resetToken, user.fullName);
  } catch (error) {
    logger.error('Failed to send password reset email:', error);
    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
    throw new APIError('Failed to send reset email. Please try again later.', 500);
  }

  logger.info(`Password reset requested for: ${user.email}`);

  res.json({
    success: true,
    message: 'Password reset email sent successfully'
  });
});

// Reset password
const resetPassword = asyncHandler(async (req, res) => {
  const { token, newPassword } = req.body;

  // Hash the token and find user
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  
  const user = await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() }
  });

  if (!user) {
    throw new APIError('Invalid or expired reset token', 400);
  }

  // Update password and clear reset fields
  user.password = newPassword;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();

  logger.info(`Password reset completed for: ${user.email}`);

  res.json({
    success: true,
    message: 'Password reset successfully'
  });
});

// Verify email
const verifyEmail = asyncHandler(async (req, res) => {
  const { token } = req.body;

  // Hash the token and find user
  const hashedToken = crypto.createHash('sha256').update(token).digest('hex');
  
  const user = await User.findOne({
    emailVerificationToken: hashedToken,
    emailVerificationExpires: { $gt: Date.now() }
  });

  if (!user) {
    throw new APIError('Invalid or expired verification token', 400);
  }

  // Mark email as verified
  user.isVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  logger.info(`Email verified for: ${user.email}`);

  res.json({
    success: true,
    message: 'Email verified successfully'
  });
});

// Resend verification email
const resendVerification = asyncHandler(async (req, res) => {
  const { email } = req.body;

  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) {
    throw new APIError('User not found', 404);
  }

  if (user.isVerified) {
    throw new APIError('Email is already verified', 400);
  }

  // Generate new verification token
  const verificationToken = user.generateEmailVerificationToken();
  await user.save();

  // Send verification email
  try {
    await emailService.sendVerificationEmail(user.email, verificationToken, user.fullName);
  } catch (error) {
    logger.error('Failed to send verification email:', error);
    throw new APIError('Failed to send verification email. Please try again later.', 500);
  }

  res.json({
    success: true,
    message: 'Verification email sent successfully'
  });
});

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  getMe,
  updateProfile,
  changePassword,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification
};