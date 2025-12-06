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

// Export all validation functions
const validateUserQuery = generateBasicValidation();
const validateUserStatus = generateBasicValidation();
const validateDeviceQuery = generateBasicValidation();
const validateDeviceStatus = generateBasicValidation();
const validateDataQualityQuery = generateBasicValidation();
const validateCleanupQuery = generateBasicValidation();
const validateBulkExport = generateBasicValidation();
const validateAlertQuery = generateBasicValidation();
const validateBulkAction = generateBasicValidation();
const validateModelRetrain = generateBasicValidation();
const validateSystemConfig = generateBasicValidation();
const validateLogQuery = generateBasicValidation();
const validateMetricsQuery = generateBasicValidation();
const validateRestore = generateBasicValidation();

module.exports = {
  validateUserQuery,
  validateUserStatus,
  validateDeviceQuery,
  validateDeviceStatus,
  validateDataQualityQuery,
  validateCleanupQuery,
  validateBulkExport,
  validateAlertQuery,
  validateBulkAction,
  validateModelRetrain,
  validateSystemConfig,
  validateLogQuery,
  validateMetricsQuery,
  validateRestore
};