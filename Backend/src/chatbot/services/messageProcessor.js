const logger = require('../../utils/logger');
const intentAnalyzer = require('./intentAnalyzer');
const responseGenerator = require('./responseGenerator');
const conversationManager = require('./conversationManager');
const { v4: uuidv4 } = require('uuid');

class MessageProcessor {
  
  // Main method to process incoming messages
  async processMessage({ userId, message, conversationId, context }) {
    try {
      // Get or create conversation
      let conversation = conversationId 
        ? await conversationManager.getConversation(userId, conversationId)
        : await conversationManager.createNewConversation({ 
            userId, 
            topic: 'General Health Chat' 
          });

      // Analyze message intent and extract information
      const messageAnalysis = await intentAnalyzer.analyzeMessage(message, context);
      
      // Store user message in conversation
      const userMessage = this.createUserMessage(message, messageAnalysis);
      conversation.messages.push(userMessage);

      // Generate appropriate bot response
      const botResponse = await responseGenerator.generateResponse(
        userId, 
        messageAnalysis, 
        conversation
      );

      // Store bot response in conversation
      const botMessage = this.createBotMessage(botResponse);
      conversation.messages.push(botMessage);
      
      // Update conversation metadata
      conversation.lastMessageAt = new Date();
      await conversation.save();

      return {
        conversationId: conversation.conversationId,
        messageId: botMessage.id,
        response: botResponse.content,
        type: botResponse.type,
        data: botResponse.data,
        suggestions: botResponse.suggestions,
        timestamp: botMessage.timestamp
      };

    } catch (error) {
      logger.error('Error processing chatbot message:', error);
      return this.createErrorResponse();
    }
  }

  // Create user message object
  createUserMessage(message, analysis) {
    return {
      id: uuidv4(),
      sender: 'user',
      content: message,
      timestamp: new Date(),
      analysis: analysis
    };
  }

  // Create bot message object
  createBotMessage(response) {
    return {
      id: uuidv4(),
      sender: 'bot',
      content: response.content,
      timestamp: new Date(),
      type: response.type,
      data: response.data,
      suggestions: response.suggestions
    };
  }

  // Create error response
  createErrorResponse() {
    return {
      conversationId: null,
      messageId: uuidv4(),
      response: "I'm having trouble processing your request right now. Please try again or contact support if the issue persists.",
      type: 'error',
      data: null,
      suggestions: [
        'Try asking about your recent health data',
        'Ask for health tips',
        'Check device status'
      ],
      timestamp: new Date()
    };
  }

  // Process batch messages (for bulk processing)
  async processBatchMessages(userId, messages) {
    const results = [];
    
    for (const message of messages) {
      try {
        const result = await this.processMessage({
          userId,
          message: message.content,
          conversationId: message.conversationId,
          context: message.context
        });
        results.push(result);
      } catch (error) {
        logger.error(`Error processing batch message for user ${userId}:`, error);
        results.push(this.createErrorResponse());
      }
    }
    
    return results;
  }

  // Get processing statistics
  getProcessingStats() {
    return {
      processedMessages: this.processedCount || 0,
      errorCount: this.errorCount || 0,
      averageResponseTime: this.averageResponseTime || 0
    };
  }
}

module.exports = new MessageProcessor();