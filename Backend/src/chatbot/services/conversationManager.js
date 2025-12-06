const { v4: uuidv4 } = require('uuid');
const Conversation = require('../models/Conversation');
const logger = require('../../utils/logger');

class ConversationManager {
  
  constructor() {
    this.activeConversations = new Map(); // In-memory cache for active conversations
    this.conversationTimeouts = new Map(); // Track conversation timeouts
    this.defaultTimeout = 30 * 60 * 1000; // 30 minutes
  }

  // Create a new conversation
  async createNewConversation(userId, options = {}) {
    try {
      const {
        topic = 'Health Chat',
        initialMessage = null,
        settings = {}
      } = options;

      const conversationId = uuidv4();
      
      const conversationData = {
        conversationId,
        userId,
        topic,
        messages: [],
        settings: {
          notifications: true,
          autoInsights: true,
          personalityType: 'friendly',
          language: 'en',
          ...settings
        },
        analytics: {
          totalMessages: 0,
          userMessages: 0,
          botMessages: 0,
          topIntents: [],
          satisfaction: {
            averageRating: null,
            totalRatings: 0
          }
        }
      };

      // Add initial message if provided
      if (initialMessage) {
        const userMessage = this.createMessage({
          sender: 'user',
          content: initialMessage,
          type: 'text'
        });
        conversationData.messages.push(userMessage);
        conversationData.analytics.totalMessages = 1;
        conversationData.analytics.userMessages = 1;
      }

      // Save to database
      const conversation = new Conversation(conversationData);
      await conversation.save();

      // Cache in memory
      this.activeConversations.set(conversationId, conversation);
      this.setConversationTimeout(conversationId);

      logger.info(`New conversation created: ${conversationId} for user: ${userId}`);
      
      return conversation;

    } catch (error) {
      logger.error('Error creating new conversation:', error);
      throw error;
    }
  }

  // Get or create conversation
  async getOrCreateConversation(userId, conversationId = null) {
    try {
      if (conversationId) {
        return await this.getConversation(userId, conversationId);
      } else {
        // Get the most recent active conversation or create new one
        const recentConversation = await this.getRecentActiveConversation(userId);
        if (recentConversation) {
          return recentConversation;
        } else {
          return await this.createNewConversation(userId);
        }
      }
    } catch (error) {
      logger.error('Error getting or creating conversation:', error);
      throw error;
    }
  }

  // Get specific conversation
  async getConversation(userId, conversationId) {
    try {
      // Check cache first
      if (this.activeConversations.has(conversationId)) {
        const cachedConv = this.activeConversations.get(conversationId);
        if (cachedConv.userId.toString() === userId) {
          this.refreshConversationTimeout(conversationId);
          return cachedConv;
        }
      }

      // Load from database
      const conversation = await Conversation.findOne({
        conversationId,
        userId,
        status: { $ne: 'deleted' }
      });

      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Cache it
      this.activeConversations.set(conversationId, conversation);
      this.setConversationTimeout(conversationId);

      return conversation;

    } catch (error) {
      logger.error('Error getting conversation:', error);
      throw error;
    }
  }

  // Get recent active conversation
  async getRecentActiveConversation(userId) {
    try {
      const conversation = await Conversation.findOne({
        userId,
        status: 'active',
        lastMessageAt: {
          $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) // Within last 24 hours
        }
      }).sort({ lastMessageAt: -1 });

      return conversation;

    } catch (error) {
      logger.error('Error getting recent active conversation:', error);
      return null;
    }
  }

  // Add message to conversation
  async addMessage(conversationId, messageData) {
    try {
      const conversation = this.activeConversations.get(conversationId) ||
                          await Conversation.findOne({ conversationId });

      if (!conversation) {
        throw new Error('Conversation not found');
      }

      const message = this.createMessage(messageData);
      
      // Use the conversation's addMessage method which handles analytics
      conversation.addMessage(message);
      
      // Save to database
      await conversation.save();

      // Update cache
      this.activeConversations.set(conversationId, conversation);
      this.refreshConversationTimeout(conversationId);

      logger.debug(`Message added to conversation ${conversationId}: ${message.id}`);
      
      return message;

    } catch (error) {
      logger.error('Error adding message to conversation:', error);
      throw error;
    }
  }

  // Create message object
  createMessage(messageData) {
    const {
      sender,
      content,
      type = 'text',
      analysis = null,
      data = null,
      suggestions = []
    } = messageData;

    return {
      id: uuidv4(),
      sender,
      content,
      type,
      timestamp: new Date(),
      analysis,
      data,
      suggestions,
      metadata: {
        processingTime: null,
        version: '1.0.0',
        flags: []
      }
    };
  }

  // Get conversation history
  async getConversationHistory(userId, conversationId, options = {}) {
    try {
      const {
        limit = 50,
        offset = 0,
        includeAnalysis = false
      } = options;

      const conversation = await this.getConversation(userId, conversationId);
      
      if (!conversation) {
        return { messages: [], total: 0, hasMore: false };
      }

      const totalMessages = conversation.messages.length;
      const startIndex = Math.max(0, totalMessages - limit - offset);
      const endIndex = Math.max(0, totalMessages - offset);
      
      let messages = conversation.messages.slice(startIndex, endIndex);

      // Remove analysis data if not requested
      if (!includeAnalysis) {
        messages = messages.map(msg => ({
          id: msg.id,
          sender: msg.sender,
          content: msg.content,
          type: msg.type,
          timestamp: msg.timestamp,
          data: msg.data,
          suggestions: msg.suggestions,
          rating: msg.rating
        }));
      }

      return {
        messages,
        total: totalMessages,
        hasMore: startIndex > 0,
        conversationInfo: {
          conversationId: conversation.conversationId,
          topic: conversation.topic,
          startedAt: conversation.startedAt,
          lastMessageAt: conversation.lastMessageAt,
          settings: conversation.settings
        }
      };

    } catch (error) {
      logger.error('Error getting conversation history:', error);
      throw error;
    }
  }

  // Get user's conversations
  async getUserConversations(userId, options = {}) {
    try {
      const {
        limit = 20,
        offset = 0,
        status = 'active',
        includeArchived = false
      } = options;

      const filter = {
        userId,
        status: includeArchived ? { $in: ['active', 'archived'] } : status
      };

      const conversations = await Conversation.find(filter)
        .sort({ lastMessageAt: -1 })
        .skip(offset)
        .limit(limit)
        .select('conversationId topic lastMessageAt startedAt analytics.totalMessages status settings');

      const total = await Conversation.countDocuments(filter);

      return {
        conversations: conversations.map(conv => conv.getSummary()),
        total,
        hasMore: (offset + limit) < total
      };

    } catch (error) {
      logger.error('Error getting user conversations:', error);
      throw error;
    }
  }

  // Update conversation settings
  async updateConversationSettings(userId, conversationId, settings) {
    try {
      const conversation = await this.getConversation(userId, conversationId);
      
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Update settings
      conversation.settings = {
        ...conversation.settings,
        ...settings
      };

      await conversation.save();

      // Update cache
      this.activeConversations.set(conversationId, conversation);

      logger.info(`Conversation settings updated: ${conversationId}`);
      
      return conversation.settings;

    } catch (error) {
      logger.error('Error updating conversation settings:', error);
      throw error;
    }
  }

  // Rate a message
  async rateMessage(userId, conversationId, messageId, rating, feedback = null) {
    try {
      const conversation = await this.getConversation(userId, conversationId);
      
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      // Use the conversation's rateMessage method
      conversation.rateMessage(messageId, rating, feedback);
      
      await conversation.save();

      // Update cache
      this.activeConversations.set(conversationId, conversation);

      logger.info(`Message rated: ${messageId} - Rating: ${rating}`);
      
      return { success: true, rating, feedback };

    } catch (error) {
      logger.error('Error rating message:', error);
      throw error;
    }
  }

  // Archive conversation
  async archiveConversation(userId, conversationId) {
    try {
      const conversation = await this.getConversation(userId, conversationId);
      
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      conversation.status = 'archived';
      await conversation.save();

      // Remove from cache
      this.activeConversations.delete(conversationId);
      this.clearConversationTimeout(conversationId);

      logger.info(`Conversation archived: ${conversationId}`);
      
      return { success: true };

    } catch (error) {
      logger.error('Error archiving conversation:', error);
      throw error;
    }
  }

  // Delete conversation
  async deleteConversation(userId, conversationId) {
    try {
      const conversation = await this.getConversation(userId, conversationId);
      
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      conversation.status = 'deleted';
      await conversation.save();

      // Remove from cache
      this.activeConversations.delete(conversationId);
      this.clearConversationTimeout(conversationId);

      logger.info(`Conversation deleted: ${conversationId}`);
      
      return { success: true };

    } catch (error) {
      logger.error('Error deleting conversation:', error);
      throw error;
    }
  }

  // Get conversation analytics
  async getConversationAnalytics(userId, timeframe = '30d') {
    try {
      const daysBack = this.parseTimeframeToDays(timeframe);
      const cutoffDate = new Date(Date.now() - (daysBack * 24 * 60 * 60 * 1000));

      const analytics = await Conversation.aggregate([
        {
          $match: {
            userId: userId,
            lastMessageAt: { $gte: cutoffDate }
          }
        },
        {
          $group: {
            _id: null,
            totalConversations: { $sum: 1 },
            totalMessages: { $sum: '$analytics.totalMessages' },
            totalUserMessages: { $sum: '$analytics.userMessages' },
            totalBotMessages: { $sum: '$analytics.botMessages' },
            averageSatisfaction: { $avg: '$analytics.satisfaction.averageRating' },
            totalRatings: { $sum: '$analytics.satisfaction.totalRatings' }
          }
        }
      ]);

      // Get trending topics
      const trendingTopics = await Conversation.getTrendingTopics(daysBack);

      return {
        timeframe,
        summary: analytics[0] || {
          totalConversations: 0,
          totalMessages: 0,
          totalUserMessages: 0,
          totalBotMessages: 0,
          averageSatisfaction: null,
          totalRatings: 0
        },
        trendingTopics: trendingTopics.slice(0, 10)
      };

    } catch (error) {
      logger.error('Error getting conversation analytics:', error);
      throw error;
    }
  }

  // Export conversation
  async exportConversation(userId, conversationId, format = 'json') {
    try {
      const conversation = await this.getConversation(userId, conversationId);
      
      if (!conversation) {
        throw new Error('Conversation not found');
      }

      const exportData = {
        conversationId: conversation.conversationId,
        topic: conversation.topic,
        startedAt: conversation.startedAt,
        lastMessageAt: conversation.lastMessageAt,
        totalMessages: conversation.messages.length,
        messages: conversation.messages.map(msg => ({
          id: msg.id,
          sender: msg.sender,
          content: msg.content,
          type: msg.type,
          timestamp: msg.timestamp,
          rating: msg.rating
        })),
        analytics: conversation.analytics,
        exportedAt: new Date()
      };

      switch (format) {
        case 'json':
          return {
            data: JSON.stringify(exportData, null, 2),
            contentType: 'application/json',
            filename: `conversation_${conversationId}.json`
          };
        
        case 'csv':
          const csvData = this.convertToCSV(exportData.messages);
          return {
            data: csvData,
            contentType: 'text/csv',
            filename: `conversation_${conversationId}.csv`
          };
        
        case 'txt':
          const txtData = this.convertToText(exportData);
          return {
            data: txtData,
            contentType: 'text/plain',
            filename: `conversation_${conversationId}.txt`
          };
        
        default:
          throw new Error('Unsupported export format');
      }

    } catch (error) {
      logger.error('Error exporting conversation:', error);
      throw error;
    }
  }

  // Helper methods for timeout management
  setConversationTimeout(conversationId) {
    this.clearConversationTimeout(conversationId);
    
    const timeout = setTimeout(() => {
      this.activeConversations.delete(conversationId);
      this.conversationTimeouts.delete(conversationId);
      logger.debug(`Conversation ${conversationId} removed from cache due to timeout`);
    }, this.defaultTimeout);

    this.conversationTimeouts.set(conversationId, timeout);
  }

  refreshConversationTimeout(conversationId) {
    if (this.activeConversations.has(conversationId)) {
      this.setConversationTimeout(conversationId);
    }
  }

  clearConversationTimeout(conversationId) {
    const timeout = this.conversationTimeouts.get(conversationId);
    if (timeout) {
      clearTimeout(timeout);
      this.conversationTimeouts.delete(conversationId);
    }
  }

  // Helper methods for data conversion
  parseTimeframeToDays(timeframe) {
    const mapping = {
      '7d': 7,
      '14d': 14,
      '30d': 30,
      '90d': 90
    };
    return mapping[timeframe] || 30;
  }

  convertToCSV(messages) {
    const headers = ['Timestamp', 'Sender', 'Message', 'Type', 'Rating'];
    const rows = messages.map(msg => [
      msg.timestamp.toISOString(),
      msg.sender,
      `"${msg.content.replace(/"/g, '""')}"`, // Escape quotes
      msg.type,
      msg.rating?.score || ''
    ]);

    return [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
  }

  convertToText(exportData) {
    let text = `Conversation: ${exportData.topic}\n`;
    text += `Started: ${exportData.startedAt.toLocaleString()}\n`;
    text += `Last Message: ${exportData.lastMessageAt.toLocaleString()}\n`;
    text += `Total Messages: ${exportData.totalMessages}\n\n`;
    text += '--- CONVERSATION ---\n\n';

    exportData.messages.forEach(msg => {
      text += `[${msg.timestamp.toLocaleString()}] ${msg.sender.toUpperCase()}: ${msg.content}\n`;
      if (msg.rating?.score) {
        text += `   (Rating: ${msg.rating.score}/5)\n`;
      }
      text += '\n';
    });

    return text;
  }

  // Cleanup method for graceful shutdown
  async cleanup() {
    try {
      // Clear all timeouts
      for (const [conversationId, timeout] of this.conversationTimeouts) {
        clearTimeout(timeout);
      }
      
      this.conversationTimeouts.clear();
      this.activeConversations.clear();
      
      logger.info('ConversationManager cleanup completed');
    } catch (error) {
      logger.error('Error during ConversationManager cleanup:', error);
    }
  }
}

module.exports = new ConversationManager();