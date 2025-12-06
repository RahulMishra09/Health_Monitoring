const { query, validationResult } = require('express-validator');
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
const validateSummaryQuery = generateBasicValidation();
const validateTrendsQuery = generateBasicValidation();
const validatePatternsQuery = generateBasicValidation();
const validateTimeQuery = generateBasicValidation();
const validateStatsQuery = generateBasicValidation();
const validateCorrelationQuery = generateBasicValidation();
const validateDistributionQuery = generateBasicValidation();
const validatePredictionQuery = generateBasicValidation();
const validateAnomalyQuery = generateBasicValidation();

module.exports = {
  validateSummaryQuery,
  validateTrendsQuery,
  validatePatternsQuery,
  validateTimeQuery,
  validateStatsQuery,
  validateCorrelationQuery,
  validateDistributionQuery,
  validatePredictionQuery,
  validateAnomalyQuery
};