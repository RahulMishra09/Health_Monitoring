const { verifyAccessToken } = require('../config/jwt');
const { APIError, asyncHandler } = require('./error.middleware');
const User = require('../models/User');

// Protect routes - require valid JWT
const protect = asyncHandler(async (req, res, next) => {
  let token;

  // Get token from header
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  // Make sure token exists
  if (!token) {
    throw new APIError('Access denied. No token provided.', 401);
  }

  try {
    // Verify token
    const decoded = verifyAccessToken(token);
    
    // Get user from database
    const user = await User.findById(decoded.id).select('-password -refreshTokens');
    if (!user) {
      throw new APIError('User not found', 401);
    }

    // Check if user is active
    if (!user.isActive) {
      throw new APIError('Account is deactivated', 401);
    }

    // Check if user account is verified
    if (!user.isVerified && req.path !== '/verify-email') {
      throw new APIError('Please verify your email address', 401);
    }

    // Add user to req object
    req.user = user;
    next();
  } catch (error) {
    if (error.message === 'Invalid or expired access token') {
      throw new APIError('Invalid or expired token', 401);
    }
    throw error;
  }
});

// Role-based authorization
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      throw new APIError('Access denied. Authentication required.', 401);
    }

    if (!roles.includes(req.user.role)) {
      throw new APIError('Access denied. Insufficient permissions.', 403);
    }

    next();
  };
};

// Optional authentication - doesn't fail if no token
const optionalAuth = asyncHandler(async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (token) {
    try {
      const decoded = verifyAccessToken(token);
      const user = await User.findById(decoded.id).select('-password -refreshTokens');
      
      if (user && user.isActive) {
        req.user = user;
      }
    } catch (error) {
      // Silent fail for optional auth
      req.user = null;
    }
  }

  next();
});

// Device authentication for IoT devices
const deviceAuth = asyncHandler(async (req, res, next) => {
  const deviceId = req.headers['x-device-id'];
  const apiKey = req.headers['x-api-key'];

  if (!deviceId || !apiKey) {
    throw new APIError('Device ID and API key required', 401);
  }

  // Here you would verify the device credentials
  // This is a simplified version
  const Device = require('../models/Device');
  const device = await Device.findOne({ deviceId, apiKey, isActive: true });
  
  if (!device) {
    throw new APIError('Invalid device credentials', 401);
  }

  req.device = device;
  next();
});

module.exports = {
  protect,
  authorize,
  optionalAuth,
  deviceAuth
};