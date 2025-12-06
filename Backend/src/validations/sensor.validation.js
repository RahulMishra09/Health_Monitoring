const { body, query, param, validationResult } = require('express-validator');
const { APIError } = require('../middleware/error.middleware');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg).join(', ');
    throw new APIError(errorMessages, 400);
  }
  next();
};

const validateSingleSensorData = [
  body('sensorType')
    .isIn(['MAX30102', 'MPU6050', 'temperature', 'humidity', 'pressure'])
    .withMessage('Invalid sensor type'),
  
  body('timestamp')
    .optional()
    .isISO8601()
    .withMessage('Invalid timestamp format'),
  
  body('heartRate.redLED')
    .optional()
    .isNumeric()
    .withMessage('Red LED value must be numeric'),
  
  body('heartRate.irLED')
    .optional()
    .isNumeric()
    .withMessage('IR LED value must be numeric'),
  
  body('motion.accelerometer.x')
    .optional()
    .isNumeric()
    .withMessage('Accelerometer X must be numeric'),
  
  handleValidationErrors
];

const validateBatchSensorData = [
  body('data')
    .isArray({ min: 1, max: 1000 })
    .withMessage('Data must be an array with 1-1000 items'),
  
  body('batch.id')
    .optional()
    .isString()
    .withMessage('Batch ID must be a string'),
  
  handleValidationErrors
];

const validateStreamStart = [
  body('sensorTypes')
    .isArray()
    .withMessage('Sensor types must be an array'),
  
  body('interval')
    .isInt({ min: 100, max: 60000 })
    .withMessage('Interval must be between 100-60000ms'),
  
  handleValidationErrors
];

const validateStreamStop = [
  handleValidationErrors
];

const validateDeviceConfig = [
  body('sensors')
    .optional()
    .isArray()
    .withMessage('Sensors must be an array'),
  
  handleValidationErrors
];

const validateCalibration = [
  param('sensorType')
    .isIn(['MAX30102', 'MPU6050'])
    .withMessage('Invalid sensor type for calibration'),
  
  body('calibrationData')
    .isObject()
    .withMessage('Calibration data is required'),
  
  handleValidationErrors
];

const validateQualityFeedback = [
  body('dataId')
    .isMongoId()
    .withMessage('Valid data ID is required'),
  
  body('feedback')
    .isObject()
    .withMessage('Feedback object is required'),
  
  handleValidationErrors
];

const validateHistoryQuery = [
  query('startTime')
    .isISO8601()
    .withMessage('Valid start time is required'),
  
  query('endTime')
    .isISO8601()
    .withMessage('Valid end time is required'),
  
  query('limit')
    .optional()
    .isInt({ min: 1, max: 10000 })
    .withMessage('Limit must be between 1-10000'),
  
  handleValidationErrors
];

const validateRecentQuery = [
  query('minutes')
    .optional()
    .isInt({ min: 1, max: 1440 })
    .withMessage('Minutes must be between 1-1440'),
  
  handleValidationErrors
];

const validateExportQuery = [
  query('startTime')
    .isISO8601()
    .withMessage('Valid start time is required'),
  
  query('endTime')
    .isISO8601()
    .withMessage('Valid end time is required'),
  
  handleValidationErrors
];

const validateStatsQuery = [
  query('timeframe')
    .optional()
    .isIn(['1h', '6h', '24h', '7d', '30d'])
    .withMessage('Invalid timeframe'),
  
  handleValidationErrors
];

module.exports = {
  validateSingleSensorData,
  validateBatchSensorData,
  validateStreamStart,
  validateStreamStop,
  validateDeviceConfig,
  validateCalibration,
  validateQualityFeedback,
  validateHistoryQuery,
  validateRecentQuery,
  validateExportQuery,
  validateStatsQuery
};