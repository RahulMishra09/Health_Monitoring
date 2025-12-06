const AggregatedData = require('../models/AggregatedData');
const HealthMetrics = require('../models/HealthMetrics');
const { APIError, asyncHandler } = require('../middleware/error.middleware');
const { aggregateHealthData, getHealthMetricsOptimized } = require('../utils/database');
const { cache } = require('../config/redis');

// Generate placeholder responses for analytics endpoints
const generatePlaceholderResponse = (endpoint) => {
  return asyncHandler(async (req, res) => {
    res.json({
      success: true,
      data: {
        message: `${endpoint} analytics endpoint - implementation pending`,
        userId: req.user.id,
        timestamp: new Date(),
        query: req.query
      }
    });
  });
};

// Optimized analytics endpoints with caching
const getSummary = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { 
    period = '7d',
    metrics = ['heartRate', 'bloodOxygen', 'activity', 'sleep'] 
  } = req.query;

  // Try to get cached summary first
  const cacheKey = `analytics_summary:${userId}:${period}:${metrics.join(',')}`;
  let cachedSummary = await cache.get(cacheKey);
  
  if (cachedSummary) {
    return res.json({
      success: true,
      data: cachedSummary,
      cached: true
    });
  }

  // Calculate date range
  let startDate, endDate = new Date();
  switch (period) {
    case '24h':
      startDate = new Date(Date.now() - 24 * 60 * 60 * 1000);
      break;
    case '7d':
      startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      break;
    case '30d':
      startDate = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      break;
    default:
      startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  }

  try {
    // Get optimized health metrics data
    const healthData = await getHealthMetricsOptimized(userId, {
      startDate,
      endDate,
      metrics: Array.isArray(metrics) ? metrics : [metrics],
      useCache: false // Don't use internal caching since we're caching the result
    });

    // Calculate summary statistics
    const summary = calculateSummaryStats(healthData, metrics);

    // Cache the result for 10 minutes
    await cache.set(cacheKey, summary, 600);

    res.json({
      success: true,
      data: summary,
      cached: false
    });
  } catch (error) {
    throw new APIError('Failed to generate analytics summary', 500);
  }
});

const getDailyAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { 
    metric = 'heartRate',
    days = 30 
  } = req.query;

  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const endDate = new Date();

  try {
    const aggregatedData = await aggregateHealthData(
      userId,
      metric,
      'day',
      startDate,
      endDate
    );

    res.json({
      success: true,
      data: {
        metric,
        period: 'daily',
        days: parseInt(days),
        data: aggregatedData,
        summary: calculatePeriodSummary(aggregatedData),
        timestamp: new Date()
      }
    });
  } catch (error) {
    throw new APIError(`Failed to get daily ${metric} analytics`, 500);
  }
});

const getWeeklyAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { 
    metric = 'heartRate',
    weeks = 12 
  } = req.query;

  const startDate = new Date(Date.now() - weeks * 7 * 24 * 60 * 60 * 1000);
  const endDate = new Date();

  try {
    const aggregatedData = await aggregateHealthData(
      userId,
      metric,
      'week',
      startDate,
      endDate
    );

    res.json({
      success: true,
      data: {
        metric,
        period: 'weekly',
        weeks: parseInt(weeks),
        data: aggregatedData,
        summary: calculatePeriodSummary(aggregatedData),
        timestamp: new Date()
      }
    });
  } catch (error) {
    throw new APIError(`Failed to get weekly ${metric} analytics`, 500);
  }
});

const getMonthlyAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { 
    metric = 'heartRate',
    months = 12 
  } = req.query;

  const startDate = new Date(Date.now() - months * 30 * 24 * 60 * 60 * 1000);
  const endDate = new Date();

  try {
    const aggregatedData = await aggregateHealthData(
      userId,
      metric,
      'month',
      startDate,
      endDate
    );

    res.json({
      success: true,
      data: {
        metric,
        period: 'monthly',
        months: parseInt(months),
        data: aggregatedData,
        summary: calculatePeriodSummary(aggregatedData),
        timestamp: new Date()
      }
    });
  } catch (error) {
    throw new APIError(`Failed to get monthly ${metric} analytics`, 500);
  }
});

const getTrends = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { 
    metrics = ['heartRate', 'bloodOxygen', 'activity'],
    period = '30d'
  } = req.query;

  const cacheKey = `trends:${userId}:${Array.isArray(metrics) ? metrics.join(',') : metrics}:${period}`;
  let cachedTrends = await cache.get(cacheKey);
  
  if (cachedTrends) {
    return res.json({
      success: true,
      data: cachedTrends,
      cached: true
    });
  }

  try {
    const trends = {};
    const metricsArray = Array.isArray(metrics) ? metrics : [metrics];
    
    // Calculate trends for each metric
    for (const metric of metricsArray) {
      const trendData = await calculateTrendAnalysis(userId, metric, period);
      trends[metric] = trendData;
    }

    // Cache trends for 30 minutes
    await cache.set(cacheKey, trends, 1800);

    res.json({
      success: true,
      data: trends,
      cached: false
    });
  } catch (error) {
    throw new APIError('Failed to calculate trends', 500);
  }
});

// Helper functions for calculations
const calculateSummaryStats = (data, metrics) => {
  const summary = {
    period: {
      start: data.length > 0 ? data[data.length - 1].timestamp : null,
      end: data.length > 0 ? data[0].timestamp : null,
      dataPoints: data.length
    },
    metrics: {}
  };

  metrics.forEach(metric => {
    const values = data
      .map(d => getMetricValue(d, metric))
      .filter(v => v !== null && v !== undefined);

    if (values.length > 0) {
      summary.metrics[metric] = {
        count: values.length,
        average: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100,
        min: Math.min(...values),
        max: Math.max(...values),
        latest: values[0]
      };
    }
  });

  return summary;
};

const calculatePeriodSummary = (aggregatedData) => {
  if (!aggregatedData || aggregatedData.length === 0) return null;

  const values = aggregatedData.map(d => d.avgValue).filter(v => v !== null);
  
  return {
    periods: aggregatedData.length,
    totalDataPoints: aggregatedData.reduce((sum, d) => sum + d.count, 0),
    overallAverage: Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100,
    trend: calculateSimpleTrend(values)
  };
};

const calculateTrendAnalysis = async (userId, metric, period) => {
  // Get historical data for trend analysis
  let days;
  switch (period) {
    case '7d': days = 7; break;
    case '30d': days = 30; break;
    case '90d': days = 90; break;
    default: days = 30;
  }

  const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const endDate = new Date();

  const data = await aggregateHealthData(userId, metric, 'day', startDate, endDate);
  const values = data.map(d => d.avgValue).filter(v => v !== null);

  return {
    direction: calculateSimpleTrend(values),
    slope: calculateTrendSlope(values),
    correlation: calculateAutoCorrelation(values),
    volatility: calculateVolatility(values),
    dataPoints: values.length
  };
};

const getMetricValue = (dataPoint, metric) => {
  const metricPaths = {
    heartRate: 'heartRate.bpm',
    bloodOxygen: 'bloodOxygen.spo2',
    activity: 'activity.steps.count',
    sleep: 'sleep.sleepQuality.score',
    stress: 'stress.level'
  };

  const path = metricPaths[metric];
  if (!path) return null;

  const parts = path.split('.');
  let value = dataPoint;
  
  for (const part of parts) {
    value = value?.[part];
    if (value === undefined) return null;
  }
  
  return value;
};

const calculateSimpleTrend = (values) => {
  if (values.length < 2) return 'stable';
  
  const recent = values.slice(-7); // Last 7 data points
  const earlier = values.slice(0, 7); // First 7 data points
  
  const recentAvg = recent.reduce((a, b) => a + b, 0) / recent.length;
  const earlierAvg = earlier.reduce((a, b) => a + b, 0) / earlier.length;
  
  const change = ((recentAvg - earlierAvg) / earlierAvg) * 100;
  
  if (change > 5) return 'increasing';
  if (change < -5) return 'decreasing';
  return 'stable';
};

const calculateTrendSlope = (values) => {
  if (values.length < 2) return 0;
  
  const n = values.length;
  const sumX = (n * (n - 1)) / 2;
  const sumY = values.reduce((a, b) => a + b, 0);
  const sumXY = values.reduce((sum, y, x) => sum + x * y, 0);
  const sumXX = (n * (n - 1) * (2 * n - 1)) / 6;
  
  return (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
};

const calculateAutoCorrelation = (values) => {
  if (values.length < 3) return 0;
  
  const n = values.length - 1;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  
  let numerator = 0;
  let denominator = 0;
  
  for (let i = 0; i < n; i++) {
    numerator += (values[i] - mean) * (values[i + 1] - mean);
    denominator += (values[i] - mean) ** 2;
  }
  
  return denominator !== 0 ? numerator / denominator : 0;
};

const calculateVolatility = (values) => {
  if (values.length < 2) return 0;
  
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance = values.reduce((sum, v) => sum + (v - mean) ** 2, 0) / values.length;
  
  return Math.sqrt(variance);
};

// Create remaining analytics endpoints as placeholders
const getPatterns = generatePlaceholderResponse('Patterns');
const getHourlyAnalytics = generatePlaceholderResponse('Hourly');
const getStatistics = generatePlaceholderResponse('Statistics');
const getCorrelations = generatePlaceholderResponse('Correlations');
const getDistributions = generatePlaceholderResponse('Distributions');
const getPredictions = generatePlaceholderResponse('Predictions');
const getRiskAssessment = generatePlaceholderResponse('Risk assessment');
const getAnomalyDetection = generatePlaceholderResponse('Anomaly detection');
const getBenchmarks = generatePlaceholderResponse('Benchmarks');
const getPeerComparison = generatePlaceholderResponse('Peer comparison');
const getGoalProgress = generatePlaceholderResponse('Goal progress');
const getMLInsights = generatePlaceholderResponse('ML insights');
const getHealthScoreBreakdown = generatePlaceholderResponse('Health score breakdown');
const getActivityPatterns = generatePlaceholderResponse('Activity patterns');
const getSleepAnalysis = generatePlaceholderResponse('Sleep analysis');

module.exports = {
  getSummary,
  getTrends,
  getPatterns,
  getHourlyAnalytics,
  getDailyAnalytics,
  getWeeklyAnalytics,
  getMonthlyAnalytics,
  getStatistics,
  getCorrelations,
  getDistributions,
  getPredictions,
  getRiskAssessment,
  getAnomalyDetection,
  getBenchmarks,
  getPeerComparison,
  getGoalProgress,
  getMLInsights,
  getHealthScoreBreakdown,
  getActivityPatterns,
  getSleepAnalysis
};