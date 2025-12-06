const express = require('express');
const { protect, deviceAuth } = require('../middleware/auth.middleware');
const { sensorLimiter } = require('../middleware/rateLimiter.middleware');
const sensorController = require('../controllers/sensor.controller');
const sensorValidation = require('../validations/sensor.validation');

const router = express.Router();

// Device authentication required for all sensor endpoints
router.use(deviceAuth);

// Sensor data ingestion endpoints
router.post('/data/single', 
  sensorLimiter,
  sensorValidation.validateSingleSensorData,
  sensorController.ingestSingleData
);

router.post('/data/batch',
  sensorLimiter,
  sensorValidation.validateBatchSensorData,
  sensorController.ingestBatchData
);

// Real-time streaming endpoint
router.post('/stream/start',
  sensorValidation.validateStreamStart,
  sensorController.startStream
);

router.post('/stream/stop',
  sensorValidation.validateStreamStop,
  sensorController.stopStream
);

// Device management endpoints
router.get('/device/status',
  sensorController.getDeviceStatus
);

router.put('/device/heartbeat',
  sensorController.updateHeartbeat
);

router.put('/device/config',
  sensorValidation.validateDeviceConfig,
  sensorController.updateDeviceConfig
);

// Sensor calibration endpoints
router.post('/calibrate/:sensorType',
  sensorValidation.validateCalibration,
  sensorController.calibrateSensor
);

router.get('/calibration/:sensorType',
  sensorController.getCalibrationData
);

// Data quality endpoints
router.get('/quality/report',
  sensorController.getDataQualityReport
);

router.post('/quality/feedback',
  sensorValidation.validateQualityFeedback,
  sensorController.submitQualityFeedback
);

// Historical data endpoints (require user authentication)
router.get('/data/history',
  protect, // User auth required for historical data
  sensorValidation.validateHistoryQuery,
  sensorController.getHistoricalData
);

router.get('/data/recent',
  protect,
  sensorValidation.validateRecentQuery,
  sensorController.getRecentData
);

// Data export endpoints
router.get('/export/csv',
  protect,
  sensorValidation.validateExportQuery,
  sensorController.exportDataCSV
);

router.get('/export/json',
  protect,
  sensorValidation.validateExportQuery,
  sensorController.exportDataJSON
);

// Statistics endpoints
router.get('/stats/device',
  sensorController.getDeviceStatistics
);

router.get('/stats/data',
  protect,
  sensorValidation.validateStatsQuery,
  sensorController.getDataStatistics
);

module.exports = router;