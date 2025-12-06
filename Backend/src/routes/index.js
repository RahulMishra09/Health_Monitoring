const express = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./users.routes');
const sensorRoutes = require('./sensors.routes');
const healthRoutes = require('./health.routes');
const analyticsRoutes = require('./analytics.routes');
const adminRoutes = require('./admin.routes');
const realtimeRoutes = require('./realtime.routes');
const chatbotRoutes = require('../chatbot/routes/chatbot.routes');

const router = express.Router();

// API version and info
router.get('/', (req, res) => {
  res.json({
    name: 'Health Monitoring API',
    version: '1.0.0',
    description: 'Comprehensive backend system for health monitoring with real-time sensor data processing',
    endpoints: {
      auth: '/api/auth',
      users: '/api/users',
      sensors: '/api/sensors',
      health: '/api/health',
      analytics: '/api/analytics',
      admin: '/api/admin',
      realtime: '/api/realtime',
      chatbot: '/api/chatbot'
    },
    documentation: '/api/docs',
    status: 'active'
  });
});

// Route definitions
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/sensors', sensorRoutes);
router.use('/health', healthRoutes);
router.use('/analytics', analyticsRoutes);
router.use('/admin', adminRoutes);
router.use('/realtime', realtimeRoutes);
router.use('/chatbot', chatbotRoutes);

module.exports = router;