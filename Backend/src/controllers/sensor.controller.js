const SensorData = require('../models/SensorData');
const Device = require('../models/Device');
const { APIError, asyncHandler } = require('../middleware/error.middleware');
const sensorService = require('../services/sensor.service');
const logger = require('../utils/logger');
const moment = require('moment');

// Ingest single sensor data point
const ingestSingleData = asyncHandler(async (req, res) => {
  const device = req.device;
  const sensorDataInput = req.body;
  
  // Add device and user information
  sensorDataInput.deviceId = device._id;
  sensorDataInput.userId = device.userId;
  
  // Validate timestamp (use current time if not provided)
  if (!sensorDataInput.timestamp) {
    sensorDataInput.timestamp = new Date();
  } else {
    sensorDataInput.timestamp = new Date(sensorDataInput.timestamp);
  }
  
  // Process and store the sensor data
  const processedData = await sensorService.processSingleDataPoint(sensorDataInput);
  
  // Update device last seen
  await device.updateLastSeen();
  
  // Update device statistics
  await Device.findByIdAndUpdate(device._id, {
    $inc: { 'stats.totalDataPoints': 1 },
    $set: { 'stats.lastDataReceived': new Date() }
  });
  
  logger.info(`Sensor data ingested for device ${device.deviceId}`, {
    deviceId: device.deviceId,
    sensorType: sensorDataInput.sensorType,
    userId: device.userId
  });
  
  res.status(201).json({
    success: true,
    message: 'Sensor data ingested successfully',
    data: {
      id: processedData._id,
      timestamp: processedData.timestamp,
      processed: processedData.processing.isProcessed,
      anomalies: processedData.processing.hasAnomalies
    }
  });
});

// Ingest batch sensor data
const ingestBatchData = asyncHandler(async (req, res) => {
  const device = req.device;
  const { batch, data } = req.body;
  
  if (!Array.isArray(data) || data.length === 0) {
    throw new APIError('Batch data array is required', 400);
  }
  
  if (data.length > 1000) {
    throw new APIError('Batch size cannot exceed 1000 data points', 400);
  }
  
  // Process each data point
  const processedBatch = [];
  const errors = [];
  
  for (let i = 0; i < data.length; i++) {
    try {
      const sensorDataInput = data[i];
      
      // Add device and user information
      sensorDataInput.deviceId = device._id;
      sensorDataInput.userId = device.userId;
      sensorDataInput.batch = {
        id: batch?.id || `batch_${Date.now()}`,
        sequence: i + 1,
        totalCount: data.length
      };
      
      // Validate timestamp
      if (!sensorDataInput.timestamp) {
        sensorDataInput.timestamp = new Date();
      } else {
        sensorDataInput.timestamp = new Date(sensorDataInput.timestamp);
      }
      
      const processed = await sensorService.processSingleDataPoint(sensorDataInput);
      processedBatch.push({
        sequence: i + 1,
        id: processed._id,
        timestamp: processed.timestamp,
        processed: processed.processing.isProcessed
      });
    } catch (error) {
      errors.push({
        sequence: i + 1,
        error: error.message
      });
    }
  }
  
  // Update device statistics
  await device.updateLastSeen();
  await Device.findByIdAndUpdate(device._id, {
    $inc: { 'stats.totalDataPoints': processedBatch.length },
    $set: { 'stats.lastDataReceived': new Date() }
  });
  
  logger.info(`Batch sensor data ingested for device ${device.deviceId}`, {
    deviceId: device.deviceId,
    batchSize: data.length,
    processed: processedBatch.length,
    errors: errors.length,
    userId: device.userId
  });
  
  res.status(201).json({
    success: true,
    message: 'Batch sensor data processed',
    data: {
      batchId: batch?.id,
      totalCount: data.length,
      processedCount: processedBatch.length,
      errorCount: errors.length,
      processed: processedBatch,
      errors: errors.length > 0 ? errors : undefined
    }
  });
});

// Start real-time data streaming
const startStream = asyncHandler(async (req, res) => {
  const device = req.device;
  const { sensorTypes, interval } = req.body;
  
  // Register device for streaming
  await sensorService.registerStreamingDevice(device._id, sensorTypes, interval);
  
  logger.info(`Streaming started for device ${device.deviceId}`, {
    deviceId: device.deviceId,
    sensorTypes,
    interval
  });
  
  res.json({
    success: true,
    message: 'Streaming session started',
    data: {
      sessionId: `stream_${device._id}_${Date.now()}`,
      sensorTypes,
      interval,
      websocketUrl: `${process.env.WEBSOCKET_URL || 'ws://localhost:3000'}/sensors/stream`
    }
  });
});

// Stop real-time data streaming
const stopStream = asyncHandler(async (req, res) => {
  const device = req.device;
  
  await sensorService.unregisterStreamingDevice(device._id);
  
  logger.info(`Streaming stopped for device ${device.deviceId}`);
  
  res.json({
    success: true,
    message: 'Streaming session stopped'
  });
});

// Get device status
const getDeviceStatus = asyncHandler(async (req, res) => {
  const device = req.device;
  
  const status = await sensorService.getDeviceStatus(device._id);
  
  res.json({
    success: true,
    data: {
      device: {
        id: device._id,
        deviceId: device.deviceId,
        name: device.name,
        type: device.type,
        isOnline: device.isOnline,
        lastSeen: device.lastSeen
      },
      status
    }
  });
});

// Update device heartbeat
const updateHeartbeat = asyncHandler(async (req, res) => {
  const device = req.device;
  const { batteryLevel, signalStrength, location } = req.body;
  
  await device.updateLastSeen();
  
  // Update device statistics
  const updates = {
    'stats.lastDataReceived': new Date()
  };
  
  if (batteryLevel !== undefined) {
    updates['stats.averageBatteryLevel'] = batteryLevel;
  }
  
  await Device.findByIdAndUpdate(device._id, { $set: updates });
  
  // Store heartbeat data if additional info provided
  if (batteryLevel !== undefined || signalStrength !== undefined || location) {
    const heartbeatData = {
      deviceId: device._id,
      userId: device.userId,
      sensorType: 'heartbeat',
      timestamp: new Date(),
      quality: {
        batteryLevel,
        signalStrength
      }
    };
    
    if (location) {
      heartbeatData.location = location;
    }
    
    await SensorData.create(heartbeatData);
  }
  
  res.json({
    success: true,
    message: 'Heartbeat updated successfully',
    data: {
      timestamp: new Date(),
      batteryLevel,
      signalStrength
    }
  });
});

// Update device configuration
const updateDeviceConfig = asyncHandler(async (req, res) => {
  const device = req.device;
  const { sensors, dataCollection, location } = req.body;
  
  const updates = {};
  
  if (sensors) {
    updates.sensors = sensors;
  }
  
  if (dataCollection) {
    updates.dataCollection = dataCollection;
  }
  
  if (location) {
    updates.location = location;
  }
  
  const updatedDevice = await Device.findByIdAndUpdate(
    device._id,
    { $set: updates },
    { new: true, runValidators: true }
  );
  
  logger.info(`Device configuration updated for ${device.deviceId}`, {
    deviceId: device.deviceId,
    updates: Object.keys(updates)
  });
  
  res.json({
    success: true,
    message: 'Device configuration updated successfully',
    data: {
      device: updatedDevice
    }
  });
});

// Calibrate sensor
const calibrateSensor = asyncHandler(async (req, res) => {
  const device = req.device;
  const { sensorType } = req.params;
  const { calibrationData } = req.body;
  
  const result = await sensorService.calibrateSensor(
    device._id,
    sensorType,
    calibrationData
  );
  
  logger.info(`Sensor calibrated for device ${device.deviceId}`, {
    deviceId: device.deviceId,
    sensorType,
    calibrationData
  });
  
  res.json({
    success: true,
    message: `${sensorType} sensor calibrated successfully`,
    data: result
  });
});

// Get calibration data
const getCalibrationData = asyncHandler(async (req, res) => {
  const device = req.device;
  const { sensorType } = req.params;
  
  const calibrationData = await sensorService.getCalibrationData(
    device._id,
    sensorType
  );
  
  res.json({
    success: true,
    data: calibrationData
  });
});

// Get data quality report
const getDataQualityReport = asyncHandler(async (req, res) => {
  const device = req.device;
  const { timeframe = '24h' } = req.query;
  
  const report = await sensorService.generateDataQualityReport(
    device._id,
    timeframe
  );
  
  res.json({
    success: true,
    data: report
  });
});

// Submit quality feedback
const submitQualityFeedback = asyncHandler(async (req, res) => {
  const device = req.device;
  const { dataId, feedback } = req.body;
  
  await sensorService.submitQualityFeedback(device._id, dataId, feedback);
  
  res.json({
    success: true,
    message: 'Quality feedback submitted successfully'
  });
});

// Get historical data
const getHistoricalData = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const {
    startTime,
    endTime,
    sensorType,
    deviceId,
    limit = 1000,
    offset = 0
  } = req.query;
  
  if (!startTime || !endTime) {
    throw new APIError('Start time and end time are required', 400);
  }
  
  const query = {
    userId,
    timestamp: {
      $gte: new Date(startTime),
      $lte: new Date(endTime)
    }
  };
  
  if (sensorType) {
    query.sensorType = sensorType;
  }
  
  if (deviceId) {
    query.deviceId = deviceId;
  }
  
  const data = await SensorData.find(query)
    .sort({ timestamp: -1 })
    .limit(parseInt(limit))
    .skip(parseInt(offset))
    .populate('deviceId', 'name type deviceId');
  
  const total = await SensorData.countDocuments(query);
  
  res.json({
    success: true,
    data: {
      items: data,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        hasMore: (parseInt(offset) + data.length) < total
      }
    }
  });
});

// Get recent data
const getRecentData = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const {
    sensorType,
    deviceId,
    minutes = 60,
    limit = 100
  } = req.query;
  
  const data = await SensorData.getRecentData(
    userId,
    sensorType,
    parseInt(minutes)
  ).limit(parseInt(limit));
  
  res.json({
    success: true,
    data: {
      items: data,
      timeframe: `${minutes} minutes`,
      count: data.length
    }
  });
});

// Export data as CSV
const exportDataCSV = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { startTime, endTime, sensorType } = req.query;
  
  if (!startTime || !endTime) {
    throw new APIError('Start time and end time are required', 400);
  }
  
  const csvData = await sensorService.exportDataAsCSV(
    userId,
    new Date(startTime),
    new Date(endTime),
    sensorType
  );
  
  const filename = `sensor_data_${moment(startTime).format('YYYY-MM-DD')}_${moment(endTime).format('YYYY-MM-DD')}.csv`;
  
  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  
  res.send(csvData);
});

// Export data as JSON
const exportDataJSON = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { startTime, endTime, sensorType } = req.query;
  
  if (!startTime || !endTime) {
    throw new APIError('Start time and end time are required', 400);
  }
  
  const data = await SensorData.getDataInRange(
    userId,
    new Date(startTime),
    new Date(endTime),
    sensorType
  );
  
  const filename = `sensor_data_${moment(startTime).format('YYYY-MM-DD')}_${moment(endTime).format('YYYY-MM-DD')}.json`;
  
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  
  res.json({
    exportInfo: {
      userId,
      startTime,
      endTime,
      sensorType,
      exportedAt: new Date(),
      count: data.length
    },
    data
  });
});

// Get device statistics
const getDeviceStatistics = asyncHandler(async (req, res) => {
  const device = req.device;
  
  const stats = await sensorService.getDeviceStatistics(device._id);
  
  res.json({
    success: true,
    data: stats
  });
});

// Get data statistics
const getDataStatistics = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = '24h', sensorType } = req.query;
  
  const stats = await sensorService.getDataStatistics(
    userId,
    timeframe,
    sensorType
  );
  
  res.json({
    success: true,
    data: stats
  });
});

module.exports = {
  ingestSingleData,
  ingestBatchData,
  startStream,
  stopStream,
  getDeviceStatus,
  updateHeartbeat,
  updateDeviceConfig,
  calibrateSensor,
  getCalibrationData,
  getDataQualityReport,
  submitQualityFeedback,
  getHistoricalData,
  getRecentData,
  exportDataCSV,
  exportDataJSON,
  getDeviceStatistics,
  getDataStatistics
};