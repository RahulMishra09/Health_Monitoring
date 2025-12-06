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

// Common date validation
const validateDateRange = [
  query('startDate').optional().isISO8601().withMessage('Valid start date required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date required'),
  handleValidationErrors
];

// Export all validation functions
const validateHistoryQuery = validateDateRange;
const validateDailyQuery = generateBasicValidation();
const validateWeeklyQuery = generateBasicValidation();
const validateMonthlyQuery = generateBasicValidation();
const validateMetricQuery = validateDateRange;
const validateReportQuery = validateDateRange;
const validateCompareQuery = validateDateRange;
const validateExportQuery = validateDateRange;

module.exports = {
  validateHistoryQuery,
  validateDailyQuery,
  validateWeeklyQuery,
  validateMonthlyQuery,
  validateMetricQuery,
  validateReportQuery,
  validateCompareQuery,
  validateExportQuery
};