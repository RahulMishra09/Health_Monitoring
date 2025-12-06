// Chatbot Module Index
// This file provides easy access to all chatbot components

const chatbotService = require('./services/chatbot.service');
const chatbotController = require('./controllers/chatbot.controller');
const chatbotRoutes = require('./routes/chatbot.routes');
const chatbotValidation = require('./validations/chatbot.validation');
const Conversation = require('./models/Conversation');

// Services
const messageProcessor = require('./services/messageProcessor');
const conversationManager = require('./services/conversationManager');
const healthDataService = require('./services/healthDataService');
const emergencyHandler = require('./services/emergencyHandler');
const recommendationEngine = require('./services/recommendationEngine');
const responseGenerator = require('./services/responseGenerator');
const intentAnalyzer = require('./services/intentAnalyzer');

module.exports = {
  // Main components
  chatbotService,
  chatbotController,
  chatbotRoutes,
  chatbotValidation,
  
  // Models
  Conversation,
  
  // Core services
  messageProcessor,
  conversationManager,
  healthDataService,
  emergencyHandler,
  recommendationEngine,
  responseGenerator,
  intentAnalyzer,
  
  // Metadata
  version: '1.0.0',
  description: 'Health Monitoring Chatbot Module',
  capabilities: [
    'intelligent_conversations',
    'health_data_integration',
    'emergency_detection',
    'personalized_recommendations',
    'conversation_analytics',
    'real_time_insights'
  ]
};