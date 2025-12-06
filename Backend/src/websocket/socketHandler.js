const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Device = require('../models/Device');
const HealthMetrics = require('../models/HealthMetrics');
const Alert = require('../models/Alert');
const SensorData = require('../models/SensorData');
const logger = require('../utils/logger');
const { verifyAccessToken } = require('../config/jwt');
const DataAggregationService = require('../services/aggregation.service');
const sensorService = require('../services/sensor.service');

let io;
const connectedUsers = new Map();
const connectedDevices = new Map();

// Initialize Socket.IO server
const initialize = (server) => {
  io = new Server(server, {
    cors: {
      origin: process.env.FRONTEND_URL || "http://localhost:3001",
      methods: ["GET", "POST"]
    },
    transports: ['websocket', 'polling']
  });

  // Authentication middleware
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
      
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      // Verify JWT token
      const decoded = verifyAccessToken(token);
      
      // Get user from database
      const user = await User.findById(decoded.id).select('-password');
      if (!user) {
        return next(new Error('User not found'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      next(new Error('Invalid authentication token'));
    }
  });

  // Device authentication namespace
  const deviceNamespace = io.of('/devices');
  deviceNamespace.use(async (socket, next) => {
    try {
      const deviceId = socket.handshake.auth.deviceId;
      const apiKey = socket.handshake.auth.apiKey;
      
      if (!deviceId || !apiKey) {
        return next(new Error('Device ID and API key required'));
      }

      // Verify device credentials
      const device = await Device.findOne({ deviceId, apiKey, isActive: true });
      if (!device) {
        return next(new Error('Invalid device credentials'));
      }

      socket.deviceId = device._id.toString();
      socket.device = device;
      next();
    } catch (error) {
      next(new Error('Device authentication failed'));
    }
  });

  // User connections
  io.on('connection', (socket) => {
    logger.info(`User connected: ${socket.userId}`);
    
    // Store user connection
    connectedUsers.set(socket.userId, {
      socket,
      user: socket.user,
      connectedAt: new Date()
    });

    // Join user room
    socket.join(`user_${socket.userId}`);

    // Handle user events
    socket.on('subscribe_health_updates', () => {
      socket.join(`health_${socket.userId}`);
      logger.info(`User ${socket.userId} subscribed to health updates`);
      
      // Send current health status immediately
      sendCurrentHealthStatus(socket);
    });

    socket.on('subscribe_alerts', () => {
      socket.join(`alerts_${socket.userId}`);
      logger.info(`User ${socket.userId} subscribed to alerts`);
      
      // Send recent unresolved alerts
      sendRecentAlerts(socket);
    });

    socket.on('subscribe_device_status', () => {
      socket.join(`devices_${socket.userId}`);
      logger.info(`User ${socket.userId} subscribed to device status updates`);
      
      // Send current device statuses
      sendCurrentDeviceStatuses(socket);
    });

    socket.on('subscribe_live_metrics', (config) => {
      const { metrics = ['heartRate', 'bloodOxygen', 'activity'], interval = 5000 } = config;
      socket.join(`live_metrics_${socket.userId}`);
      socket.metricsConfig = { metrics, interval };
      logger.info(`User ${socket.userId} subscribed to live metrics:`, metrics);
    });

    socket.on('subscribe_aggregated_data', (config) => {
      const { period = 'hourly', types = ['heartRate', 'activity'] } = config;
      socket.join(`aggregated_${socket.userId}`);
      socket.aggregationConfig = { period, types };
      logger.info(`User ${socket.userId} subscribed to aggregated data`);
    });

    socket.on('get_health_summary', async (timeframe = '24h') => {
      try {
        const summary = await getHealthSummary(socket.userId, timeframe);
        socket.emit('health_summary', summary);
      } catch (error) {
        socket.emit('error', { type: 'health_summary', message: error.message });
      }
    });

    socket.on('get_device_diagnostics', async (deviceId) => {
      try {
        const diagnostics = await getDeviceDiagnostics(deviceId, socket.userId);
        socket.emit('device_diagnostics', diagnostics);
      } catch (error) {
        socket.emit('error', { type: 'device_diagnostics', message: error.message });
      }
    });

    socket.on('trigger_health_analysis', async (analysisType = 'comprehensive') => {
      try {
        const analysis = await triggerHealthAnalysis(socket.userId, analysisType);
        socket.emit('health_analysis_result', analysis);
      } catch (error) {
        socket.emit('error', { type: 'health_analysis', message: error.message });
      }
    });

    socket.on('mark_alert_seen', async (alertId) => {
      try {
        await markAlertAsSeen(alertId, socket.userId);
        socket.emit('alert_updated', { alertId, status: 'seen' });
      } catch (error) {
        socket.emit('error', { type: 'alert_update', message: error.message });
      }
    });

    socket.on('request_data_export', async (config) => {
      try {
        const exportId = await initiateDataExport(socket.userId, config);
        socket.emit('export_initiated', { exportId, status: 'processing' });
      } catch (error) {
        socket.emit('error', { type: 'data_export', message: error.message });
      }
    });

    socket.on('disconnect', () => {
      logger.info(`User disconnected: ${socket.userId}`);
      connectedUsers.delete(socket.userId);
    });
  });

  // Device connections
  deviceNamespace.on('connection', (socket) => {
    logger.info(`Device connected: ${socket.device.deviceId}`);
    
    // Store device connection
    connectedDevices.set(socket.deviceId, {
      socket,
      device: socket.device,
      connectedAt: new Date()
    });

    // Update device online status
    Device.findByIdAndUpdate(socket.deviceId, {
      isOnline: true,
      lastSeen: new Date()
    }).exec();

    // Handle device events
    socket.on('sensor_data', async (data) => {
      try {
        // Broadcast real-time data to subscribed users
        const userId = socket.device.userId.toString();
        
        // Emit to user's health updates room
        io.to(`health_${userId}`).emit('real_time_data', {
          deviceId: socket.device._id,
          deviceName: socket.device.name,
          sensorType: data.sensorType,
          timestamp: data.timestamp || new Date(),
          data: data
        });

        logger.debug(`Real-time sensor data broadcasted for user ${userId}`);
      } catch (error) {
        logger.error('Error handling sensor data:', error);
      }
    });

    socket.on('heartbeat', async (data) => {
      try {
        // Update device last seen
        await Device.findByIdAndUpdate(socket.deviceId, {
          lastSeen: new Date(),
          'stats.averageBatteryLevel': data.batteryLevel
        });

        // Notify user about device status
        const userId = socket.device.userId.toString();
        io.to(`user_${userId}`).emit('device_status', {
          deviceId: socket.device._id,
          status: 'online',
          batteryLevel: data.batteryLevel,
          signalStrength: data.signalStrength
        });
      } catch (error) {
        logger.error('Error handling device heartbeat:', error);
      }
    });

    socket.on('alert', async (alertData) => {
      try {
        const userId = socket.device.userId.toString();
        
        // Emit alert to user
        io.to(`alerts_${userId}`).emit('new_alert', {
          deviceId: socket.device._id,
          deviceName: socket.device.name,
          alert: alertData,
          timestamp: new Date()
        });

        logger.info(`Alert broadcasted for user ${userId}:`, alertData);
      } catch (error) {
        logger.error('Error handling device alert:', error);
      }
    });

    socket.on('disconnect', async () => {
      logger.info(`Device disconnected: ${socket.device.deviceId}`);
      
      // Update device offline status
      await Device.findByIdAndUpdate(socket.deviceId, {
        isOnline: false
      });
      
      // Notify user about device offline
      const userId = socket.device.userId.toString();
      io.to(`user_${userId}`).emit('device_status', {
        deviceId: socket.device._id,
        status: 'offline',
        lastSeen: new Date()
      });
      
      connectedDevices.delete(socket.deviceId);
    });
  });

  logger.info('Socket.IO server initialized');
};

// Emit health update to user
const emitHealthUpdate = (userId, healthData) => {
  if (io) {
    io.to(`health_${userId}`).emit('health_update', healthData);
  }
};

// Emit alert to user
const emitAlert = (userId, alertData) => {
  if (io) {
    io.to(`alerts_${userId}`).emit('alert', alertData);
  }
};

// Emit system notification
const emitSystemNotification = (userId, notification) => {
  if (io) {
    io.to(`user_${userId}`).emit('notification', notification);
  }
};

// Broadcast to all connected users
const broadcast = (event, data) => {
  if (io) {
    io.emit(event, data);
  }
};

// Get connection statistics
const getConnectionStats = () => {
  return {
    connectedUsers: connectedUsers.size,
    connectedDevices: connectedDevices.size,
    totalConnections: io ? io.engine.clientsCount : 0
  };
};

// Check if user is connected
const isUserConnected = (userId) => {
  return connectedUsers.has(userId);
};

// Check if device is connected
const isDeviceConnected = (deviceId) => {
  return connectedDevices.has(deviceId);
};

// Helper function to send current health status
const sendCurrentHealthStatus = async (socket) => {
  try {
    const userId = socket.userId;
    
    // Get latest health metrics
    const latestMetrics = await HealthMetrics.findOne({ userId })
      .sort({ timestamp: -1 })
      .populate('deviceId', 'name deviceId');
    
    if (latestMetrics) {
      socket.emit('current_health_status', {
        timestamp: latestMetrics.timestamp,
        heartRate: latestMetrics.heartRate,
        bloodOxygen: latestMetrics.bloodOxygen,
        activity: latestMetrics.activity,
        temperature: latestMetrics.temperature,
        device: latestMetrics.deviceId,
        dataAge: Date.now() - latestMetrics.timestamp.getTime()
      });
    } else {
      socket.emit('current_health_status', {
        message: 'No health data available',
        timestamp: new Date()
      });
    }
  } catch (error) {
    logger.error('Error sending current health status:', error);
    socket.emit('error', { type: 'health_status', message: error.message });
  }
};

// Helper function to send recent alerts
const sendRecentAlerts = async (socket) => {
  try {
    const userId = socket.userId;
    
    // Get recent unresolved alerts (last 24 hours)
    const recentAlerts = await Alert.find({
      userId,
      resolvedAt: null,
      triggeredAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
    })
    .sort({ triggeredAt: -1 })
    .limit(50)
    .populate('deviceId', 'name deviceId');
    
    socket.emit('recent_alerts', {
      alerts: recentAlerts,
      count: recentAlerts.length,
      timestamp: new Date()
    });
  } catch (error) {
    logger.error('Error sending recent alerts:', error);
    socket.emit('error', { type: 'alerts', message: error.message });
  }
};

// Helper function to send current device statuses
const sendCurrentDeviceStatuses = async (socket) => {
  try {
    const userId = socket.userId;
    
    // Get user's devices
    const devices = await Device.find({ userId, isActive: true });
    
    const deviceStatuses = await Promise.all(
      devices.map(async (device) => {
        // Get latest sensor data
        const latestData = await SensorData.findOne({ deviceId: device._id })
          .sort({ timestamp: -1 });
        
        return {
          deviceId: device._id,
          name: device.name,
          deviceId: device.deviceId,
          type: device.type,
          isOnline: device.isOnline,
          lastSeen: device.lastSeen,
          batteryLevel: device.stats?.averageBatteryLevel,
          lastDataReceived: latestData?.timestamp,
          isConnected: connectedDevices.has(device._id.toString()),
          dataAge: latestData ? Date.now() - latestData.timestamp.getTime() : null
        };
      })
    );
    
    socket.emit('device_statuses', {
      devices: deviceStatuses,
      timestamp: new Date()
    });
  } catch (error) {
    logger.error('Error sending device statuses:', error);
    socket.emit('error', { type: 'device_status', message: error.message });
  }
};

// Helper function to get health summary
const getHealthSummary = async (userId, timeframe) => {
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
  
  // Get aggregated data if available
  const aggregation = await DataAggregationService.aggregateHealthData(
    userId, 
    timeframe, 
    startTime, 
    endTime
  );
  
  if (aggregation) {
    return {
      timeframe,
      period: { startTime, endTime },
      summary: {
        heartRate: aggregation.heartRate,
        activity: aggregation.activity,
        sleep: aggregation.sleep,
        alerts: aggregation.alerts,
        insights: aggregation.insights?.slice(0, 3) // Top 3 insights
      },
      generatedAt: new Date()
    };
  } else {
    // Fallback to basic summary
    const metrics = await HealthMetrics.find({
      userId,
      timestamp: { $gte: startTime, $lte: endTime }
    }).limit(100);
    
    if (metrics.length === 0) {
      return {
        timeframe,
        message: 'No health data available for this period'
      };
    }
    
    // Calculate basic stats
    const avgHeartRate = metrics
      .filter(m => m.heartRate?.bpm)
      .reduce((sum, m, _, arr) => sum + m.heartRate.bpm / arr.length, 0);
    
    const totalSteps = metrics
      .filter(m => m.activity?.steps?.count)
      .reduce((sum, m) => sum + m.activity.steps.count, 0);
    
    return {
      timeframe,
      period: { startTime, endTime },
      summary: {
        dataPoints: metrics.length,
        averageHeartRate: Math.round(avgHeartRate),
        totalSteps,
        dataRange: { start: startTime, end: endTime }
      },
      generatedAt: new Date()
    };
  }
};

// Helper function to get device diagnostics
const getDeviceDiagnostics = async (deviceId, userId) => {
  // Verify device ownership
  const device = await Device.findOne({ _id: deviceId, userId });
  if (!device) {
    throw new Error('Device not found or access denied');
  }
  
  // Get device statistics
  const diagnostics = await sensorService.getDeviceStatistics(deviceId);
  
  // Get recent data quality
  const qualityReport = await sensorService.generateDataQualityReport(deviceId, '24h');
  
  return {
    device: {
      id: device._id,
      name: device.name,
      type: device.type,
      isOnline: device.isOnline
    },
    diagnostics,
    qualityReport,
    generatedAt: new Date()
  };
};

// Helper function to trigger health analysis
const triggerHealthAnalysis = async (userId, analysisType) => {
  const endTime = new Date();
  const startTime = new Date(endTime.getTime() - 24 * 60 * 60 * 1000); // 24h analysis
  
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
    case 'activity':
      // Focus on activity analysis
      const activityMetrics = await HealthMetrics.find({
        userId,
        timestamp: { $gte: startTime, $lte: endTime },
        activity: { $exists: true }
      });
      
      analysis = {
        type: 'activity',
        data: await DataAggregationService.aggregateActivity(activityMetrics),
        insights: ['Activity analysis completed']
      };
      break;
    case 'cardiovascular':
      // Focus on heart rate and blood oxygen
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
        data: {
          heartRate: await DataAggregationService.aggregateHeartRate(cardioMetrics),
          bloodOxygen: await DataAggregationService.aggregateBloodOxygen(cardioMetrics)
        },
        insights: ['Cardiovascular analysis completed']
      };
      break;
    default:
      throw new Error('Invalid analysis type');
  }
  
  return {
    analysisType,
    result: analysis,
    generatedAt: new Date()
  };
};

// Helper function to mark alert as seen
const markAlertAsSeen = async (alertId, userId) => {
  const alert = await Alert.findOne({ _id: alertId, userId });
  if (!alert) {
    throw new Error('Alert not found');
  }
  
  await Alert.findByIdAndUpdate(alertId, {
    $set: {
      seenAt: new Date(),
      status: 'seen'
    }
  });
  
  return true;
};

// Helper function to initiate data export
const initiateDataExport = async (userId, config) => {
  const { format = 'csv', timeframe = '7d', sensorTypes } = config;
  
  const endTime = new Date();
  let startTime;
  
  switch (timeframe) {
    case '24h':
      startTime = new Date(endTime.getTime() - 24 * 60 * 60 * 1000);
      break;
    case '7d':
      startTime = new Date(endTime.getTime() - 7 * 24 * 60 * 60 * 1000);
      break;
    case '30d':
      startTime = new Date(endTime.getTime() - 30 * 24 * 60 * 60 * 1000);
      break;
    default:
      startTime = new Date(endTime.getTime() - 24 * 60 * 60 * 1000);
  }
  
  // Generate unique export ID
  const exportId = `export_${userId}_${Date.now()}`;
  
  // Process export asynchronously
  setImmediate(async () => {
    try {
      let exportData;
      
      if (format === 'csv') {
        exportData = await sensorService.exportDataAsCSV(userId, startTime, endTime, sensorTypes);
      } else {
        // JSON format
        const query = { userId, timestamp: { $gte: startTime, $lte: endTime } };
        if (sensorTypes) query.sensorType = { $in: sensorTypes };
        
        exportData = await SensorData.find(query).sort({ timestamp: 1 });
      }
      
      // Notify user that export is ready
      const userConnection = connectedUsers.get(userId);
      if (userConnection) {
        userConnection.socket.emit('export_ready', {
          exportId,
          format,
          size: typeof exportData === 'string' ? exportData.length : exportData.length,
          downloadUrl: `/api/exports/${exportId}`, // Would need to implement this endpoint
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24h expiry
        });
      }
      
    } catch (error) {
      logger.error('Error processing data export:', error);
      const userConnection = connectedUsers.get(userId);
      if (userConnection) {
        userConnection.socket.emit('export_failed', {
          exportId,
          error: error.message
        });
      }
    }
  });
  
  return exportId;
};

// Enhanced real-time health metrics broadcasting
const startLiveMetricsBroadcasting = () => {
  setInterval(async () => {
    // Broadcast live metrics to subscribed users
    for (const [userId, connection] of connectedUsers.entries()) {
      const socket = connection.socket;
      
      if (socket.metricsConfig && socket.rooms.has(`live_metrics_${userId}`)) {
        try {
          const { metrics } = socket.metricsConfig;
          
          // Get latest health metrics for requested types
          const latestMetrics = await HealthMetrics.findOne({ userId })
            .sort({ timestamp: -1 });
          
          if (latestMetrics) {
            const liveData = {};
            
            if (metrics.includes('heartRate') && latestMetrics.heartRate) {
              liveData.heartRate = {
                bpm: latestMetrics.heartRate.bpm,
                quality: latestMetrics.heartRate.quality,
                timestamp: latestMetrics.timestamp
              };
            }
            
            if (metrics.includes('bloodOxygen') && latestMetrics.bloodOxygen) {
              liveData.bloodOxygen = {
                spo2: latestMetrics.bloodOxygen.spo2,
                perfusionIndex: latestMetrics.bloodOxygen.perfusionIndex,
                timestamp: latestMetrics.timestamp
              };
            }
            
            if (metrics.includes('activity') && latestMetrics.activity) {
              liveData.activity = {
                type: latestMetrics.activity.type,
                intensity: latestMetrics.activity.intensity,
                steps: latestMetrics.activity.steps,
                timestamp: latestMetrics.timestamp
              };
            }
            
            if (Object.keys(liveData).length > 0) {
              socket.emit('live_metrics_update', {
                data: liveData,
                timestamp: new Date()
              });
            }
          }
        } catch (error) {
          logger.error(`Error broadcasting live metrics for user ${userId}:`, error);
        }
      }
    }
  }, 5000); // Broadcast every 5 seconds
};

// Emit real-time aggregated data updates
const emitAggregatedDataUpdate = (userId, aggregationType, data) => {
  if (io) {
    io.to(`aggregated_${userId}`).emit('aggregated_data_update', {
      type: aggregationType,
      data,
      timestamp: new Date()
    });
  }
};

// Emit device connectivity update
const emitDeviceConnectivityUpdate = (userId, deviceUpdate) => {
  if (io) {
    io.to(`devices_${userId}`).emit('device_connectivity_update', deviceUpdate);
  }
};

// Emit live health score update
const emitHealthScoreUpdate = (userId, healthScores) => {
  if (io) {
    io.to(`health_${userId}`).emit('health_score_update', {
      scores: healthScores,
      timestamp: new Date()
    });
  }
};

module.exports = {
  initialize,
  emitHealthUpdate,
  emitAlert,
  emitSystemNotification,
  broadcast,
  getConnectionStats,
  isUserConnected,
  isDeviceConnected,
  emitAggregatedDataUpdate,
  emitDeviceConnectivityUpdate,
  emitHealthScoreUpdate,
  startLiveMetricsBroadcasting
};