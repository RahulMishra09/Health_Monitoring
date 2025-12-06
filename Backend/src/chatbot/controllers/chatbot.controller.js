const { APIError, asyncHandler } = require('../../middleware/error.middleware');
const chatbotService = require('../services/chatbot.service');
const logger = require('../../utils/logger');

// Send message to chatbot
const sendMessage = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { message, conversationId, context } = req.body;

  if (!message || message.trim().length === 0) {
    throw new APIError('Message is required', 400);
  }

  if (message.length > 1000) {
    throw new APIError('Message too long (max 1000 characters)', 400);
  }

  // Process the message through chatbot service
  const response = await chatbotService.processMessage({
    userId,
    message: message.trim(),
    conversationId,
    context
  });

  res.json({
    success: true,
    data: response
  });

  logger.info(`Chatbot message processed for user ${userId}`, {
    messageLength: message.length,
    conversationId: response.conversationId,
    responseType: response.type
  });
});

// Get conversation history
const getConversationHistory = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { conversationId } = req.params;
  const { limit = 50, offset = 0 } = req.query;

  const history = await chatbotService.getConversationHistory(
    userId,
    conversationId,
    parseInt(limit),
    parseInt(offset)
  );

  res.json({
    success: true,
    data: history
  });
});

// Get user's conversations
const getUserConversations = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { limit = 20, offset = 0, includeArchived = false } = req.query;

  const conversations = await chatbotService.getUserConversations(userId, {
    limit: parseInt(limit),
    offset: parseInt(offset),
    includeArchived: includeArchived === 'true'
  });

  res.json({
    success: true,
    data: conversations
  });
});

// Start a new conversation
const startNewConversation = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { topic, initialMessage } = req.body;

  const conversation = await chatbotService.createNewConversation(userId, {
    topic: topic || 'Health Chat',
    initialMessage
  });

  res.status(201).json({
    success: true,
    data: conversation
  });

  logger.info(`New conversation started for user ${userId}`, {
    conversationId: conversation.conversationId,
    topic: conversation.topic
  });
});

// Update conversation settings
const updateConversationSettings = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { conversationId } = req.params;
  const settings = req.body;

  const updatedSettings = await chatbotService.updateConversationSettings(
    userId,
    conversationId,
    settings
  );

  res.json({
    success: true,
    data: updatedSettings
  });
});

// Delete conversation
const deleteConversation = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { conversationId } = req.params;

  await chatbotService.deleteConversation(userId, conversationId);

  res.json({
    success: true,
    message: 'Conversation deleted successfully'
  });

  logger.info(`Conversation deleted: ${conversationId} by user ${userId}`);
});

// Get health insights
const getHealthInsights = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = '7d', type = 'comprehensive', includeRecommendations = true } = req.query;

  const insights = await chatbotService.getHealthInsights(userId, {
    timeframe,
    type,
    includeRecommendations: includeRecommendations === 'true'
  });

  res.json({
    success: true,
    data: insights
  });
});

// Ask health question
const askHealthQuestion = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { question, metric, timeframe, urgency } = req.body;

  const answer = await chatbotService.askHealthQuestion(userId, {
    question,
    metric,
    timeframe,
    urgency
  });

  res.json({
    success: true,
    data: answer
  });

  logger.info(`Health question asked by user ${userId}`, {
    questionLength: question.length,
    metric,
    urgency
  });
});

// Get health recommendations
const getHealthRecommendations = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { category, priority = 'all', personalized = true } = req.query;

  const recommendations = await chatbotService.getHealthRecommendations(userId, {
    category,
    priority,
    personalized: personalized === 'true'
  });

  res.json({
    success: true,
    data: recommendations
  });
});

// Get conversational health summary
const getConversationalHealthSummary = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = '24h', format = 'friendly', includeRecommendations = true } = req.query;

  const summary = await chatbotService.getConversationalHealthSummary(userId, {
    timeframe,
    format,
    includeRecommendations: includeRecommendations === 'true'
  });

  res.json({
    success: true,
    data: summary
  });
});

// Emergency health check
const emergencyHealthCheck = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { symptoms, severity, duration, location } = req.body;

  const emergencyResponse = await chatbotService.handleEmergency(userId, {
    symptoms,
    severity,
    duration,
    location
  });

  res.json({
    success: true,
    data: emergencyResponse
  });

  logger.warn(`Emergency health check for user ${userId}`, {
    symptoms: symptoms.length,
    severity,
    responseLevel: emergencyResponse.urgency
  });
});

// Get chatbot status and capabilities
const getChatbotStatus = asyncHandler(async (req, res) => {
  const status = await chatbotService.getChatbotStatus();

  res.json({
    success: true,
    data: status
  });
});

// Rate a chatbot response
const rateResponse = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { messageId } = req.params;
  const { rating, feedback, category } = req.body;

  const result = await chatbotService.rateResponse(userId, messageId, {
    rating,
    feedback,
    category
  });

  res.json({
    success: true,
    data: result
  });

  logger.info(`Response rated by user ${userId}`, {
    messageId,
    rating,
    category
  });
});

// Get conversation analytics
const getConversationAnalytics = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { timeframe = '30d', includeTopics = true, includeSentiment = true } = req.query;

  const analytics = await chatbotService.getConversationAnalytics(userId, {
    timeframe,
    includeTopics: includeTopics === 'true',
    includeSentiment: includeSentiment === 'true'
  });

  res.json({
    success: true,
    data: analytics
  });
});

// Export conversation
const exportConversation = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { conversationId } = req.params;
  const { format = 'json', includeAnalysis = false, dateRange = 'all' } = req.query;

  const exportData = await chatbotService.exportConversation(userId, conversationId, {
    format,
    includeAnalysis: includeAnalysis === 'true',
    dateRange
  });

  res.setHeader('Content-Type', exportData.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${exportData.filename}"`);
  res.send(exportData.data);

  logger.info(`Conversation exported by user ${userId}`, {
    conversationId,
    format,
    filename: exportData.filename
  });
});

// Batch process messages (for bulk operations)
const processBatchMessages = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { messages } = req.body;

  const results = await chatbotService.processBatchMessages(userId, messages);

  res.json({
    success: true,
    data: results
  });

  logger.info(`Batch messages processed for user ${userId}`, {
    messageCount: messages.length,
    successCount: results.successful.length,
    errorCount: results.errors.length
  });
});

// Update chatbot configuration
const updateChatbotConfig = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const config = req.body;

  const updatedConfig = await chatbotService.updateChatbotConfig(userId, config);

  res.json({
    success: true,
    data: updatedConfig
  });

  logger.info(`Chatbot config updated for user ${userId}`);
});

// Configure webhooks for chatbot events
const configureWebhook = asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { url, events, secret } = req.body;

  const webhookConfig = await chatbotService.configureWebhook(userId, {
    url,
    events,
    secret
  });

  res.json({
    success: true,
    data: webhookConfig
  });

  logger.info(`Webhook configured for user ${userId}`, {
    url,
    events: events.length
  });
});

module.exports = {
  sendMessage,
  getConversationHistory,
  getUserConversations,
  startNewConversation,
  updateConversationSettings,
  deleteConversation,
  getHealthInsights,
  askHealthQuestion,
  getHealthRecommendations,
  getConversationalHealthSummary,
  emergencyHealthCheck,
  getChatbotStatus,
  rateResponse,
  getConversationAnalytics,
  exportConversation,
  processBatchMessages,
  updateChatbotConfig,
  configureWebhook
};