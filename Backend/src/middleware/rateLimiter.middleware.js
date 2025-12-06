const rateLimit = require('express-rate-limit');
const slowDown = require('express-slow-down');

// General rate limiting
const generalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX) || 100, // limit each IP to 100 requests per windowMs
  message: {
    success: false,
    message: 'Too many requests from this IP, please try again later.',
    retryAfter: Math.ceil((parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000) / 1000)
  },
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    // Skip rate limiting for health checks
    return req.path === '/health';
  }
});

// Strict rate limiting for authentication endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // limit each IP to 5 requests per windowMs
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again later.',
    retryAfter: 900
  },
  standardHeaders: true,
  legacyHeaders: false
});

// Speed limiter for heavy endpoints
const speedLimiter = slowDown({
  windowMs: 15 * 60 * 1000, // 15 minutes
  delayAfter: 50, // allow 50 requests per 15 minutes at full speed
  delayMs: 500, // slow down by 500ms per request after delayAfter
  maxDelayMs: 20000 // maximum delay of 20 seconds
});

// Sensor data specific rate limiting (higher limits for IoT devices)
const sensorLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 1000, // Allow high frequency sensor data
  message: {
    success: false,
    message: 'Sensor data rate limit exceeded',
    retryAfter: 60
  },
  keyGenerator: (req) => {
    // Use device ID instead of IP for sensor endpoints
    return req.headers['x-device-id'] || req.ip;
  },
  skip: (req) => {
    // Skip if no device ID provided (will fall back to general limiter)
    return !req.headers['x-device-id'];
  }
});

// Chatbot specific rate limiting
const chatbotLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minute
  max: 30, // Allow 30 messages per minute per user
  message: {
    success: false,
    message: 'Too many chatbot messages, please wait before sending more.',
    retryAfter: 60
  },
  keyGenerator: (req) => {
    // Use user ID for authenticated requests, IP as fallback
    return req.user?.id || req.ip;
  },
  standardHeaders: true,
  legacyHeaders: false
});

module.exports = {
  generalLimiter,
  authLimiter,
  speedLimiter,
  sensorLimiter,
  chatbotLimiter
};