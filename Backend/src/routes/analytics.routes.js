const express = require('express');
const { protect } = require('../middleware/auth.middleware');
const analyticsController = require('../controllers/analytics.controller');
const analyticsValidation = require('../validations/analytics.validation');

const router = express.Router();

// All routes require authentication
router.use(protect);

// Aggregated data endpoints
router.get('/summary', analyticsValidation.validateSummaryQuery, analyticsController.getSummary);
router.get('/trends', analyticsValidation.validateTrendsQuery, analyticsController.getTrends);
router.get('/patterns', analyticsValidation.validatePatternsQuery, analyticsController.getPatterns);

// Time-based analytics
router.get('/hourly', analyticsValidation.validateTimeQuery, analyticsController.getHourlyAnalytics);
router.get('/daily', analyticsValidation.validateTimeQuery, analyticsController.getDailyAnalytics);
router.get('/weekly', analyticsValidation.validateTimeQuery, analyticsController.getWeeklyAnalytics);
router.get('/monthly', analyticsValidation.validateTimeQuery, analyticsController.getMonthlyAnalytics);

// Statistical analysis
router.get('/statistics', analyticsValidation.validateStatsQuery, analyticsController.getStatistics);
router.get('/correlations', analyticsValidation.validateCorrelationQuery, analyticsController.getCorrelations);
router.get('/distributions', analyticsValidation.validateDistributionQuery, analyticsController.getDistributions);

// Predictive analytics
router.get('/predictions', analyticsValidation.validatePredictionQuery, analyticsController.getPredictions);
router.get('/risk-assessment', analyticsController.getRiskAssessment);
router.get('/anomaly-detection', analyticsValidation.validateAnomalyQuery, analyticsController.getAnomalyDetection);

// Comparative analytics
router.get('/benchmarks', analyticsController.getBenchmarks);
router.get('/peer-comparison', analyticsController.getPeerComparison);
router.get('/goal-progress', analyticsController.getGoalProgress);

// Advanced analytics
router.get('/ml-insights', analyticsController.getMLInsights);
router.get('/health-score-breakdown', analyticsController.getHealthScoreBreakdown);
router.get('/activity-patterns', analyticsController.getActivityPatterns);
router.get('/sleep-analysis', analyticsController.getSleepAnalysis);

module.exports = router;