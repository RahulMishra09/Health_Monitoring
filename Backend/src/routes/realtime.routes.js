const express = require('express');
const {
  getDashboardData,
  getStreamStatus,
  triggerHealthAnalysis,
  getConnectionInfo,
  refreshDashboard,
  getStreamingConfig,
  sendTestNotification
} = require('../controllers/realtime.controller');
const { protect } = require('../middleware/auth.middleware');

const router = express.Router();

// Apply authentication middleware to all routes
router.use(protect);

// Real-time dashboard endpoints
router.get('/dashboard', getDashboardData);
router.post('/dashboard/refresh', refreshDashboard);

// WebSocket streaming endpoints
router.get('/stream/status', getStreamStatus);
router.get('/stream/config', getStreamingConfig);
router.get('/connection/info', getConnectionInfo);

// Health analysis endpoints
router.post('/analysis/trigger', triggerHealthAnalysis);

// Testing and debugging endpoints
router.post('/test/notification', sendTestNotification);

module.exports = router;