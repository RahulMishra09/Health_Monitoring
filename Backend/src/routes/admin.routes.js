const express = require('express');
const { protect, authorize } = require('../middleware/auth.middleware');
const adminController = require('../controllers/admin.controller');
const adminValidation = require('../validations/admin.validation');

const router = express.Router();

// All routes require admin authentication
router.use(protect);
router.use(authorize('admin'));

// System overview
router.get('/dashboard', adminController.getDashboard);
router.get('/system/status', adminController.getSystemStatus);
router.get('/system/health', adminController.getSystemHealth);

// User management
router.get('/users', adminValidation.validateUserQuery, adminController.getUsers);
router.get('/users/:userId', adminController.getUserDetails);
router.put('/users/:userId/status', adminValidation.validateUserStatus, adminController.updateUserStatus);
router.delete('/users/:userId', adminController.deleteUser);

// Device management
router.get('/devices', adminValidation.validateDeviceQuery, adminController.getDevices);
router.get('/devices/:deviceId', adminController.getDeviceDetails);
router.put('/devices/:deviceId/status', adminValidation.validateDeviceStatus, adminController.updateDeviceStatus);
router.delete('/devices/:deviceId', adminController.deleteDevice);

// Data management
router.get('/data/statistics', adminController.getDataStatistics);
router.get('/data/quality', adminValidation.validateDataQualityQuery, adminController.getDataQuality);
router.post('/data/cleanup', adminValidation.validateCleanupQuery, adminController.performDataCleanup);
router.post('/data/export', adminValidation.validateBulkExport, adminController.exportBulkData);

// Alert management
router.get('/alerts', adminValidation.validateAlertQuery, adminController.getAlerts);
router.get('/alerts/statistics', adminController.getAlertStatistics);
router.put('/alerts/bulk-action', adminValidation.validateBulkAction, adminController.performBulkAlertAction);

// ML and analytics management
router.get('/ml/models', adminController.getMLModels);
router.post('/ml/models/retrain', adminValidation.validateModelRetrain, adminController.retrainModel);
router.get('/ml/performance', adminController.getMLPerformance);

// System configuration
router.get('/config', adminController.getSystemConfig);
router.put('/config', adminValidation.validateSystemConfig, adminController.updateSystemConfig);

// Monitoring and logs
router.get('/logs', adminValidation.validateLogQuery, adminController.getLogs);
router.get('/metrics', adminValidation.validateMetricsQuery, adminController.getSystemMetrics);
router.get('/performance', adminController.getPerformanceMetrics);

// Backup and restore
router.post('/backup', adminController.createBackup);
router.get('/backups', adminController.getBackups);
router.post('/restore', adminValidation.validateRestore, adminController.restoreFromBackup);

module.exports = router;