const User = require('../models/User');
const Device = require('../models/Device');
const HealthMetrics = require('../models/HealthMetrics');
const Alert = require('../models/Alert');
const { APIError, asyncHandler } = require('../middleware/error.middleware');
const logger = require('../utils/logger');

// Get user profile
const getProfile = asyncHandler(async (req, res) => {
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

// Delete user profile
const deleteProfile = asyncHandler(async (req, res) => {
  // This should be implemented carefully with proper data cleanup
  await User.findByIdAndUpdate(req.user.id, {
    isActive: false,
    email: `deleted_${Date.now()}_${req.user.email}`
  });

  logger.info(`User profile deactivated: ${req.user.email}`);

  res.json({
    success: true,
    message: 'Profile deactivated successfully'
  });
});

// Get user devices
const getDevices = asyncHandler(async (req, res) => {
  const devices = await Device.find({ userId: req.user.id, isActive: true })
    .sort({ createdAt: -1 });

  res.json({
    success: true,
    data: {
      devices
    }
  });
});

// Add new device
const addDevice = asyncHandler(async (req, res) => {
  const deviceData = {
    ...req.body,
    userId: req.user.id
  };

  const device = await Device.create(deviceData);

  // Add to user's connected devices
  await User.findByIdAndUpdate(req.user.id, {
    $push: { connectedDevices: device._id }
  });

  logger.info(`New device added for user ${req.user.email}:`, device.deviceId);

  res.status(201).json({
    success: true,
    message: 'Device added successfully',
    data: {
      device
    }
  });
});

// Update device
const updateDevice = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  
  const device = await Device.findOne({
    _id: deviceId,
    userId: req.user.id
  });

  if (!device) {
    throw new APIError('Device not found', 404);
  }

  const updatedDevice = await Device.findByIdAndUpdate(
    deviceId,
    req.body,
    { new: true, runValidators: true }
  );

  res.json({
    success: true,
    message: 'Device updated successfully',
    data: {
      device: updatedDevice
    }
  });
});

// Remove device
const removeDevice = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  
  const device = await Device.findOne({
    _id: deviceId,
    userId: req.user.id
  });

  if (!device) {
    throw new APIError('Device not found', 404);
  }

  await Device.findByIdAndUpdate(deviceId, { isActive: false });
  
  // Remove from user's connected devices
  await User.findByIdAndUpdate(req.user.id, {
    $pull: { connectedDevices: deviceId }
  });

  logger.info(`Device removed for user ${req.user.email}:`, device.deviceId);

  res.json({
    success: true,
    message: 'Device removed successfully'
  });
});

// Get latest health data
const getLatestHealthData = asyncHandler(async (req, res) => {
  const latestMetrics = await HealthMetrics.getLatestForUser(req.user.id, 1);
  
  res.json({
    success: true,
    data: {
      metrics: latestMetrics[0] || null,
      timestamp: new Date()
    }
  });
});

// Get health history
const getHealthHistory = asyncHandler(async (req, res) => {
  const { startDate, endDate, limit = 100 } = req.query;
  
  const metrics = await HealthMetrics.getMetricsInRange(
    req.user.id,
    new Date(startDate),
    new Date(endDate)
  ).limit(parseInt(limit));

  res.json({
    success: true,
    data: {
      metrics,
      count: metrics.length
    }
  });
});

// Get health trends
const getHealthTrends = asyncHandler(async (req, res) => {
  // Implementation would calculate trends over time
  res.json({
    success: true,
    data: {
      message: 'Health trends endpoint - implementation pending'
    }
  });
});

// Get health summary
const getHealthSummary = asyncHandler(async (req, res) => {
  // Implementation would provide summary statistics
  res.json({
    success: true,
    data: {
      message: 'Health summary endpoint - implementation pending'
    }
  });
});

// Get user alerts
const getAlerts = asyncHandler(async (req, res) => {
  const { status = 'active', limit = 50 } = req.query;
  
  const query = { userId: req.user.id };
  if (status !== 'all') {
    query.status = status;
  }

  const alerts = await Alert.find(query)
    .sort({ triggeredAt: -1 })
    .limit(parseInt(limit));

  res.json({
    success: true,
    data: {
      alerts
    }
  });
});

// Acknowledge alert
const acknowledgeAlert = asyncHandler(async (req, res) => {
  const { alertId } = req.params;
  const { notes } = req.body;
  
  const alert = await Alert.findOne({
    _id: alertId,
    userId: req.user.id
  });

  if (!alert) {
    throw new APIError('Alert not found', 404);
  }

  await alert.acknowledge(req.user.id, 'app', notes);

  res.json({
    success: true,
    message: 'Alert acknowledged successfully'
  });
});

// Resolve alert
const resolveAlert = asyncHandler(async (req, res) => {
  const { alertId } = req.params;
  const { notes } = req.body;
  
  const alert = await Alert.findOne({
    _id: alertId,
    userId: req.user.id
  });

  if (!alert) {
    throw new APIError('Alert not found', 404);
  }

  await alert.resolve(req.user.id, 'manual', notes);

  res.json({
    success: true,
    message: 'Alert resolved successfully'
  });
});

// Placeholder implementations for remaining methods
const getGoals = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Goals endpoint - implementation pending' } });
});

const createGoal = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Create goal endpoint - implementation pending' } });
});

const updateGoal = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Update goal endpoint - implementation pending' } });
});

const deleteGoal = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Delete goal endpoint - implementation pending' } });
});

const exportHealthReport = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Export health report endpoint - implementation pending' } });
});

const exportUserData = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Export user data endpoint - implementation pending' } });
});

const getAllUsers = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Get all users endpoint - implementation pending' } });
});

const getUserById = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Get user by ID endpoint - implementation pending' } });
});

const updateUserStatus = asyncHandler(async (req, res) => {
  res.json({ success: true, data: { message: 'Update user status endpoint - implementation pending' } });
});

module.exports = {
  getProfile,
  updateProfile,
  deleteProfile,
  getDevices,
  addDevice,
  updateDevice,
  removeDevice,
  getLatestHealthData,
  getHealthHistory,
  getHealthTrends,
  getHealthSummary,
  getAlerts,
  acknowledgeAlert,
  resolveAlert,
  getGoals,
  createGoal,
  updateGoal,
  deleteGoal,
  exportHealthReport,
  exportUserData,
  getAllUsers,
  getUserById,
  updateUserStatus
};