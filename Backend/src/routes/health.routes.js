const express = require('express');
const { protect } = require('../middleware/auth.middleware');
const healthController = require('../controllers/health.controller');
const healthValidation = require('../validations/health.validation');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Current health status
router.get('/status', healthController.getCurrentHealthStatus);
router.get('/metrics/latest', healthController.getLatestMetrics);
router.get('/metrics/realtime', healthController.getRealtimeMetrics);

// Historical health data
router.get('/metrics/history', healthValidation.validateHistoryQuery, healthController.getHealthHistory);
router.get('/metrics/daily', healthValidation.validateDailyQuery, healthController.getDailyMetrics);
router.get('/metrics/weekly', healthValidation.validateWeeklyQuery, healthController.getWeeklyMetrics);
router.get('/metrics/monthly', healthValidation.validateMonthlyQuery, healthController.getMonthlyMetrics);

// Specific metric endpoints
router.get('/heart-rate', healthValidation.validateMetricQuery, healthController.getHeartRateData);
router.get('/blood-oxygen', healthValidation.validateMetricQuery, healthController.getBloodOxygenData);
router.get('/activity', healthValidation.validateMetricQuery, healthController.getActivityData);
router.get('/sleep', healthValidation.validateMetricQuery, healthController.getSleepData);
router.get('/stress', healthValidation.validateMetricQuery, healthController.getStressData);

// Health trends and analytics
router.get('/trends/overview', healthController.getHealthTrends);
router.get('/trends/heart-rate', healthController.getHeartRateTrends);
router.get('/trends/activity', healthController.getActivityTrends);
router.get('/trends/sleep', healthController.getSleepTrends);

// Health scores
router.get('/scores/overall', healthController.getOverallHealthScore);
router.get('/scores/cardiovascular', healthController.getCardiovascularScore);
router.get('/scores/fitness', healthController.getFitnessScore);
router.get('/scores/wellness', healthController.getWellnessScore);

// Health insights and recommendations
router.get('/insights', healthController.getHealthInsights);
router.get('/recommendations', healthController.getHealthRecommendations);

// Alerts and notifications
router.get('/alerts', healthController.getHealthAlerts);
router.get('/alerts/critical', healthController.getCriticalAlerts);

// Health reports
router.get('/reports/daily', healthValidation.validateReportQuery, healthController.getDailyReport);
router.get('/reports/weekly', healthValidation.validateReportQuery, healthController.getWeeklyReport);
router.get('/reports/monthly', healthValidation.validateReportQuery, healthController.getMonthlyReport);

// Comparative analysis
router.get('/compare/periods', healthValidation.validateCompareQuery, healthController.comparePeriods);
router.get('/compare/baseline', healthController.compareToBaseline);

// Export health data
router.get('/export/pdf', healthValidation.validateExportQuery, healthController.exportHealthReportPDF);
router.get('/export/csv', healthValidation.validateExportQuery, healthController.exportHealthDataCSV);

module.exports = router;