const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true
  },
  sender: {
    type: String,
    enum: ['user', 'bot'],
    required: true
  },
  content: {
    type: String,
    required: true,
    maxlength: 2000
  },
  timestamp: {
    type: Date,
    default: Date.now,
    required: true
  },
  type: {
    type: String,
    enum: [
      'text', 'greeting', 'goodbye', 'health_data', 'data_summary', 
      'health_advice', 'emergency', 'device_status', 'trend_analysis',
      'medication', 'exercise', 'sleep', 'diet', 'general', 'error'
    ],
    default: 'text'
  },
  analysis: {
    intent: String,
    entities: [{
      type: String,
      value: mongoose.Schema.Types.Mixed,
      confidence: Number
    }],
    sentiment: {
      type: String,
      enum: ['very_positive', 'positive', 'neutral', 'negative', 'very_negative'],
      default: 'neutral'
    },
    urgency: {
      type: String,
      enum: ['normal', 'medium', 'high'],
      default: 'normal'
    },
    topics: [String],
    confidence: {
      type: Number,
      min: 0,
      max: 1
    }
  },
  data: mongoose.Schema.Types.Mixed,
  suggestions: [String],
  rating: {
    score: {
      type: Number,
      min: 1,
      max: 5
    },
    feedback: String,
    ratedAt: Date
  },
  metadata: {
    processingTime: Number,
    version: String,
    flags: [String]
  }
}, {
  _id: false
});

const conversationSchema = new mongoose.Schema({
  conversationId: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  topic: {
    type: String,
    default: 'Health Chat',
    maxlength: 100
  },
  messages: [messageSchema],
  startedAt: {
    type: Date,
    default: Date.now,
    required: true
  },
  lastMessageAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  status: {
    type: String,
    enum: ['active', 'archived', 'deleted'],
    default: 'active'
  },
  settings: {
    notifications: {
      type: Boolean,
      default: true
    },
    autoInsights: {
      type: Boolean,
      default: true
    },
    personalityType: {
      type: String,
      enum: ['professional', 'friendly', 'encouraging', 'detailed'],
      default: 'friendly'
    },
    language: {
      type: String,
      default: 'en'
    },
    timezone: String
  },
  analytics: {
    totalMessages: {
      type: Number,
      default: 0
    },
    userMessages: {
      type: Number,
      default: 0
    },
    botMessages: {
      type: Number,
      default: 0
    },
    averageResponseTime: Number,
    topIntents: [{
      intent: String,
      count: Number
    }],
    satisfaction: {
      averageRating: Number,
      totalRatings: Number,
      lastRatingAt: Date
    },
    lastActive: Date
  },
  tags: [String],
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'urgent'],
    default: 'normal'
  }
}, {
  timestamps: true,
  collection: 'conversations'
});

// Indexes for efficient queries
conversationSchema.index({ userId: 1, lastMessageAt: -1 });
conversationSchema.index({ userId: 1, status: 1 });
conversationSchema.index({ conversationId: 1, userId: 1 });
conversationSchema.index({ 'messages.timestamp': -1 });

// Virtual for conversation duration
conversationSchema.virtual('duration').get(function() {
  if (this.messages.length < 2) return 0;
  const firstMessage = this.messages[0].timestamp;
  const lastMessage = this.messages[this.messages.length - 1].timestamp;
  return lastMessage.getTime() - firstMessage.getTime();
});

// Method to add message and update analytics
conversationSchema.methods.addMessage = function(message) {
  this.messages.push(message);
  this.lastMessageAt = new Date();
  
  // Update analytics
  this.analytics.totalMessages += 1;
  if (message.sender === 'user') {
    this.analytics.userMessages += 1;
  } else {
    this.analytics.botMessages += 1;
  }
  
  // Update intent tracking
  if (message.analysis && message.analysis.intent) {
    const intentIndex = this.analytics.topIntents.findIndex(
      item => item.intent === message.analysis.intent
    );
    
    if (intentIndex >= 0) {
      this.analytics.topIntents[intentIndex].count += 1;
    } else {
      this.analytics.topIntents.push({
        intent: message.analysis.intent,
        count: 1
      });
    }
    
    // Keep only top 10 intents
    this.analytics.topIntents.sort((a, b) => b.count - a.count);
    this.analytics.topIntents = this.analytics.topIntents.slice(0, 10);
  }
  
  this.analytics.lastActive = new Date();
};

// Method to rate a message
conversationSchema.methods.rateMessage = function(messageId, rating, feedback) {
  const message = this.messages.find(msg => msg.id === messageId);
  if (message && message.sender === 'bot') {
    message.rating = {
      score: rating,
      feedback: feedback,
      ratedAt: new Date()
    };
    
    // Update overall satisfaction analytics
    const ratings = this.messages
      .filter(msg => msg.rating && msg.rating.score)
      .map(msg => msg.rating.score);
    
    if (ratings.length > 0) {
      this.analytics.satisfaction.averageRating = 
        ratings.reduce((sum, score) => sum + score, 0) / ratings.length;
      this.analytics.satisfaction.totalRatings = ratings.length;
      this.analytics.satisfaction.lastRatingAt = new Date();
    }
  }
};

// Method to get conversation summary
conversationSchema.methods.getSummary = function() {
  return {
    conversationId: this.conversationId,
    topic: this.topic,
    messageCount: this.messages.length,
    duration: this.duration,
    startedAt: this.startedAt,
    lastMessageAt: this.lastMessageAt,
    status: this.status,
    analytics: this.analytics
  };
};

// Static method to get user's conversation stats
conversationSchema.statics.getUserStats = function(userId) {
  return this.aggregate([
    { $match: { userId: mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: null,
        totalConversations: { $sum: 1 },
        totalMessages: { $sum: '$analytics.totalMessages' },
        averageSatisfaction: { $avg: '$analytics.satisfaction.averageRating' },
        lastActive: { $max: '$lastMessageAt' }
      }
    }
  ]);
};

// Static method to get trending topics
conversationSchema.statics.getTrendingTopics = function(timeframe = 7) {
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - timeframe);
  
  return this.aggregate([
    { $match: { lastMessageAt: { $gte: startDate } } },
    { $unwind: '$analytics.topIntents' },
    {
      $group: {
        _id: '$analytics.topIntents.intent',
        totalCount: { $sum: '$analytics.topIntents.count' },
        conversations: { $sum: 1 }
      }
    },
    { $sort: { totalCount: -1 } },
    { $limit: 10 }
  ]);
};

// Pre-save middleware to update analytics
conversationSchema.pre('save', function(next) {
  if (this.isModified('messages')) {
    this.analytics.totalMessages = this.messages.length;
    this.analytics.userMessages = this.messages.filter(m => m.sender === 'user').length;
    this.analytics.botMessages = this.messages.filter(m => m.sender === 'bot').length;
  }
  next();
});

// TTL index to automatically archive old conversations (optional)
conversationSchema.index(
  { lastMessageAt: 1 }, 
  { expireAfterSeconds: 365 * 24 * 60 * 60 } // 1 year
);

module.exports = mongoose.model('Conversation', conversationSchema);