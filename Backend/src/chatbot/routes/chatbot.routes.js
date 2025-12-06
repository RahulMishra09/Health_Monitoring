const express = require('express');
const { protect } = require('../../middleware/auth.middleware');
const { chatbotLimiter } = require('../../middleware/rateLimiter.middleware');
const chatbotController = require('../controllers/chatbot.controller');
const chatbotValidation = require('../validations/chatbot.validation');

const router = express.Router();

// Apply authentication to all chatbot routes
router.use(protect);

// Core chatbot conversation routes
router.post('/message', 
  chatbotLimiter,
  chatbotValidation.validateMessage,
  chatbotController.sendMessage
);

router.get('/conversations', 
  chatbotValidation.validatePagination,
  chatbotController.getUserConversations
);

router.post('/conversations', 
  chatbotValidation.validateNewConversation,
  chatbotController.startNewConversation
);

router.get('/conversations/:conversationId/history', 
  chatbotValidation.validateConversationId,
  chatbotValidation.validatePagination,
  chatbotController.getConversationHistory
);

router.put('/conversations/:conversationId/settings',
  chatbotValidation.validateConversationId,
  chatbotValidation.validateConversationSettings,
  chatbotController.updateConversationSettings
);

router.delete('/conversations/:conversationId',
  chatbotValidation.validateConversationId,
  chatbotController.deleteConversation
);

// Health-specific chatbot features
router.get('/health/insights',
  chatbotValidation.validateHealthInsightsQuery,
  chatbotController.getHealthInsights
);

router.post('/health/question',
  chatbotLimiter,
  chatbotValidation.validateHealthQuestion,
  chatbotController.askHealthQuestion
);

router.get('/health/recommendations',
  chatbotValidation.validateRecommendationsQuery,
  chatbotController.getHealthRecommendations
);

router.get('/health/summary',
  chatbotValidation.validateHealthSummaryQuery,
  chatbotController.getConversationalHealthSummary
);

// Emergency and urgent health queries
router.post('/emergency',
  chatbotValidation.validateEmergencyCheck,
  chatbotController.emergencyHealthCheck
);

// Chatbot status and capabilities
router.get('/status',
  chatbotController.getChatbotStatus
);

// Feedback and rating routes
router.post('/messages/:messageId/rate',
  chatbotValidation.validateMessageId,
  chatbotValidation.validateRating,
  chatbotController.rateResponse
);

// Analytics and export routes
router.get('/analytics',
  chatbotValidation.validateAnalyticsQuery,
  chatbotController.getConversationAnalytics
);

router.get('/conversations/:conversationId/export',
  chatbotValidation.validateConversationId,
  chatbotValidation.validateExportFormat,
  chatbotController.exportConversation
);

// WebSocket endpoint for real-time chat (handled by socket.io)
// This is just for documentation - actual WebSocket handling is in socketHandler.js
router.get('/websocket-info', (req, res) => {
  res.json({
    success: true,
    message: 'WebSocket chatbot available at /chatbot namespace',
    endpoints: {
      connection: 'ws://localhost:3000/chatbot',
      events: {
        send_message: 'Send a message to the chatbot',
        receive_message: 'Receive chatbot response',
        typing_indicator: 'Show typing status',
        conversation_update: 'Real-time conversation updates'
      }
    },
    authentication: 'Required - include JWT token in connection handshake'
  });
});

module.exports = router;