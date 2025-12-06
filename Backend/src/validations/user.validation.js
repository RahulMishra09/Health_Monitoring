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

// Generate basic validation middleware
const generateBasicValidation = () => {
  return [handleValidationErrors];
};

// Create validation middlewares
const validateUpdateProfile = [
  body('firstName').optional().isLength({ min: 2, max: 50 }),
  body('lastName').optional().isLength({ min: 2, max: 50 }),
  body('email').optional().isEmail(),
  handleValidationErrors
];

const validateAddDevice = [
  body('deviceId').notEmpty().withMessage('Device ID is required'),
  body('name').notEmpty().withMessage('Device name is required'),
  body('type').isIn(['health_monitor', 'sensor_hub', 'mobile_app', 'wearable']),
  handleValidationErrors
];

const validateUpdateDevice = generateBasicValidation();
const validateHealthHistory = [
  query('startDate').isISO8601().withMessage('Valid start date is required'),
  query('endDate').isISO8601().withMessage('Valid end date is required'),
  handleValidationErrors
];
const validateTrends = generateBasicValidation();
const validateSummary = generateBasicValidation();
const validateGoal = generateBasicValidation();
const validateExport = [
  query('startDate').optional().isISO8601(),
  query('endDate').optional().isISO8601(),
  handleValidationErrors
];

module.exports = {
  validateUpdateProfile,
  validateAddDevice,
  validateUpdateDevice,
  validateHealthHistory,
  validateTrends,
  validateSummary,
  validateGoal,
  validateExport
};