const mongoose = require('mongoose');
const logger = require('./logger');
const { connectDB, disconnectDB } = require('../config/database');

/**
 * Database Performance Optimization Utilities
 * Provides functions for optimizing database operations for health monitoring data
 */

/**
 * Create optimized bulk write operations for sensor data
 * @param {Array} sensorDataArray - Array of sensor data documents
 * @param {Object} options - Bulk write options
 * @returns {Promise} - Bulk write result
 */
const bulkWriteSensorData = async (sensorDataArray, options = {}) => {
  const SensorData = require('../models/SensorData');
  
  const defaultOptions = {
    ordered: false,        // Allow unordered operations for better performance
    bypassDocumentValidation: false,
    writeConcern: { w: 1, j: false }
  };
  
  const mergedOptions = { ...defaultOptions, ...options };
  
  // Prepare bulk operations
  const bulkOps = sensorDataArray.map(data => ({
    insertOne: {
      document: {
        ...data,
        receivedAt: new Date()
      }
    }
  }));
  
  try {
    const result = await SensorData.bulkWrite(bulkOps, mergedOptions);
    logger.info(`Bulk sensor data insert: ${result.insertedCount} documents inserted`);
    return result;
  } catch (error) {
    logger.error('Bulk sensor data insert failed:', error);
    throw error;
  }
};

/**
 * Create optimized bulk write operations for health metrics
 * @param {Array} healthMetricsArray - Array of health metrics documents
 * @param {Object} options - Bulk write options
 * @returns {Promise} Bulk write result
 */
const bulkWriteHealthMetrics = async (healthMetricsArray, options = {}) => {
  const HealthMetrics = require('../models/HealthMetrics');
  
  const defaultOptions = {
    ordered: false,
    bypassDocumentValidation: false,
    writeConcern: { w: 1, j: false }
  };
  
  const mergedOptions = { ...defaultOptions, ...options };
  
  const bulkOps = healthMetricsArray.map(data => ({
    insertOne: {
      document: data
    }
  }));
  
  try {
    const result = await HealthMetrics.bulkWrite(bulkOps, mergedOptions);
    logger.info(`Bulk health metrics insert: ${result.insertedCount} documents inserted`);
    return result;
  } catch (error) {
    logger.error('Bulk health metrics insert failed:', error);
    throw error;
  }
};

/**
 * Optimized aggregation for time-series health data
 * @param {string} userId - User ID
 * @param {string} metric - Metric type (heartRate, bloodOxygen, etc.)
 * @param {string} period - Aggregation period (hour, day, week, month)
 * @param {Date} startDate - Start date for aggregation
 * @param {Date} endDate - End date for aggregation
 * @returns {Promise} Aggregation result
 */
const aggregateHealthData = async (userId, metric, period, startDate, endDate) => {
  const HealthMetrics = require('../models/HealthMetrics');
  
  // Define time grouping based on period
  const timeGrouping = {
    hour: {
      year: { $year: '$timestamp' },
      month: { $month: '$timestamp' },
      day: { $dayOfMonth: '$timestamp' },
      hour: { $hour: '$timestamp' }
    },
    day: {
      year: { $year: '$timestamp' },
      month: { $month: '$timestamp' },
      day: { $dayOfMonth: '$timestamp' }
    },
    week: {
      year: { $year: '$timestamp' },
      week: { $week: '$timestamp' }
    },
    month: {
      year: { $year: '$timestamp' },
      month: { $month: '$timestamp' }
    }
  };
  
  const pipeline = [
    {
      $match: {
        userId: new mongoose.Types.ObjectId(userId),
        timestamp: {
          $gte: startDate,
          $lte: endDate
        },
        [`${metric}.${getMetricField(metric)}`]: { $exists: true }
      }
    },
    {
      $group: {
        _id: timeGrouping[period],
        count: { $sum: 1 },
        avgValue: { $avg: `$${metric}.${getMetricField(metric)}` },
        minValue: { $min: `$${metric}.${getMetricField(metric)}` },
        maxValue: { $max: `$${metric}.${getMetricField(metric)}` },
        firstTimestamp: { $first: '$timestamp' },
        lastTimestamp: { $last: '$timestamp' }
      }
    },
    {
      $sort: { '_id': 1 }
    }
  ];
  
  try {
    return await HealthMetrics.aggregate(pipeline).allowDiskUse(true);
  } catch (error) {
    logger.error(`Health data aggregation failed for ${metric}:`, error);
    throw error;
  }
};

/**
 * Get metric field name based on metric type
 */
const getMetricField = (metric) => {
  const fieldMap = {
    heartRate: 'bpm',
    bloodOxygen: 'spo2',
    steps: 'steps.count',
    stress: 'level',
    temperature: 'body.celsius'
  };
  
  return fieldMap[metric] || 'value';
};

/**
 * Optimized query for recent sensor data with pagination
 * @param {string} userId - User ID
 * @param {Object} options - Query options
 * @returns {Promise} Query result with pagination
 */
const getRecentSensorDataPaginated = async (userId, options = {}) => {
  const SensorData = require('../models/SensorData');
  
  const {
    page = 1,
    limit = 100,
    sensorType = null,
    hours = 24,
    select = 'timestamp sensorType heartRate motion quality'
  } = options;
  
  const skip = (page - 1) * limit;
  const timeThreshold = new Date(Date.now() - hours * 60 * 60 * 1000);
  
  const query = {
    userId: new mongoose.Types.ObjectId(userId),
    timestamp: { $gte: timeThreshold }
  };
  
  if (sensorType) {
    query.sensorType = sensorType;
  }
  
  try {
    const [data, total] = await Promise.all([
      SensorData
        .find(query)
        .select(select)
        .sort({ timestamp: -1 })
        .skip(skip)
        .limit(limit)
        .lean(), // Use lean() for better performance
      SensorData.countDocuments(query)
    ]);
    
    return {
      data,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasNext: skip + limit < total,
        hasPrev: page > 1
      }
    };
  } catch (error) {
    logger.error('Paginated sensor data query failed:', error);
    throw error;
  }
};

/**
 * Optimized query for health metrics with caching
 * @param {string} userId - User ID
 * @param {Object} options - Query options
 * @returns {Promise} Health metrics data
 */
const getHealthMetricsOptimized = async (userId, options = {}) => {
  const HealthMetrics = require('../models/HealthMetrics');
  
  const {
    startDate = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Default: last 7 days
    endDate = new Date(),
    metrics = ['heartRate', 'bloodOxygen', 'activity', 'sleep'],
    useCache = true,
    cacheTTL = 300 // 5 minutes
  } = options;
  
  const cacheKey = `health_metrics:${userId}:${startDate.getTime()}:${endDate.getTime()}:${metrics.join(',')}`;
  
  // Build projection for selected metrics
  const projection = { userId: 1, timestamp: 1 };
  metrics.forEach(metric => {
    projection[metric] = 1;
  });
  
  try {
    const data = await HealthMetrics
      .find({
        userId: new mongoose.Types.ObjectId(userId),
        timestamp: { $gte: startDate, $lte: endDate }
      })
      .select(projection)
      .sort({ timestamp: -1 })
      .lean();
    
    return data;
  } catch (error) {
    logger.error('Optimized health metrics query failed:', error);
    throw error;
  }
};

/**
 * Database performance monitoring
 * @returns {Promise} Performance statistics
 */
const getDatabaseStats = async () => {
  try {
    const db = mongoose.connection.db;
    const stats = await db.stats();
    
    const collections = await db.collections();
    const collectionStats = {};
    
    for (const collection of collections) {
      const collStats = await collection.stats();
      collectionStats[collection.collectionName] = {
        count: collStats.count,
        size: collStats.size,
        avgObjSize: collStats.avgObjSize,
        indexSizes: collStats.indexSizes,
        totalIndexSize: collStats.totalIndexSize
      };
    }
    
    return {
      database: {
        collections: stats.collections,
        objects: stats.objects,
        avgObjSize: stats.avgObjSize,
        dataSize: stats.dataSize,
        storageSize: stats.storageSize,
        indexes: stats.indexes,
        indexSize: stats.indexSize
      },
      collections: collectionStats,
      timestamp: new Date()
    };
  } catch (error) {
    logger.error('Database stats collection failed:', error);
    throw error;
  }
};

/**
 * Create database indexes for optimal performance
 */
const createOptimizedIndexes = async () => {
  try {
    const SensorData = require('../models/SensorData');
    const HealthMetrics = require('../models/HealthMetrics');
    const User = require('../models/User');
    const Device = require('../models/Device');
    
    logger.info('Creating optimized database indexes...');
    
    // SensorData indexes for time-series queries
    await SensorData.collection.createIndexes([
      // Compound indexes for common query patterns
      { key: { userId: 1, timestamp: -1, sensorType: 1 }, background: true },
      { key: { deviceId: 1, timestamp: -1 }, background: true },
      { key: { 'processing.isProcessed': 1, userId: 1, timestamp: -1 }, background: true },
      { key: { 'quality.signalStrength': 1, userId: 1, timestamp: -1 }, background: true },
      
      // Sparse indexes for optional fields
      { key: { 'batch.id': 1, 'batch.sequence': 1 }, sparse: true, background: true },
      { key: { 'location.latitude': 1, 'location.longitude': 1 }, sparse: true, background: true }
    ]);
    
    // HealthMetrics indexes for analytics
    await HealthMetrics.collection.createIndexes([
      // Multi-field compound indexes
      { key: { userId: 1, timestamp: -1, 'heartRate.bpm': 1 }, background: true },
      { key: { userId: 1, timestamp: -1, 'bloodOxygen.spo2': 1 }, background: true },
      { key: { userId: 1, timestamp: -1, 'activity.steps.count': 1 }, background: true },
      
      // Alert indexes
      { key: { 'alerts.type': 1, 'alerts.severity': 1, timestamp: -1 }, background: true },
      { key: { 'alerts.triggered': 1, 'alerts.resolvedAt': 1, userId: 1 }, background: true },
      
      // Health score indexes
      { key: { 'healthScores.overall.score': 1, timestamp: -1 }, background: true },
      { key: { 'healthScores.cardiovascular.riskLevel': 1, userId: 1 }, background: true }
    ]);
    
    // User indexes for profile queries
    await User.collection.createIndexes([
      { key: { 'healthBaseline.restingHeartRate.measuredAt': -1 }, sparse: true, background: true },
      { key: { 'healthGoals.type': 1, 'healthGoals.isActive': 1 }, background: true },
      { key: { 'healthThresholds.heartRate.enableAlerts': 1 }, sparse: true, background: true }
    ]);
    
    // Device indexes for device management
    await Device.collection.createIndexes([
      { key: { userId: 1, isActive: 1, type: 1 }, background: true },
      { key: { deviceId: 1, isActive: 1 }, unique: true, background: true },
      { key: { lastSeen: -1, isActive: 1 }, background: true }
    ]);
    
    logger.info('Optimized database indexes created successfully');
    
  } catch (error) {
    logger.error('Failed to create optimized indexes:', error);
    throw error;
  }
};

/**
 * Clean up old data based on retention policies
 * @param {Object} retentionPolicies - Retention policies for different data types
 */
const cleanupOldData = async (retentionPolicies = {}) => {
  const defaultPolicies = {
    sensorData: 365 * 2, // 2 years in days
    healthMetrics: 365 * 5, // 5 years in days
    aggregatedData: 365 * 10 // 10 years in days
  };
  
  const policies = { ...defaultPolicies, ...retentionPolicies };
  
  try {
    const SensorData = require('../models/SensorData');
    const HealthMetrics = require('../models/HealthMetrics');
    const AggregatedData = require('../models/AggregatedData');
    
    // Calculate cutoff dates
    const sensorDataCutoff = new Date(Date.now() - policies.sensorData * 24 * 60 * 60 * 1000);
    const healthMetricsCutoff = new Date(Date.now() - policies.healthMetrics * 24 * 60 * 60 * 1000);
    const aggregatedDataCutoff = new Date(Date.now() - policies.aggregatedData * 24 * 60 * 60 * 1000);
    
    // Clean up old sensor data
    const sensorResult = await SensorData.deleteMany({
      timestamp: { $lt: sensorDataCutoff }
    });
    
    // Clean up old health metrics
    const healthResult = await HealthMetrics.deleteMany({
      timestamp: { $lt: healthMetricsCutoff }
    });
    
    // Clean up old aggregated data
    const aggregatedResult = await AggregatedData.deleteMany({
      'period.endTime': { $lt: aggregatedDataCutoff }
    });
    
    logger.info(`Data cleanup completed: Sensor: ${sensorResult.deletedCount}, Health: ${healthResult.deletedCount}, Aggregated: ${aggregatedResult.deletedCount}`);
    
    return {
      sensorData: sensorResult.deletedCount,
      healthMetrics: healthResult.deletedCount,
      aggregatedData: aggregatedResult.deletedCount
    };
    
  } catch (error) {
    logger.error('Data cleanup failed:', error);
    throw error;
  }
};

module.exports = {
  connectDB,
  disconnectDB,
  bulkWriteSensorData,
  bulkWriteHealthMetrics,
  aggregateHealthData,
  getRecentSensorDataPaginated,
  getHealthMetricsOptimized,
  getDatabaseStats,
  createOptimizedIndexes,
  cleanupOldData
};