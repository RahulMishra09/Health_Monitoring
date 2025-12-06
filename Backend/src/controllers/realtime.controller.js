const { APIError, asyncHandler } = require('../middleware/error.middleware');
const HealthMetrics = require('../models/HealthMetrics');
const Alert = require('../models/Alert');
const Device = require('../models/Device');
const SensorData = require('../models/SensorData');
const DataAggregationService = require('../services/aggregation.service');
const socketHandler = require('../websocket/socketHandler');
const logger = require('../utils/logger');

// Get real-time dashboard data
const getDashboardData = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = '24h' } = req.query;
  
  // Get latest health metrics
  const latestMetrics = await HealthMetrics.findOne({ userId })
    .sort({ timestamp: -1 })
    .populate('deviceId', 'name deviceId type');
  
  // Get recent alerts (unresolved)
  const recentAlerts = await Alert.find({
    userId,
    resolvedAt: null,
    triggeredAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
  })
  .sort({ triggeredAt: -1 })
  .limit(10)
  .populate('deviceId', 'name deviceId');
  
  // Get device statuses
  const devices = await Device.find({ userId, isActive: true });
  const deviceStatuses = await Promise.all(
    devices.map(async (device) => {
      const latestData = await SensorData.findOne({ deviceId: device._id })
        .sort({ timestamp: -1 });
      
      return {
        deviceId: device._id,
        name: device.name,
        type: device.type,
        isOnline: device.isOnline,
        lastSeen: device.lastSeen,
        batteryLevel: device.stats?.averageBatteryLevel,
        lastDataReceived: latestData?.timestamp,
        isConnected: socketHandler.isDeviceConnected(device._id.toString())
      };
    })
  );
  
  // Get aggregated data for timeframe
  let aggregationSummary = null;
  try {
    const endTime = new Date();
    let startTime;
    
    switch (timeframe) {
      case '1h':
        startTime = new Date(endTime.getTime() - 60 * 60 * 1000);
        break;
      case '24h':
      default:
        startTime = new Date(endTime.getTime() - 24 * 60 * 60 * 1000);
        break;
      case '7d':
        startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
    }
    
    const aggregation = await DataAggregationService.aggregateHealthData(
      userId, 
      timeframe, 
      startTime, 
      endTime
    );
    
    if (aggregation) {
      aggregationSummary = {
        heartRate: aggregation.heartRate ? {
          average: aggregation.heartRate.average,
          min: aggregation.heartRate.min,
          max: aggregation.heartRate.max
        } : null,
        activity: aggregation.activity ? {
          totalSteps: aggregation.activity.totalSteps,
          totalCalories: aggregation.activity.totalCalories,
          activeMinutes: aggregation.activity.activeMinutes.total
        } : null,
        insights: aggregation.insights?.slice(0, 5) || []
      };
    }
  } catch (error) {
    logger.warn('Error getting aggregation summary for dashboard:', error.message);
  }
  
  res.json({
    success: true,
    data: {
      currentHealth: latestMetrics ? {
        timestamp: latestMetrics.timestamp,
        heartRate: latestMetrics.heartRate,
        bloodOxygen: latestMetrics.bloodOxygen,
        activity: latestMetrics.activity,
        temperature: latestMetrics.temperature,
        device: latestMetrics.deviceId,
        dataAge: Date.now() - latestMetrics.timestamp.getTime()
      } : null,
      alerts: {
        recent: recentAlerts,
        count: recentAlerts.length,
        hasUnread: recentAlerts.some(alert => !alert.seenAt)
      },
      devices: deviceStatuses,
      aggregation: aggregationSummary,
      connectionStats: socketHandler.getConnectionStats(),
      generatedAt: new Date()
    }
  });
});

// Get live metrics stream status
const getStreamStatus = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  const isConnected = socketHandler.isUserConnected(userId);
  const connectionStats = socketHandler.getConnectionStats();
  
  res.json({
    success: true,
    data: {
      isConnected,
      userId,
      connectionStats,
      websocketUrl: `${req.protocol === 'https' ? 'wss' : 'ws'}://${req.get('host')}`,
      availableStreams: [
        'health_updates',
        'alerts',
        'device_status',
        'live_metrics',
        'aggregated_data'
      ]
    }
  });
});

// Trigger real-time health analysis
const triggerHealthAnalysis = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { analysisType = 'comprehensive', broadcast = true } = req.body;
  
  try {
    const endTime = new Date();
    const startTime = new Date(endTime.getTime() - 24 * 60 * 60 * 1000);
    
    let analysis;
    
    switch (analysisType) {
      case 'comprehensive':
        analysis = await DataAggregationService.aggregateHealthData(
          userId, 
          'daily', 
          startTime, 
          endTime
        );
        break;
      case 'cardiovascular':
        const cardioMetrics = await HealthMetrics.find({
          userId,
          timestamp: { $gte: startTime, $lte: endTime },
          $or: [
            { 'heartRate.bpm': { $exists: true } },
            { 'bloodOxygen.spo2': { $exists: true } }
          ]
        });
        
        analysis = {
          type: 'cardiovascular',
          heartRate: await DataAggregationService.aggregateHeartRate(cardioMetrics),
          bloodOxygen: await DataAggregationService.aggregateBloodOxygen(cardioMetrics)
        };
        break;
      case 'activity':
        const activityMetrics = await HealthMetrics.find({
          userId,
          timestamp: { $gte: startTime, $lte: endTime },
          activity: { $exists: true }
        });
        
        analysis = {
          type: 'activity',
          data: await DataAggregationService.aggregateActivity(activityMetrics)
        };
        break;
      default:
        throw new APIError('Invalid analysis type', 400);
    }
    
    const result = {
      analysisType,
      result: analysis,
      generatedAt: new Date()
    };
    
    // Broadcast to connected clients if requested
    if (broadcast && socketHandler.isUserConnected(userId)) {
      socketHandler.emitHealthUpdate(userId, {
        type: 'analysis_complete',
        data: result
      });
    }
    
    res.json({
      success: true,
      message: 'Health analysis completed',
      data: result
    });
    
  } catch (error) {
    logger.error('Error in health analysis:', error);
    throw new APIError('Health analysis failed', 500);
  }
});

// Get real-time connection info
const getConnectionInfo = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  // Get user devices and their connection status
  const devices = await Device.find({ userId, isActive: true });
  const deviceConnections = devices.map(device => ({
    deviceId: device._id,
    name: device.name,
    isConnected: socketHandler.isDeviceConnected(device._id.toString()),
    isOnline: device.isOnline,
    lastSeen: device.lastSeen
  }));
  
  res.json({
    success: true,
    data: {
      user: {
        id: userId,
        isConnected: socketHandler.isUserConnected(userId)
      },
      devices: deviceConnections,
      totalStats: socketHandler.getConnectionStats(),
      serverTime: new Date()
    }
  });
});

// Force refresh dashboard data
const refreshDashboard = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  // Broadcast refresh signal to connected clients
  if (socketHandler.isUserConnected(userId)) {
    socketHandler.emitSystemNotification(userId, {
      type: 'dashboard_refresh',
      message: 'Dashboard data refresh requested',
      timestamp: new Date()
    });
  }
  
  res.json({
    success: true,
    message: 'Dashboard refresh signal sent',
    timestamp: new Date()
  });
});

// Get health metrics streaming configuration
const getStreamingConfig = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  
  // Get user's devices to determine available metrics
  const devices = await Device.find({ userId, isActive: true });
  
  const availableMetrics = [];
  const deviceCapabilities = {};
  
  devices.forEach(device => {
    deviceCapabilities[device._id] = {
      name: device.name,
      type: device.type,
      sensors: device.sensors.map(sensor => ({
        type: sensor.type,
        isEnabled: sensor.isEnabled,
        metrics: sensor.type === 'MAX30102' 
          ? ['heartRate', 'bloodOxygen', 'temperature']
          : sensor.type === 'MPU6050'
          ? ['activity', 'posture', 'fallDetection']
          : []
      }))
    };
    
    // Add to available metrics
    device.sensors.forEach(sensor => {
      if (sensor.isEnabled) {
        if (sensor.type === 'MAX30102') {
          ['heartRate', 'bloodOxygen', 'temperature'].forEach(metric => {
            if (!availableMetrics.includes(metric)) availableMetrics.push(metric);
          });
        } else if (sensor.type === 'MPU6050') {
          ['activity', 'posture', 'fallDetection'].forEach(metric => {
            if (!availableMetrics.includes(metric)) availableMetrics.push(metric);
          });
        }
      }
    });
  });
  
  res.json({
    success: true,
    data: {
      availableMetrics,
      deviceCapabilities,
      streamingOptions: {
        intervals: [1000, 2000, 5000, 10000, 30000], // Available intervals in ms
        maxSubscriptions: 10,
        dataRetention: '24h'
      },
      recommendedConfig: {
        metrics: availableMetrics.slice(0, 3), // Top 3 available
        interval: 5000,
        format: 'realtime'
      }
    }
  });
});

// Send test notification
const sendTestNotification = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { type = 'info', message = 'Test notification' } = req.body;
  
  if (socketHandler.isUserConnected(userId)) {
    socketHandler.emitSystemNotification(userId, {
      type,
      message,
      timestamp: new Date(),
      isTest: true
    });
    
    res.json({
      success: true,
      message: 'Test notification sent successfully'
    });
  } else {
    res.status(400).json({
      success: false,
      message: 'User is not connected to receive notifications'
    });
  }
});

module.exports = {
  getDashboardData,
  getStreamStatus,
  triggerHealthAnalysis,
  getConnectionInfo,
  refreshDashboard,
  getStreamingConfig,
  sendTestNotification
};