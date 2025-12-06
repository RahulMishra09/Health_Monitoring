const SensorData = require('../models/SensorData');
const Device = require('../models/Device');
const HealthMetrics = require('../models/HealthMetrics');
const Alert = require('../models/Alert');
const User = require('../models/User');
const logger = require('../utils/logger');
const moment = require('moment');
const socketHandler = require('../websocket/socketHandler');
const { 
  FaultyDataDetector, 
  DataCorrector, 
  AbnormalityDetector, 
  HealthAttributesCalculator 
} = require('./ml.service');

// Process single sensor data point
const processSingleDataPoint = async (sensorDataInput) => {
  try {
    // Create sensor data document
    const sensorData = new SensorData(sensorDataInput);
    
    // Run data validation and preprocessing
    await preprocessSensorData(sensorData);
    
    // Save to database
    const savedData = await sensorData.save();
    
    // Trigger real-time processing pipeline
    setImmediate(() => {
      processSensorDataAsync(savedData._id);
    });
    
    return savedData;
  } catch (error) {
    logger.error('Error processing sensor data:', error);
    throw error;
  }
};

// Preprocess sensor data using ML models
const preprocessSensorData = async (sensorData) => {
  try {
    // Step 1: Detect faulty/default values using ML
    const faultyIssues = FaultyDataDetector.detectFaultyData(sensorData);
    
    // Step 2: Get device calibration data
    const device = await Device.findById(sensorData.deviceId);
    const calibrationData = device ? getDeviceCalibration(device, sensorData.sensorType) : null;
    
    // Step 3: Apply corrections using ML
    const corrections = DataCorrector.correctSensorData(sensorData, faultyIssues, calibrationData);
    
    // Step 4: Calculate derived values
    calculateDerivedValues(sensorData);
    
    // Step 5: Set processing status
    sensorData.processing = {
      isProcessed: false,
      hasAnomalies: faultyIssues.length > 0,
      anomalies: faultyIssues.map(issue => ({
        type: issue.type,
        severity: issue.severity,
        description: issue.message,
        detectedAt: new Date()
      })),
      corrections: corrections
    };
    
    // Step 6: Assess data quality
    assessDataQuality(sensorData, faultyIssues);
    
  } catch (error) {
    logger.error('Error in preprocessing sensor data:', error);
    // Fallback to basic preprocessing
    basicPreprocessing(sensorData);
  }
};

// Helper function to get device calibration
const getDeviceCalibration = (device, sensorType) => {
  const sensor = device.sensors?.find(s => s.type === sensorType);
  return sensor?.calibration || null;
};

// Helper function to calculate derived values
const calculateDerivedValues = (sensorData) => {
  switch (sensorData.sensorType) {
    case 'MPU6050':
      if (sensorData.motion?.accelerometer) {
        const { x, y, z } = sensorData.motion.accelerometer;
        sensorData.motion.accelerometer.magnitude = Math.sqrt(x * x + y * y + z * z);
      }
      
      if (sensorData.motion?.gyroscope) {
        const { x, y, z } = sensorData.motion.gyroscope;
        sensorData.motion.gyroscope.magnitude = Math.sqrt(x * x + y * y + z * z);
      }
      break;
      
    case 'MAX30102':
      // Validate PPG values
      if (sensorData.heartRate) {
        sensorData.heartRate.redLED = Math.max(0, sensorData.heartRate.redLED || 0);
        sensorData.heartRate.irLED = Math.max(0, sensorData.heartRate.irLED || 0);
      }
      break;
  }
};

// Helper function to assess data quality
const assessDataQuality = (sensorData, faultyIssues) => {
  let qualityScore = 100;
  let signalStrength = 80;
  let noiseLevel = 10;
  
  // Reduce quality based on detected issues
  for (const issue of faultyIssues) {
    switch (issue.severity) {
      case 'critical':
        qualityScore -= 40;
        signalStrength -= 30;
        noiseLevel += 20;
        break;
      case 'high':
        qualityScore -= 25;
        signalStrength -= 20;
        noiseLevel += 15;
        break;
      case 'medium':
        qualityScore -= 15;
        signalStrength -= 10;
        noiseLevel += 10;
        break;
      case 'low':
        qualityScore -= 5;
        noiseLevel += 5;
        break;
    }
  }
  
  sensorData.quality = {
    signalStrength: Math.max(0, Math.min(100, signalStrength)),
    noiseLevel: Math.max(0, Math.min(100, noiseLevel)),
    isCalibrated: sensorData.processing.corrections.some(c => c.method === 'calibration'),
    overallScore: Math.max(0, Math.min(100, qualityScore))
  };
};

// Fallback basic preprocessing
const basicPreprocessing = (sensorData) => {
  calculateDerivedValues(sensorData);
  
  sensorData.processing = {
    isProcessed: false,
    hasAnomalies: false,
    anomalies: [],
    corrections: []
  };
  
  sensorData.quality = {
    signalStrength: 50,
    noiseLevel: 20,
    isCalibrated: false,
    overallScore: 60
  };
};

// Asynchronous processing pipeline
const processSensorDataAsync = async (sensorDataId) => {
  try {
    const sensorData = await SensorData.findById(sensorDataId);
    if (!sensorData) return;
    
    // Run anomaly detection
    const anomalies = await detectAnomalies(sensorData);
    
    // Apply corrections if needed
    const corrections = await applyCorrections(sensorData, anomalies);
    
    // Update processing status
    await SensorData.findByIdAndUpdate(sensorDataId, {
      $set: {
        'processing.isProcessed': true,
        'processing.processedAt': new Date(),
        'processing.hasAnomalies': anomalies.length > 0,
        'processing.anomalies': anomalies,
        'processing.corrections': corrections
      }
    });
    
    // Trigger health metrics calculation
    await calculateHealthMetrics(sensorData);
    
    // Check for alerts
    await checkForAlerts(sensorData);
    
  } catch (error) {
    logger.error(`Error in async processing for sensor data ${sensorDataId}:`, error);
  }
};

// Detect anomalies in sensor data
const detectAnomalies = async (sensorData) => {
  const anomalies = [];
  
  try {
    // Check for obvious data issues
    if (sensorData.sensorType === 'MAX30102' && sensorData.heartRate) {
      const { redLED, irLED } = sensorData.heartRate;
      
      // Check for sensor disconnection
      if (redLED === 0 && irLED === 0) {
        anomalies.push({
          type: 'sensor_fault',
          severity: 'high',
          description: 'No signal detected from MAX30102 sensor',
          detectedAt: new Date()
        });
      }
      
      // Check for saturation
      if (redLED > 100000 || irLED > 100000) {
        anomalies.push({
          type: 'signal_noise',
          severity: 'medium',
          description: 'Signal saturation detected',
          detectedAt: new Date()
        });
      }
    }
    
    if (sensorData.sensorType === 'MPU6050' && sensorData.motion) {
      const accelMag = sensorData.motion.accelerometer?.magnitude;
      const gyroMag = sensorData.motion.gyroscope?.magnitude;
      
      // Check for impossible values
      if (accelMag > 50) { // > 5G seems unrealistic for health monitoring
        anomalies.push({
          type: 'outlier',
          severity: 'medium',
          description: 'Extremely high acceleration detected',
          detectedAt: new Date()
        });
      }
      
      if (gyroMag > 2000) { // > 2000 dps is very high
        anomalies.push({
          type: 'outlier',
          severity: 'medium',
          description: 'Extremely high rotation rate detected',
          detectedAt: new Date()
        });
      }
    }
    
    // Check data freshness
    const dataAge = Date.now() - sensorData.timestamp.getTime();
    if (dataAge > 5 * 60 * 1000) { // Data older than 5 minutes
      anomalies.push({
        type: 'missing_data',
        severity: 'low',
        description: 'Stale sensor data received',
        detectedAt: new Date()
      });
    }
    
  } catch (error) {
    logger.error('Error in anomaly detection:', error);
  }
  
  return anomalies;
};

// Apply corrections to sensor data
const applyCorrections = async (sensorData, anomalies) => {
  const corrections = [];
  
  try {
    // Apply calibration if available
    const device = await Device.findById(sensorData.deviceId);
    if (device && device.sensors) {
      const sensorConfig = device.sensors.find(s => s.type === sensorData.sensorType);
      
      if (sensorConfig && sensorConfig.calibration) {
        const { offset, scale } = sensorConfig.calibration;
        
        if (sensorData.sensorType === 'MPU6050' && sensorData.motion) {
          // Apply calibration to accelerometer data
          if (sensorData.motion.accelerometer) {
            ['x', 'y', 'z'].forEach(axis => {
              if (sensorData.motion.accelerometer[axis] !== undefined) {
                const original = sensorData.motion.accelerometer[axis];
                const corrected = (original + offset) * scale;
                
                corrections.push({
                  field: `motion.accelerometer.${axis}`,
                  originalValue: original,
                  correctedValue: corrected,
                  method: 'calibration',
                  confidence: 0.9
                });
                
                sensorData.motion.accelerometer[axis] = corrected;
              }
            });
            
            // Recalculate magnitude
            const { x, y, z } = sensorData.motion.accelerometer;
            sensorData.motion.accelerometer.magnitude = Math.sqrt(x * x + y * y + z * z);
          }
        }
      }
    }
    
    // Handle specific anomalies
    for (const anomaly of anomalies) {
      if (anomaly.type === 'signal_noise' && sensorData.heartRate) {
        // Apply noise reduction
        if (sensorData.heartRate.redLED > 100000) {
          corrections.push({
            field: 'heartRate.redLED',
            originalValue: sensorData.heartRate.redLED,
            correctedValue: 100000,
            method: 'saturation_clipping',
            confidence: 0.7
          });
          sensorData.heartRate.redLED = 100000;
        }
        
        if (sensorData.heartRate.irLED > 100000) {
          corrections.push({
            field: 'heartRate.irLED',
            originalValue: sensorData.heartRate.irLED,
            correctedValue: 100000,
            method: 'saturation_clipping',
            confidence: 0.7
          });
          sensorData.heartRate.irLED = 100000;
        }
      }
    }
    
  } catch (error) {
    logger.error('Error applying corrections:', error);
  }
  
  return corrections;
};

// Calculate health metrics from sensor data using ML
const calculateHealthMetrics = async (sensorData) => {
  try {
    let calculatedAttributes = {};
    
    // Use ML to calculate health attributes from raw sensor data
    if (sensorData.sensorType === 'MAX30102' && sensorData.heartRate) {
      const max30102Attributes = HealthAttributesCalculator.calculateFromMAX30102(sensorData.heartRate);
      calculatedAttributes = { ...calculatedAttributes, ...max30102Attributes };
    }
    
    if (sensorData.sensorType === 'MPU6050' && sensorData.motion) {
      const mpu6050Attributes = HealthAttributesCalculator.calculateFromMPU6050(sensorData.motion);
      calculatedAttributes = { ...calculatedAttributes, ...mpu6050Attributes };
    }
    
    // Only create health metrics if we have meaningful data
    if (Object.keys(calculatedAttributes).length === 0) {
      return;
    }
    
    const healthMetric = new HealthMetrics({
      userId: sensorData.userId,
      deviceId: sensorData.deviceId,
      timestamp: sensorData.timestamp,
      measurementPeriod: {
        startTime: sensorData.timestamp,
        endTime: sensorData.timestamp,
        duration: 0
      },
      ...calculatedAttributes,
      source: {
        rawDataPoints: 1,
        processingMethod: 'ml_enhanced',
        algorithmVersion: '2.0.0',
        confidence: calculateOverallConfidence(calculatedAttributes),
        dataQuality: {
          score: sensorData.quality?.overallScore || 60,
          issues: sensorData.processing?.anomalies?.map(a => a.type) || []
        }
      }
    });
    
    // Get user profile for abnormality detection
    const user = await User.findById(sensorData.userId);
    
    // Detect abnormalities using ML
    if (user) {
      const historicalData = await getRecentHealthMetrics(sensorData.userId, 100);
      const abnormalities = await AbnormalityDetector.detectAbnormalities(
        healthMetric,
        user,
        historicalData
      );
      
      // Convert abnormalities to alerts
      if (abnormalities.length > 0) {
        healthMetric.alerts = abnormalities.map(abnormality => ({
          type: abnormality.type,
          severity: abnormality.severity,
          message: abnormality.message,
          triggered: true
        }));
      }
    }
    
    // Save the health metrics
    const savedMetric = await healthMetric.save();
    
    // Broadcast real-time health update
    socketHandler.emitHealthUpdate(sensorData.userId, {
      id: savedMetric._id,
      timestamp: savedMetric.timestamp,
      heartRate: savedMetric.heartRate,
      bloodOxygen: savedMetric.bloodOxygen,
      activity: savedMetric.activity,
      temperature: savedMetric.temperature,
      alerts: savedMetric.alerts,
      deviceId: sensorData.deviceId
    });
    
    // Trigger real-time updates if there are alerts
    if (healthMetric.alerts && healthMetric.alerts.length > 0) {
      await createAlertsFromAbnormalities(savedMetric, healthMetric.alerts);
    }
    
    logger.info(`Health metrics calculated for user ${sensorData.userId}`, {
      sensorType: sensorData.sensorType,
      metricsCount: Object.keys(calculatedAttributes).length,
      alertsCount: healthMetric.alerts?.length || 0
    });
    
  } catch (error) {
    logger.error('Error calculating health metrics:', error);
  }
};

// Helper function to calculate overall confidence
const calculateOverallConfidence = (attributes) => {
  let totalConfidence = 0;
  let count = 0;
  
  if (attributes.heartRate?.confidence) {
    totalConfidence += attributes.heartRate.confidence;
    count++;
  }
  
  if (attributes.bloodOxygen?.confidence) {
    totalConfidence += attributes.bloodOxygen.confidence;
    count++;
  }
  
  if (attributes.activity?.steps?.confidence) {
    totalConfidence += attributes.activity.steps.confidence;
    count++;
  }
  
  return count > 0 ? totalConfidence / count : 0.6;
};

// Helper function to get recent health metrics
const getRecentHealthMetrics = async (userId, limit) => {
  try {
    return await HealthMetrics.find({ userId })
      .sort({ timestamp: -1 })
      .limit(limit)
      .lean();
  } catch (error) {
    logger.error('Error fetching historical data:', error);
    return [];
  }
};

// Helper function to create alerts from abnormalities
const createAlertsFromAbnormalities = async (healthMetric, abnormalities) => {
  try {
    for (const abnormality of abnormalities) {
      const alert = new Alert({
        userId: healthMetric.userId,
        deviceId: healthMetric.deviceId,
        type: abnormality.type,
        severity: abnormality.severity,
        title: getAlertTitle(abnormality.type),
        message: abnormality.message,
        trigger: {
          metric: abnormality.metric,
          value: abnormality.value,
          threshold: abnormality.threshold,
          dataSource: 'health_metrics',
          sourceId: healthMetric._id
        },
        mlInsights: {
          confidence: 0.8,
          riskScore: abnormality.riskLevel === 'high' ? 80 : 
                    abnormality.riskLevel === 'medium' ? 60 : 40,
          patternMatch: {
            matched: true,
            similarity: 0.75
          }
        }
      });
      
      await alert.save();
      logger.info(`Alert created: ${abnormality.type} for user ${healthMetric.userId}`);
      
      // Broadcast real-time alert
      socketHandler.emitAlert(healthMetric.userId, {
        id: alert._id,
        type: alert.type,
        severity: alert.severity,
        title: alert.title,
        message: alert.message,
        deviceId: alert.deviceId,
        triggeredAt: alert.triggeredAt,
        mlInsights: alert.mlInsights
      });
    }
  } catch (error) {
    logger.error('Error creating alerts from abnormalities:', error);
  }
};

// Helper function to get alert titles
const getAlertTitle = (alertType) => {
  const titles = {
    'tachycardia_extreme': 'Extremely High Heart Rate',
    'tachycardia_moderate': 'High Heart Rate',
    'bradycardia': 'Low Heart Rate',
    'bradycardia_severe': 'Severely Low Heart Rate',
    'heart_rate_spike': 'Sudden Heart Rate Change',
    'hypoxemia_severe': 'Critical Low Blood Oxygen',
    'hypoxemia_moderate': 'Low Blood Oxygen',
    'hypoxemia_mild': 'Below Normal Blood Oxygen',
    'prolonged_inactivity': 'Prolonged Inactivity',
    'extreme_activity': 'Extreme Activity Level',
    'high_fever': 'High Fever',
    'fever': 'Fever Detected',
    'hypothermia': 'Low Body Temperature'
  };
  
  return titles[alertType] || 'Health Alert';
};

// Simplified heart rate calculation (placeholder)
const calculateHeartRateFromPPG = (heartRateData) => {
  // This is a placeholder - real PPG algorithms are much more complex
  const { redLED, irLED } = heartRateData;
  
  if (redLED < 1000 || irLED < 1000) return 0; // Too weak signal
  if (redLED > 90000 || irLED > 90000) return 0; // Saturated signal
  
  // Very simplified estimation
  const ratio = redLED / irLED;
  if (ratio < 0.5 || ratio > 2) return 0;
  
  // Fake calculation - in reality, you'd analyze frequency components
  return Math.floor(60 + (ratio - 1) * 40); // Returns 60-100 BPM range
};

// Simplified SpO2 calculation (placeholder)
const calculateSpO2FromPPG = (heartRateData) => {
  // This is a placeholder - real SpO2 algorithms are much more complex
  const { redLED, irLED } = heartRateData;
  
  if (redLED < 1000 || irLED < 1000) return 0;
  if (redLED > 90000 || irLED > 90000) return 0;
  
  // Very simplified estimation
  const ratio = (redLED / irLED);
  return Math.max(85, Math.min(100, 95 + (1 - ratio) * 5));
};

// Classify activity based on motion data
const classifyActivity = (motionData) => {
  if (!motionData.accelerometer) return 'unknown';
  
  const accelMag = motionData.accelerometer.magnitude;
  const gyroMag = motionData.gyroscope?.magnitude || 0;
  
  if (accelMag < 1.5) return 'sedentary';
  if (accelMag < 3 && gyroMag < 50) return 'light';
  if (accelMag < 6 && gyroMag < 200) return 'moderate';
  return 'vigorous';
};

// Calculate activity intensity
const calculateActivityIntensity = (motionData) => {
  if (!motionData.accelerometer) return 0;
  
  const accelMag = motionData.accelerometer.magnitude;
  return Math.min(10, Math.max(0, Math.floor(accelMag)));
};

// Check for alerts based on sensor data
const checkForAlerts = async (sensorData) => {
  try {
    const alerts = [];
    
    // Check for device offline (based on data age)
    const dataAge = Date.now() - sensorData.timestamp.getTime();
    if (dataAge > 10 * 60 * 1000) { // 10 minutes
      alerts.push({
        type: 'device_offline',
        severity: 'warning',
        title: 'Device Offline',
        message: 'No recent data received from device'
      });
    }
    
    // Check for sensor anomalies
    if (sensorData.processing?.hasAnomalies) {
      const criticalAnomalies = sensorData.processing.anomalies.filter(
        a => a.severity === 'high' || a.severity === 'critical'
      );
      
      if (criticalAnomalies.length > 0) {
        alerts.push({
          type: 'data_anomaly',
          severity: 'critical',
          title: 'Sensor Data Anomaly',
          message: `Critical anomalies detected: ${criticalAnomalies.map(a => a.description).join(', ')}`
        });
      }
    }
    
    // Create alert documents
    for (const alertData of alerts) {
      const alert = new Alert({
        ...alertData,
        userId: sensorData.userId,
        deviceId: sensorData.deviceId,
        trigger: {
          dataSource: 'sensor_data',
          sourceId: sensorData._id
        }
      });
      
      await alert.save();
    }
    
  } catch (error) {
    logger.error('Error checking for alerts:', error);
  }
};

// Register device for streaming
const registerStreamingDevice = async (deviceId, sensorTypes, interval) => {
  // This would integrate with WebSocket service
  logger.info(`Streaming registered for device ${deviceId}`, {
    sensorTypes,
    interval
  });
  
  return {
    registered: true,
    sensorTypes,
    interval
  };
};

// Unregister device from streaming
const unregisterStreamingDevice = async (deviceId) => {
  logger.info(`Streaming unregistered for device ${deviceId}`);
  
  return {
    unregistered: true
  };
};

// Get device status
const getDeviceStatus = async (deviceId) => {
  const device = await Device.findById(deviceId);
  if (!device) throw new Error('Device not found');
  
  // Get recent data count
  const recentDataCount = await SensorData.countDocuments({
    deviceId,
    timestamp: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) }
  });
  
  // Get latest data
  const latestData = await SensorData.findOne({ deviceId })
    .sort({ timestamp: -1 });
  
  return {
    isOnline: device.isOnline,
    lastSeen: device.lastSeen,
    dataPoints24h: recentDataCount,
    latestDataAge: latestData ? Date.now() - latestData.timestamp.getTime() : null,
    sensors: device.sensors,
    batteryLevel: device.stats?.averageBatteryLevel
  };
};

// Calibrate sensor
const calibrateSensor = async (deviceId, sensorType, calibrationData) => {
  try {
    const device = await Device.findById(deviceId);
    if (!device) throw new Error('Device not found');
    
    // Find the sensor to calibrate
    const sensorIndex = device.sensors.findIndex(s => s.type === sensorType);
    if (sensorIndex === -1) {
      throw new Error(`Sensor ${sensorType} not found on device`);
    }
    
    // Update calibration data
    device.sensors[sensorIndex].calibration = {
      ...calibrationData,
      calibratedAt: new Date(),
      calibratedBy: 'system' // Could be userId if needed
    };
    
    await device.save();
    
    logger.info(`Sensor ${sensorType} calibrated for device ${deviceId}`);
    
    return {
      sensorType,
      calibration: device.sensors[sensorIndex].calibration,
      success: true
    };
    
  } catch (error) {
    logger.error('Error calibrating sensor:', error);
    throw error;
  }
};

// Get calibration data
const getCalibrationData = async (deviceId, sensorType) => {
  try {
    const device = await Device.findById(deviceId);
    if (!device) throw new Error('Device not found');
    
    const sensor = device.sensors.find(s => s.type === sensorType);
    if (!sensor) {
      throw new Error(`Sensor ${sensorType} not found on device`);
    }
    
    return {
      sensorType,
      calibration: sensor.calibration || null,
      isCalibrated: !!sensor.calibration,
      lastCalibrated: sensor.calibration?.calibratedAt || null
    };
    
  } catch (error) {
    logger.error('Error getting calibration data:', error);
    throw error;
  }
};

// Generate data quality report
const generateDataQualityReport = async (deviceId, timeframe) => {
  try {
    let startTime;
    const endTime = new Date();
    
    // Parse timeframe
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
    
    // Get sensor data for the timeframe
    const sensorData = await SensorData.find({
      deviceId,
      timestamp: { $gte: startTime, $lte: endTime }
    }).sort({ timestamp: 1 });
    
    if (sensorData.length === 0) {
      return {
        timeframe,
        totalDataPoints: 0,
        qualityScore: 0,
        message: 'No data available for analysis'
      };
    }
    
    // Calculate quality metrics
    const totalPoints = sensorData.length;
    const anomalousPoints = sensorData.filter(d => d.processing?.hasAnomalies).length;
    const lowQualityPoints = sensorData.filter(d => d.quality?.overallScore < 50).length;
    
    // Calculate average signal strength
    const signalStrengthValues = sensorData
      .filter(d => d.quality?.signalStrength)
      .map(d => d.quality.signalStrength);
    
    const avgSignalStrength = signalStrengthValues.length > 0
      ? signalStrengthValues.reduce((a, b) => a + b, 0) / signalStrengthValues.length
      : 0;
    
    // Calculate data continuity (gaps in data)
    const gaps = [];
    for (let i = 1; i < sensorData.length; i++) {
      const timeDiff = sensorData[i].timestamp.getTime() - sensorData[i-1].timestamp.getTime();
      if (timeDiff > 5 * 60 * 1000) { // Gap > 5 minutes
        gaps.push(timeDiff);
      }
    }
    
    // Overall quality score
    let qualityScore = 100;
    qualityScore -= (anomalousPoints / totalPoints) * 30; // Anomalies penalty
    qualityScore -= (lowQualityPoints / totalPoints) * 25; // Low quality penalty
    qualityScore -= (gaps.length > 0 ? Math.min(20, gaps.length * 2) : 0); // Gaps penalty
    qualityScore = Math.max(0, Math.round(qualityScore));
    
    // Quality assessment by sensor type
    const sensorTypes = [...new Set(sensorData.map(d => d.sensorType))];
    const sensorQuality = {};
    
    for (const sensorType of sensorTypes) {
      const sensorSpecificData = sensorData.filter(d => d.sensorType === sensorType);
      const sensorAnomalies = sensorSpecificData.filter(d => d.processing?.hasAnomalies).length;
      const sensorAvgQuality = sensorSpecificData
        .filter(d => d.quality?.overallScore)
        .reduce((sum, d, _, arr) => sum + d.quality.overallScore / arr.length, 0);
      
      sensorQuality[sensorType] = {
        dataPoints: sensorSpecificData.length,
        anomalies: sensorAnomalies,
        anomalyRate: (sensorAnomalies / sensorSpecificData.length) * 100,
        averageQuality: Math.round(sensorAvgQuality),
        status: sensorAvgQuality > 80 ? 'excellent' : 
                sensorAvgQuality > 60 ? 'good' : 
                sensorAvgQuality > 40 ? 'fair' : 'poor'
      };
    }
    
    // Recommendations
    const recommendations = [];
    if (qualityScore < 70) {
      recommendations.push('Consider recalibrating sensors');
    }
    if (anomalousPoints > totalPoints * 0.1) {
      recommendations.push('High anomaly rate detected - check sensor placement');
    }
    if (gaps.length > 0) {
      recommendations.push('Data gaps detected - check device connectivity');
    }
    if (avgSignalStrength < 50) {
      recommendations.push('Low signal strength - optimize sensor positioning');
    }
    
    return {
      timeframe,
      period: { startTime, endTime },
      summary: {
        totalDataPoints: totalPoints,
        anomalousPoints,
        anomalyRate: Math.round((anomalousPoints / totalPoints) * 100),
        qualityScore,
        averageSignalStrength: Math.round(avgSignalStrength),
        dataGaps: gaps.length
      },
      sensorQuality,
      recommendations,
      generatedAt: new Date()
    };
    
  } catch (error) {
    logger.error('Error generating data quality report:', error);
    throw error;
  }
};

// Submit quality feedback
const submitQualityFeedback = async (deviceId, dataId, feedback) => {
  try {
    // Update the sensor data with feedback
    await SensorData.findByIdAndUpdate(dataId, {
      $set: {
        'quality.userFeedback': {
          rating: feedback.rating,
          comments: feedback.comments,
          submittedAt: new Date(),
          userId: feedback.userId
        }
      }
    });
    
    logger.info(`Quality feedback submitted for data ${dataId}`, {
      deviceId,
      rating: feedback.rating
    });
    
    return true;
    
  } catch (error) {
    logger.error('Error submitting quality feedback:', error);
    throw error;
  }
};

// Export data as CSV
const exportDataAsCSV = async (userId, startTime, endTime, sensorType) => {
  try {
    const query = {
      userId,
      timestamp: { $gte: startTime, $lte: endTime }
    };
    
    if (sensorType) {
      query.sensorType = sensorType;
    }
    
    const data = await SensorData.find(query)
      .sort({ timestamp: 1 })
      .populate('deviceId', 'name deviceId');
    
    if (data.length === 0) {
      return 'timestamp,sensorType,deviceName,deviceId\n'; // Empty CSV with headers
    }
    
    // Generate CSV headers based on first record
    const headers = ['timestamp', 'sensorType', 'deviceName', 'deviceId'];
    const sampleData = data[0];
    
    // Add sensor-specific headers
    if (sampleData.heartRate) {
      headers.push('heartRate_redLED', 'heartRate_irLED', 'heartRate_temperature');
    }
    if (sampleData.motion) {
      headers.push('motion_accel_x', 'motion_accel_y', 'motion_accel_z', 
                  'motion_gyro_x', 'motion_gyro_y', 'motion_gyro_z', 'motion_temp');
    }
    if (sampleData.quality) {
      headers.push('quality_score', 'quality_signalStrength', 'quality_noiseLevel');
    }
    
    // Generate CSV content
    let csvContent = headers.join(',') + '\n';
    
    for (const record of data) {
      const row = [
        record.timestamp.toISOString(),
        record.sensorType,
        record.deviceId?.name || '',
        record.deviceId?.deviceId || ''
      ];
      
      // Add sensor data
      if (record.heartRate) {
        row.push(
          record.heartRate.redLED || '',
          record.heartRate.irLED || '',
          record.heartRate.temperature || ''
        );
      }
      if (record.motion) {
        row.push(
          record.motion.accelerometer?.x || '',
          record.motion.accelerometer?.y || '',
          record.motion.accelerometer?.z || '',
          record.motion.gyroscope?.x || '',
          record.motion.gyroscope?.y || '',
          record.motion.gyroscope?.z || '',
          record.motion.temperature || ''
        );
      }
      if (record.quality) {
        row.push(
          record.quality.overallScore || '',
          record.quality.signalStrength || '',
          record.quality.noiseLevel || ''
        );
      }
      
      // Escape and join row data
      const escapedRow = row.map(field => 
        typeof field === 'string' && field.includes(',') ? `"${field}"` : field
      );
      csvContent += escapedRow.join(',') + '\n';
    }
    
    return csvContent;
    
  } catch (error) {
    logger.error('Error exporting data as CSV:', error);
    throw error;
  }
};

// Get device statistics
const getDeviceStatistics = async (deviceId) => {
  try {
    const device = await Device.findById(deviceId);
    if (!device) throw new Error('Device not found');
    
    // Get data for last 24 hours, 7 days, and 30 days
    const now = new Date();
    const periods = {
      '24h': new Date(now.getTime() - 24 * 60 * 60 * 1000),
      '7d': new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000),
      '30d': new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000)
    };
    
    const stats = {};
    
    for (const [period, startTime] of Object.entries(periods)) {
      const sensorData = await SensorData.find({
        deviceId,
        timestamp: { $gte: startTime, $lte: now }
      });
      
      const anomalies = sensorData.filter(d => d.processing?.hasAnomalies).length;
      const avgQuality = sensorData.length > 0
        ? sensorData
            .filter(d => d.quality?.overallScore)
            .reduce((sum, d, _, arr) => sum + d.quality.overallScore / arr.length, 0)
        : 0;
      
      stats[period] = {
        totalDataPoints: sensorData.length,
        anomalies,
        anomalyRate: sensorData.length > 0 ? (anomalies / sensorData.length) * 100 : 0,
        averageQuality: Math.round(avgQuality)
      };
    }
    
    // Overall device health
    const overallHealth = stats['24h'].averageQuality > 80 ? 'excellent' :
                         stats['24h'].averageQuality > 60 ? 'good' :
                         stats['24h'].averageQuality > 40 ? 'fair' : 'poor';
    
    return {
      device: {
        id: device._id,
        name: device.name,
        type: device.type,
        isOnline: device.isOnline,
        lastSeen: device.lastSeen
      },
      statistics: stats,
      overallHealth,
      sensors: device.sensors.map(s => ({
        type: s.type,
        isEnabled: s.isEnabled,
        isCalibrated: !!s.calibration,
        lastCalibrated: s.calibration?.calibratedAt
      }))
    };
    
  } catch (error) {
    logger.error('Error getting device statistics:', error);
    throw error;
  }
};

// Get data statistics for user
const getDataStatistics = async (userId, timeframe, sensorType) => {
  try {
    let startTime;
    const endTime = new Date();
    
    // Parse timeframe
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
      case '30d':
        startTime = new Date(endTime.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
    }
    
    const query = {
      userId,
      timestamp: { $gte: startTime, $lte: endTime }
    };
    
    if (sensorType) {
      query.sensorType = sensorType;
    }
    
    const sensorData = await SensorData.find(query).populate('deviceId', 'name deviceId');
    
    if (sensorData.length === 0) {
      return {
        timeframe,
        period: { startTime, endTime },
        summary: {
          totalDataPoints: 0,
          message: 'No data available for the selected timeframe'
        }
      };
    }
    
    // Calculate statistics
    const deviceStats = {};
    const sensorTypeStats = {};
    
    sensorData.forEach(data => {
      // Device stats
      const deviceKey = data.deviceId?._id?.toString() || 'unknown';
      if (!deviceStats[deviceKey]) {
        deviceStats[deviceKey] = {
          name: data.deviceId?.name || 'Unknown Device',
          deviceId: data.deviceId?.deviceId || 'unknown',
          count: 0,
          anomalies: 0
        };
      }
      deviceStats[deviceKey].count++;
      if (data.processing?.hasAnomalies) {
        deviceStats[deviceKey].anomalies++;
      }
      
      // Sensor type stats
      if (!sensorTypeStats[data.sensorType]) {
        sensorTypeStats[data.sensorType] = {
          count: 0,
          anomalies: 0,
          avgQuality: 0
        };
      }
      sensorTypeStats[data.sensorType].count++;
      if (data.processing?.hasAnomalies) {
        sensorTypeStats[data.sensorType].anomalies++;
      }
      if (data.quality?.overallScore) {
        sensorTypeStats[data.sensorType].avgQuality += data.quality.overallScore;
      }
    });
    
    // Calculate averages for sensor types
    Object.keys(sensorTypeStats).forEach(type => {
      const stats = sensorTypeStats[type];
      stats.avgQuality = stats.avgQuality > 0 ? Math.round(stats.avgQuality / stats.count) : 0;
      stats.anomalyRate = (stats.anomalies / stats.count) * 100;
    });
    
    const totalAnomalies = sensorData.filter(d => d.processing?.hasAnomalies).length;
    const avgQuality = sensorData
      .filter(d => d.quality?.overallScore)
      .reduce((sum, d, _, arr) => sum + d.quality.overallScore / arr.length, 0);
    
    return {
      timeframe,
      period: { startTime, endTime },
      summary: {
        totalDataPoints: sensorData.length,
        totalAnomalies,
        anomalyRate: Math.round((totalAnomalies / sensorData.length) * 100),
        averageQuality: Math.round(avgQuality),
        uniqueDevices: Object.keys(deviceStats).length,
        sensorTypes: Object.keys(sensorTypeStats).length
      },
      deviceBreakdown: deviceStats,
      sensorTypeBreakdown: sensorTypeStats,
      generatedAt: new Date()
    };
    
  } catch (error) {
    logger.error('Error getting data statistics:', error);
    throw error;
  }
};

module.exports = {
  processSingleDataPoint,
  registerStreamingDevice,
  unregisterStreamingDevice,
  getDeviceStatus,
  calibrateSensor,
  getCalibrationData,
  generateDataQualityReport,
  submitQualityFeedback,
  exportDataAsCSV,
  getDeviceStatistics,
  getDataStatistics
};