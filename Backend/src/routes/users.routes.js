const express = require('express');
const { protect, authorize } = require('../middleware/auth.middleware');
const userController = require('../controllers/user.controller');
const userValidation = require('../validations/user.validation');

const router = express.Router();

// All routes require authentication
router.use(protect);

// User profile routes
router.get('/profile', userController.getProfile);
router.put('/profile', userValidation.validateUpdateProfile, userController.updateProfile);
router.delete('/profile', userController.deleteProfile);

// Device management
router.get('/devices', userController.getDevices);
router.post('/devices', userValidation.validateAddDevice, userController.addDevice);
router.put('/devices/:deviceId', userValidation.validateUpdateDevice, userController.updateDevice);
router.delete('/devices/:deviceId', userController.removeDevice);

// Health data routes
router.get('/health/latest', userController.getLatestHealthData);
router.get('/health/history', userValidation.validateHealthHistory, userController.getHealthHistory);
router.get('/health/trends', userValidation.validateTrends, userController.getHealthTrends);
router.get('/health/summary', userValidation.validateSummary, userController.getHealthSummary);

// Alerts routes
router.get('/alerts', userController.getAlerts);
router.put('/alerts/:alertId/acknowledge', userController.acknowledgeAlert);
router.put('/alerts/:alertId/resolve', userController.resolveAlert);

// Goals and preferences
router.get('/goals', userController.getGoals);
router.post('/goals', userValidation.validateGoal, userController.createGoal);
router.put('/goals/:goalId', userValidation.validateGoal, userController.updateGoal);
router.delete('/goals/:goalId', userController.deleteGoal);

// Export data
router.get('/export/health-report', userValidation.validateExport, userController.exportHealthReport);
router.get('/export/data', userValidation.validateExport, userController.exportUserData);

// Admin only routes
router.get('/all', authorize('admin'), userController.getAllUsers);
router.get('/:userId', authorize('admin'), userController.getUserById);
router.put('/:userId/status', authorize('admin'), userController.updateUserStatus);

module.exports = router;