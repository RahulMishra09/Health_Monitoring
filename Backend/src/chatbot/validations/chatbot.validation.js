const { body, query, param, validationResult } = require('express-validator');
const { APIError } = require('../../middleware/error.middleware');

const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const errorMessages = errors.array().map(error => error.msg).join(', ');
    throw new APIError(errorMessages, 400);
  }
  next();
};

// Validate chatbot message
const validateMessage = [
  body('message')
    .notEmpty()
    .withMessage('Message is required')
    .isLength({ min: 1, max: 1000 })
    .withMessage('Message must be between 1 and 1000 characters')
    .trim()
    .escape(),
  
  body('conversationId')
    .optional()
    .isUUID()
    .withMessage('Invalid conversation ID format'),
  
  body('context')
    .optional()
    .isObject()
    .withMessage('Context must be an object'),
  
  body('context.urgency')
    .optional()
    .isIn(['low', 'normal', 'high', 'emergency'])
    .withMessage('Invalid urgency level'),
  
  body('context.source')
    .optional()
    .isString()
    .withMessage('Context source must be a string'),
  
  handleValidationErrors
];

// Validate conversation ID parameter
const validateConversationId = [
  param('conversationId')
    .isUUID()
    .withMessage('Valid conversation ID is required'),
  
  handleValidationErrors
];

// Validate message ID parameter
const validateMessageId = [
  param('messageId')
    .isUUID()
    .withMessage('Valid message ID is required'),
  
  handleValidationErrors
];

// Validate pagination parameters
const validatePagination = [
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be between 1 and 100'),
  
  query('offset')
    .optional()
    .isInt({ min: 0 })
    .withMessage('Offset must be a non-negative integer'),
  
  handleValidationErrors
];

// Validate new conversation creation
const validateNewConversation = [
  body('topic')
    .optional()
    .isLength({ min: 1, max: 100 })
    .withMessage('Topic must be between 1 and 100 characters')
    .trim()
    .escape(),
  
  body('initialMessage')
    .optional()
    .isLength({ min: 1, max: 500 })
    .withMessage('Initial message must be between 1 and 500 characters')
    .trim()
    .escape(),
  
  handleValidationErrors
];

// Validate conversation settings update
const validateConversationSettings = [
  body('notifications')
    .optional()
    .isBoolean()
    .withMessage('Notifications must be a boolean'),
  
  body('autoInsights')
    .optional()
    .isBoolean()
    .withMessage('Auto insights must be a boolean'),
  
  body('personalityType')
    .optional()
    .isIn(['professional', 'friendly', 'encouraging', 'detailed'])
    .withMessage('Invalid personality type'),
  
  body('language')
    .optional()
    .isLength({ min: 2, max: 5 })
    .withMessage('Language code must be 2-5 characters'),
  
  handleValidationErrors
];

// Validate health insights query
const validateHealthInsightsQuery = [
  query('timeframe')
    .optional()
    .isIn(['1d', '3d', '7d', '14d', '30d', '90d'])
    .withMessage('Invalid timeframe'),
  
  query('type')
    .optional()
    .isIn(['comprehensive', 'cardiovascular', 'activity', 'sleep', 'nutrition'])
    .withMessage('Invalid insight type'),
  
  query('includeRecommendations')
    .optional()
    .isBoolean()
    .withMessage('Include recommendations must be a boolean'),
  
  handleValidationErrors
];

// Validate health question
const validateHealthQuestion = [
  body('question')
    .notEmpty()
    .withMessage('Question is required')
    .isLength({ min: 5, max: 500 })
    .withMessage('Question must be between 5 and 500 characters')
    .trim()
    .escape(),
  
  body('metric')
    .optional()
    .isIn([
      'heart_rate', 'blood_pressure', 'temperature', 'oxygen_saturation',
      'steps', 'calories', 'sleep', 'weight', 'activity'
    ])
    .withMessage('Invalid health metric'),
  
  body('timeframe')
    .optional()
    .isIn(['1h', '6h', '24h', '3d', '7d', '30d'])
    .withMessage('Invalid timeframe'),
  
  body('urgency')
    .optional()
    .isIn(['low', 'normal', 'high', 'emergency'])
    .withMessage('Invalid urgency level'),
  
  handleValidationErrors
];

// Validate recommendations query
const validateRecommendationsQuery = [
  query('category')
    .optional()
    .isIn(['cardiovascular', 'fitness', 'nutrition', 'sleep', 'mental_health', 'medication'])
    .withMessage('Invalid recommendation category'),
  
  query('priority')
    .optional()
    .isIn(['low', 'medium', 'high', 'all'])
    .withMessage('Invalid priority level'),
  
  query('personalized')
    .optional()
    .isBoolean()
    .withMessage('Personalized must be a boolean'),
  
  handleValidationErrors
];

// Validate health summary query
const validateHealthSummaryQuery = [
  query('timeframe')
    .optional()
    .isIn(['6h', '12h', '24h', '3d', '7d'])
    .withMessage('Invalid timeframe'),
  
  query('format')
    .optional()
    .isIn(['friendly', 'detailed', 'clinical', 'simple'])
    .withMessage('Invalid summary format'),
  
  query('includeRecommendations')
    .optional()
    .isBoolean()
    .withMessage('Include recommendations must be a boolean'),
  
  handleValidationErrors
];

// Validate emergency health check
const validateEmergencyCheck = [
  body('symptoms')
    .isArray({ min: 1 })
    .withMessage('At least one symptom is required'),
  
  body('symptoms.*')
    .isString()
    .isLength({ min: 2, max: 100 })
    .withMessage('Each symptom must be 2-100 characters')
    .trim()
    .escape(),
  
  body('severity')
    .optional()
    .isIn(['mild', 'moderate', 'severe', 'critical'])
    .withMessage('Invalid severity level'),
  
  body('duration')
    .optional()
    .isString()
    .isLength({ min: 1, max: 50 })
    .withMessage('Duration must be 1-50 characters'),
  
  body('location')
    .optional()
    .isObject()
    .withMessage('Location must be an object'),
  
  handleValidationErrors
];

// Validate message rating
const validateRating = [
  body('rating')
    .isInt({ min: 1, max: 5 })
    .withMessage('Rating must be between 1 and 5'),
  
  body('feedback')
    .optional()
    .isLength({ min: 1, max: 500 })
    .withMessage('Feedback must be between 1 and 500 characters')
    .trim()
    .escape(),
  
  body('category')
    .optional()
    .isIn(['accuracy', 'helpfulness', 'speed', 'clarity', 'overall'])
    .withMessage('Invalid feedback category'),
  
  handleValidationErrors
];

// Validate analytics query
const validateAnalyticsQuery = [
  query('timeframe')
    .optional()
    .isIn(['7d', '14d', '30d', '90d'])
    .withMessage('Invalid analytics timeframe'),
  
  query('includeTopics')
    .optional()
    .isBoolean()
    .withMessage('Include topics must be a boolean'),
  
  query('includeSentiment')
    .optional()
    .isBoolean()
    .withMessage('Include sentiment must be a boolean'),
  
  handleValidationErrors
];

// Validate export format
const validateExportFormat = [
  query('format')
    .optional()
    .isIn(['json', 'csv', 'txt', 'pdf'])
    .withMessage('Invalid export format'),
  
  query('includeAnalysis')
    .optional()
    .isBoolean()
    .withMessage('Include analysis must be a boolean'),
  
  query('dateRange')
    .optional()
    .isIn(['all', '7d', '30d', '90d'])
    .withMessage('Invalid date range'),
  
  handleValidationErrors
];

// Validate batch message processing
const validateBatchMessages = [
  body('messages')
    .isArray({ min: 1, max: 10 })
    .withMessage('Messages array must contain 1-10 messages'),
  
  body('messages.*.message')
    .isString()
    .isLength({ min: 1, max: 1000 })
    .withMessage('Each message must be 1-1000 characters'),
  
  body('messages.*.conversationId')
    .optional()
    .isUUID()
    .withMessage('Invalid conversation ID format'),
  
  handleValidationErrors
];

// Validate chatbot configuration
const validateChatbotConfig = [
  body('responseSpeed')
    .optional()
    .isIn(['fast', 'normal', 'detailed'])
    .withMessage('Invalid response speed setting'),
  
  body('medicalAdviceLevel')
    .optional()
    .isIn(['basic', 'informational', 'none'])
    .withMessage('Invalid medical advice level'),
  
  body('dataPrivacy')
    .optional()
    .isBoolean()
    .withMessage('Data privacy must be a boolean'),
  
  body('emergencyContacts')
    .optional()
    .isArray({ max: 3 })
    .withMessage('Maximum 3 emergency contacts allowed'),
  
  handleValidationErrors
];

// Validate webhook configuration for chatbot
const validateWebhookConfig = [
  body('url')
    .isURL()
    .withMessage('Valid webhook URL is required'),
  
  body('events')
    .isArray({ min: 1 })
    .withMessage('At least one event type is required'),
  
  body('events.*')
    .isIn([
      'message_sent', 'message_received', 'conversation_started',
      'conversation_ended', 'emergency_detected', 'high_priority_alert'
    ])
    .withMessage('Invalid webhook event type'),
  
  body('secret')
    .optional()
    .isLength({ min: 8, max: 64 })
    .withMessage('Webhook secret must be 8-64 characters'),
  
  handleValidationErrors
];

module.exports = {
  validateMessage,
  validateConversationId,
  validateMessageId,
  validatePagination,
  validateNewConversation,
  validateConversationSettings,
  validateHealthInsightsQuery,
  validateHealthQuestion,
  validateRecommendationsQuery,
  validateHealthSummaryQuery,
  validateEmergencyCheck,
  validateRating,
  validateAnalyticsQuery,
  validateExportFormat,
  validateBatchMessages,
  validateChatbotConfig,
  validateWebhookConfig
};