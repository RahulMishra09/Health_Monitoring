const messageProcessor = require('./messageProcessor');
const conversationManager = require('./conversationManager');
const healthDataService = require('./healthDataService');
const recommendationEngine = require('./recommendationEngine');
const emergencyHandler = require('./emergencyHandler');
const logger = require('../../utils/logger');

class ChatbotService {
  
  constructor() {
    this.isInitialized = false;
    this.version = '1.0.0';
    this.capabilities = [
      'health_monitoring',
      'emergency_detection',
      'personalized_recommendations',
      'conversation_management',
      'health_analytics',
      'real_time_insights'
    ];
  }

  // Initialize the chatbot service
  async initialize() {
    try {
      logger.info('Initializing Chatbot Service...');
      this.isInitialized = true;
      logger.info('Chatbot Service initialized successfully');
    } catch (error) {
      logger.error('Error initializing Chatbot Service:', error);
      throw error;
    }
  }

  // Main method to process incoming messages
  async processMessage(messageData) {
    try {
      const { userId, message, conversationId, context } = messageData;

      if (!this.isInitialized) {
        await this.initialize();
      }

      // Process the message through the message processor
      const response = await messageProcessor.processMessage({
        userId,
        message,
        conversationId,
        context
      });

      return response;

    } catch (error) {
      logger.error('Error processing chatbot message:', error);
      throw error;
    }
  }

  // Get conversation history
  async getConversationHistory(userId, conversationId, limit = 50, offset = 0) {
    try {
      return await conversationManager.getConversationHistory(userId, conversationId, {
        limit,
        offset,
        includeAnalysis: false
      });
    } catch (error) {
      logger.error('Error getting conversation history:', error);
      throw error;
    }
  }

  // Get user's conversations
  async getUserConversations(userId, options = {}) {
    try {
      return await conversationManager.getUserConversations(userId, options);
    } catch (error) {
      logger.error('Error getting user conversations:', error);
      throw error;
    }
  }

  // Create new conversation
  async createNewConversation(userId, options = {}) {
    try {
      return await conversationManager.createNewConversation(userId, options);
    } catch (error) {
      logger.error('Error creating new conversation:', error);
      throw error;
    }
  }

  // Update conversation settings
  async updateConversationSettings(userId, conversationId, settings) {
    try {
      return await conversationManager.updateConversationSettings(userId, conversationId, settings);
    } catch (error) {
      logger.error('Error updating conversation settings:', error);
      throw error;
    }
  }

  // Delete conversation
  async deleteConversation(userId, conversationId) {
    try {
      return await conversationManager.deleteConversation(userId, conversationId);
    } catch (error) {
      logger.error('Error deleting conversation:', error);
      throw error;
    }
  }

  // Get health insights
  async getHealthInsights(userId, options = {}) {
    try {
      const { timeframe = '7d', type = 'comprehensive', includeRecommendations = true } = options;

      // Get health analytics
      const analytics = await healthDataService.getHealthAnalytics(userId, timeframe);
      if (!analytics) {
        return {
          success: false,
          message: 'No health data available for the specified timeframe',
          data: null
        };
      }

      // Get personalized recommendations if requested
      let recommendations = [];
      if (includeRecommendations) {
        recommendations = await recommendationEngine.generateRecommendations(userId, {
          category: type === 'comprehensive' ? null : type,
          limit: 5
        });
      }

      return {
        success: true,
        data: {
          analytics,
          recommendations,
          timeframe,
          type,
          generatedAt: new Date()
        }
      };

    } catch (error) {
      logger.error('Error getting health insights:', error);
      throw error;
    }
  }

  // Ask health question
  async askHealthQuestion(userId, questionData) {
    try {
      const { question, metric, timeframe, urgency } = questionData;

      // Create a temporary conversation context for the question
      const context = {
        type: 'health_question',
        metric,
        timeframe,
        urgency
      };

      // Process as a regular message but with special context
      const response = await this.processMessage({
        userId,
        message: question,
        conversationId: null, // Will create new or use existing
        context
      });

      return response;

    } catch (error) {
      logger.error('Error processing health question:', error);
      throw error;
    }
  }

  // Get health recommendations
  async getHealthRecommendations(userId, options = {}) {
    try {
      const recommendations = await recommendationEngine.generateRecommendations(userId, options);
      
      return {
        success: true,
        data: {
          recommendations,
          options,
          generatedAt: new Date()
        }
      };

    } catch (error) {
      logger.error('Error getting health recommendations:', error);
      throw error;
    }
  }

  // Get conversational health summary
  async getConversationalHealthSummary(userId, options = {}) {
    try {
      const { timeframe = '24h', format = 'friendly', includeRecommendations = true } = options;

      // Get health data and analytics
      const [recentMetrics, analytics] = await Promise.all([
        healthDataService.getRecentMetrics(userId),
        healthDataService.getHealthAnalytics(userId, timeframe)
      ]);

      if (!recentMetrics && !analytics) {
        return {
          success: false,
          message: 'No health data available to generate a summary',
          data: null
        };
      }

      // Generate conversational summary based on format
      let summary = '';
      switch (format) {
        case 'friendly':
          summary = await this.generateFriendlySummary(recentMetrics, analytics, timeframe);
          break;
        case 'detailed':
          summary = await this.generateDetailedSummary(recentMetrics, analytics, timeframe);
          break;
        case 'clinical':
          summary = await this.generateClinicalSummary(recentMetrics, analytics, timeframe);
          break;
        case 'simple':
          summary = await this.generateSimpleSummary(recentMetrics, analytics, timeframe);
          break;
        default:
          summary = await this.generateFriendlySummary(recentMetrics, analytics, timeframe);
      }

      // Get recommendations if requested
      let recommendations = [];
      if (includeRecommendations) {
        recommendations = await recommendationEngine.generateRecommendations(userId, { limit: 3 });
      }

      return {
        success: true,
        data: {
          summary,
          format,
          timeframe,
          recommendations,
          generatedAt: new Date()
        }
      };

    } catch (error) {
      logger.error('Error getting conversational health summary:', error);
      throw error;
    }
  }

  // Handle emergency situations
  async handleEmergency(userId, emergencyData) {
    try {
      const { symptoms, severity, duration, location } = emergencyData;

      // Create emergency analysis object
      const emergencyAnalysis = {
        originalMessage: `Emergency: ${symptoms.join(', ')}`,
        urgency: 'high',
        intent: 'emergency',
        entities: symptoms.map(symptom => ({
          type: 'symptom',
          value: symptom,
          confidence: 0.9
        })),
        severity,
        duration,
        location
      };

      // Process through emergency handler
      const response = await emergencyHandler.handleEmergency(userId, emergencyAnalysis);

      return {
        success: true,
        data: response
      };

    } catch (error) {
      logger.error('Error handling emergency:', error);
      throw error;
    }
  }

  // Get chatbot status
  async getChatbotStatus() {
    try {
      return {
        success: true,
        data: {
          version: this.version,
          isInitialized: this.isInitialized,
          capabilities: this.capabilities,
          status: 'active',
          uptime: process.uptime(),
          lastUpdated: new Date()
        }
      };
    } catch (error) {
      logger.error('Error getting chatbot status:', error);
      throw error;
    }
  }

  // Rate a response
  async rateResponse(userId, messageId, ratingData) {
    try {
      const { rating, feedback, category } = ratingData;

      // Find the conversation containing this message
      // This is a simplified implementation - in practice, you'd need to search conversations
      const result = await conversationManager.rateMessage(userId, null, messageId, rating, feedback);

      return {
        success: true,
        data: {
          messageId,
          rating,
          feedback,
          category,
          ratedAt: new Date()
        }
      };

    } catch (error) {
      logger.error('Error rating response:', error);
      throw error;
    }
  }

  // Get conversation analytics
  async getConversationAnalytics(userId, options = {}) {
    try {
      return await conversationManager.getConversationAnalytics(userId, options.timeframe);
    } catch (error) {
      logger.error('Error getting conversation analytics:', error);
      throw error;
    }
  }

  // Export conversation
  async exportConversation(userId, conversationId, options = {}) {
    try {
      return await conversationManager.exportConversation(userId, conversationId, options.format);
    } catch (error) {
      logger.error('Error exporting conversation:', error);
      throw error;
    }
  }

  // Process batch messages
  async processBatchMessages(userId, messages) {
    try {
      const results = {
        successful: [],
        errors: []
      };

      for (const messageData of messages) {
        try {
          const response = await this.processMessage({
            userId,
            message: messageData.message,
            conversationId: messageData.conversationId,
            context: messageData.context
          });
          results.successful.push({ messageData, response });
        } catch (error) {
          results.errors.push({ messageData, error: error.message });
        }
      }

      return results;

    } catch (error) {
      logger.error('Error processing batch messages:', error);
      throw error;
    }
  }

  // Update chatbot configuration
  async updateChatbotConfig(userId, config) {
    try {
      // This would typically update user-specific chatbot settings
      // For now, we'll return the config as confirmation
      return {
        success: true,
        data: {
          userId,
          config,
          updatedAt: new Date()
        }
      };
    } catch (error) {
      logger.error('Error updating chatbot config:', error);
      throw error;
    }
  }

  // Configure webhook
  async configureWebhook(userId, webhookData) {
    try {
      // This would typically set up webhook configurations
      // For now, we'll return the webhook data as confirmation
      return {
        success: true,
        data: {
          userId,
          webhook: webhookData,
          configuredAt: new Date()
        }
      };
    } catch (error) {
      logger.error('Error configuring webhook:', error);
      throw error;
    }
  }

  // Helper methods for generating different summary formats
  async generateFriendlySummary(recentMetrics, analytics, timeframe) {
    let summary = `👋 Here's a friendly summary of your health over the past ${timeframe}:\n\n`;
    
    if (recentMetrics?.heartRate) {
      summary += `❤️ Your heart rate is looking good at ${recentMetrics.heartRate.bpm} BPM! `;
    }
    
    if (analytics?.steps?.total) {
      summary += `👟 You've been active with ${analytics.steps.total.toLocaleString()} total steps. `;
    }
    
    summary += `\n\nKeep up the great work with your health monitoring! 🌟`;
    return summary;
  }

  async generateDetailedSummary(recentMetrics, analytics, timeframe) {
    let summary = `📊 Detailed Health Summary (${timeframe}):\n\n`;
    
    if (recentMetrics?.heartRate) {
      summary += `Heart Rate: ${recentMetrics.heartRate.bpm} BPM (Recent reading)\n`;
    }
    
    if (analytics?.heartRate) {
      summary += `Heart Rate Analytics: Avg ${Math.round(analytics.heartRate.average)} BPM, Range ${analytics.heartRate.min}-${analytics.heartRate.max} BPM\n`;
    }
    
    if (analytics?.steps) {
      summary += `Activity: ${analytics.steps.total.toLocaleString()} total steps, ${Math.round(analytics.steps.average)} daily average\n`;
    }
    
    summary += `\nData Quality: ${analytics?.dataQuality || 'N/A'}% complete`;
    return summary;
  }

  async generateClinicalSummary(recentMetrics, analytics, timeframe) {
    let summary = `Clinical Summary (${timeframe}):\n\n`;
    
    if (recentMetrics?.heartRate) {
      summary += `HR: ${recentMetrics.heartRate.bpm} bpm\n`;
    }
    
    if (recentMetrics?.bloodOxygen) {
      summary += `SpO2: ${recentMetrics.bloodOxygen.spo2}%\n`;
    }
    
    if (recentMetrics?.temperature) {
      summary += `Temp: ${recentMetrics.temperature.body}°C\n`;
    }
    
    summary += `\nData points: ${analytics?.dataPoints || 0}`;
    return summary;
  }

  async generateSimpleSummary(recentMetrics, analytics, timeframe) {
    let summary = `Health Status: `;
    
    if (recentMetrics?.heartRate) {
      const hr = recentMetrics.heartRate.bpm;
      if (hr >= 60 && hr <= 100) {
        summary += `Heart rate normal ✅ `;
      } else {
        summary += `Heart rate needs attention ⚠️ `;
      }
    }
    
    if (analytics?.steps?.total > 8000) {
      summary += `Activity good ✅`;
    } else if (analytics?.steps?.total > 0) {
      summary += `Activity could improve 📈`;
    }
    
    return summary || 'No recent data available';
  }
}

module.exports = new ChatbotService();