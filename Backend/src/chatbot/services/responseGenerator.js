const healthDataService = require('./healthDataService');
const emergencyHandler = require('./emergencyHandler');
const recommendationEngine = require('./recommendationEngine');
const logger = require('../../utils/logger');

class ResponseGenerator {
  
  constructor() {
    this.responseTemplates = {
      greeting: [
        "Hello! 👋 I'm your health monitoring assistant. How can I help you today?",
        "Hi there! 😊 Ready to check on your health? What would you like to know?",
        "Good to see you! 🌟 I'm here to help with your health monitoring needs."
      ],
      goodbye: [
        "Take care! 👋 Remember to keep monitoring your health regularly.",
        "Goodbye! 🌟 Don't forget to stay hydrated and keep active!",
        "See you later! 💙 Keep up the great work with your health tracking!"
      ],
      no_data: [
        "I don't have any recent health data for you yet. Make sure your devices are connected! 📱",
        "It looks like you haven't collected any health data recently. Check your device status! 🔍",
        "No health data found. Let's make sure your monitoring devices are working properly! ⚙️"
      ],
      error: [
        "I'm having trouble understanding that. Could you rephrase your question? 🤔",
        "Sorry, I didn't quite get that. Try asking about your health data or device status! 💭",
        "Let me help you better - try asking about your recent health metrics! 📊"
      ]
    };
  }

  // Main method to generate responses based on intent
  async generateResponse(userId, messageAnalysis, conversation) {
    try {
      const { intent, urgency, sentiment, entities } = messageAnalysis;

      // Handle emergency situations first
      if (urgency === 'high' || intent === 'emergency') {
        return await emergencyHandler.handleEmergency(userId, messageAnalysis);
      }

      // Route to specific response handlers based on intent
      switch (intent) {
        case 'greeting':
          return await this.handleGreeting(userId, conversation);
        
        case 'goodbye':
          return this.handleGoodbye();
        
        case 'health_query':
          return await this.handleHealthQuery(userId, entities, messageAnalysis);
        
        case 'data_request':
          return await this.handleDataRequest(userId, entities, messageAnalysis);
        
        case 'advice_request':
          return await this.handleAdviceRequest(userId, sentiment, messageAnalysis);
        
        case 'trend_analysis':
          return await this.handleTrendAnalysis(userId, entities, messageAnalysis);
        
        case 'device_status':
          return await this.handleDeviceStatus(userId);
        
        case 'medication':
          return await this.handleMedicationQuery(userId, entities);
        
        case 'exercise':
          return await this.handleExerciseQuery(userId, entities);
        
        case 'sleep':
          return await this.handleSleepQuery(userId, entities);
        
        case 'diet':
          return await this.handleDietQuery(userId, entities);
        
        default:
          return await this.handleGeneralResponse(userId, messageAnalysis, conversation);
      }

    } catch (error) {
      logger.error('Error generating chatbot response:', error);
      return this.createErrorResponse();
    }
  }

  // Handle greeting messages
  async handleGreeting(userId, conversation) {
    const template = this.getRandomTemplate('greeting');
    
    // Personalize greeting based on user's recent activity
    const recentMetrics = await healthDataService.getRecentMetrics(userId);
    let personalizedGreeting = template;

    if (recentMetrics && recentMetrics.timestamp) {
      const timeSinceLastData = Date.now() - recentMetrics.timestamp.getTime();
      const hoursSince = timeSinceLastData / (1000 * 60 * 60);

      if (hoursSince < 1) {
        personalizedGreeting += "\n\nI see you have fresh health data! 📊 Would you like me to review it?";
      } else if (hoursSince < 24) {
        personalizedGreeting += "\n\nYour health data from today looks good! 👍 Anything specific you'd like to check?";
      }
    }

    return {
      content: personalizedGreeting,
      type: 'greeting',
      data: null,
      suggestions: [
        'Show my health data',
        'Check device status',
        'Give me health tips'
      ]
    };
  }

  // Handle goodbye messages
  handleGoodbye() {
    return {
      content: this.getRandomTemplate('goodbye'),
      type: 'goodbye',
      data: null,
      suggestions: []
    };
  }

  // Handle health data queries
  async handleHealthQuery(userId, entities, messageAnalysis) {
    try {
      const recentMetrics = await healthDataService.getRecentMetrics(userId);

      if (!recentMetrics) {
        return {
          content: this.getRandomTemplate('no_data'),
          type: 'no_data',
          data: null,
          suggestions: ['Check device connection', 'Setup guide', 'Contact support']
        };
      }

      // Filter requested metrics based on entities
      const requestedMetrics = this.filterRequestedMetrics(entities, recentMetrics);
      
      let responseContent = "📊 Here's your latest health information:\n\n";
      const healthData = {};

      // Build response for each available metric
      if (requestedMetrics.heartRate) {
        const hrData = requestedMetrics.heartRate;
        responseContent += `❤️ Heart Rate: ${hrData.bpm} BPM`;
        responseContent += this.getHealthAssessment('heartRate', hrData.bpm) + "\n";
        healthData.heartRate = hrData.bpm;
      }

      if (requestedMetrics.bloodOxygen) {
        const spo2Data = requestedMetrics.bloodOxygen;
        responseContent += `🫁 Blood Oxygen: ${spo2Data.spo2}%`;
        responseContent += this.getHealthAssessment('bloodOxygen', spo2Data.spo2) + "\n";
        healthData.bloodOxygen = spo2Data.spo2;
      }

      if (requestedMetrics.temperature) {
        const tempData = requestedMetrics.temperature;
        responseContent += `🌡️ Body Temperature: ${tempData.body}°C`;
        responseContent += this.getHealthAssessment('temperature', tempData.body) + "\n";
        healthData.temperature = tempData.body;
      }

      if (requestedMetrics.activity) {
        const activityData = requestedMetrics.activity;
        if (activityData.steps?.count) {
          responseContent += `👟 Steps Today: ${activityData.steps.count.toLocaleString()} steps\n`;
          healthData.steps = activityData.steps.count;
        }
      }

      responseContent += `\n📅 Last updated: ${this.formatTimeAgo(recentMetrics.timestamp)}`;

      return {
        content: responseContent,
        type: 'health_data',
        data: healthData,
        suggestions: this.generateHealthSuggestions(healthData)
      };

    } catch (error) {
      logger.error('Error handling health query:', error);
      throw error;
    }
  }

  // Handle data request (analytics/summaries)
  async handleDataRequest(userId, entities, messageAnalysis) {
    try {
      const timeframe = this.extractTimeframe(messageAnalysis) || '7d';
      const analytics = await healthDataService.getHealthAnalytics(userId, timeframe);

      if (!analytics || analytics.dataPoints === 0) {
        return {
          content: "I don't have enough data to generate a summary yet. Keep collecting health data to see meaningful insights! 📈",
          type: 'insufficient_data',
          data: null,
          suggestions: ['Check device status', 'Setup guide', 'Learn about metrics']
        };
      }

      let responseContent = `📊 Health Summary (${timeframe}):\n\n`;

      if (analytics.heartRate.average) {
        responseContent += `❤️ Heart Rate:\n`;
        responseContent += `   Average: ${Math.round(analytics.heartRate.average)} BPM\n`;
        responseContent += `   Range: ${analytics.heartRate.min} - ${analytics.heartRate.max} BPM\n\n`;
      }

      if (analytics.steps.total) {
        responseContent += `👟 Activity:\n`;
        responseContent += `   Total Steps: ${analytics.steps.total.toLocaleString()}\n`;
        responseContent += `   Daily Average: ${Math.round(analytics.steps.average)} steps\n\n`;
      }

      if (analytics.sleep?.averageDuration) {
        responseContent += `😴 Sleep: ${analytics.sleep.averageDuration} hours average\n\n`;
      }

      responseContent += `📈 Data Quality: ${analytics.dataQuality}% complete\n`;
      responseContent += `📊 Total Data Points: ${analytics.dataPoints}`;

      return {
        content: responseContent,
        type: 'data_summary',
        data: analytics,
        suggestions: [
          'Show detailed trends',
          'Compare with last period',
          'Get recommendations'
        ]
      };

    } catch (error) {
      logger.error('Error handling data request:', error);
      throw error;
    }
  }

  // Handle advice requests
  async handleAdviceRequest(userId, sentiment, messageAnalysis) {
    try {
      const recommendations = await recommendationEngine.generateRecommendations(
        userId, 
        { sentiment, context: messageAnalysis }
      );

      let responseContent = "💡 Here are some personalized health recommendations:\n\n";

      recommendations.slice(0, 4).forEach((rec, index) => {
        responseContent += `${index + 1}. **${rec.title}**\n`;
        responseContent += `   ${rec.description}\n`;
        if (rec.priority === 'high') {
          responseContent += `   ⚠️ High Priority\n`;
        }
        responseContent += '\n';
      });

      responseContent += "💬 *These are general recommendations. Consult healthcare professionals for medical advice.*";

      return {
        content: responseContent,
        type: 'health_advice',
        data: { recommendations },
        suggestions: [
          'Exercise tips',
          'Nutrition advice',
          'Sleep improvement'
        ]
      };

    } catch (error) {
      logger.error('Error handling advice request:', error);
      throw error;
    }
  }

  // Handle trend analysis requests
  async handleTrendAnalysis(userId, entities, messageAnalysis) {
    try {
      const timeframe = this.extractTimeframe(messageAnalysis) || '30d';
      const trends = await healthDataService.getTrends(userId, timeframe);

      if (!trends || Object.keys(trends).length === 0) {
        return {
          content: "I need more historical data to show you trends. Keep monitoring consistently for meaningful insights! 📈",
          type: 'insufficient_trend_data',
          data: null,
          suggestions: ['Check recent data', 'Set monitoring reminders', 'Device tips']
        };
      }

      let responseContent = `📈 Health Trends (${timeframe}):\n\n`;

      if (trends.heartRate) {
        const hrTrend = trends.heartRate;
        responseContent += `❤️ Heart Rate Trend: ${this.describeTrend(hrTrend.direction, hrTrend.change)}\n`;
        responseContent += `   Current Average: ${Math.round(hrTrend.current)} BPM\n`;
        responseContent += `   Previous Average: ${Math.round(hrTrend.previous)} BPM\n\n`;
      }

      if (trends.activity) {
        const actTrend = trends.activity;
        responseContent += `👟 Activity Trend: ${this.describeTrend(actTrend.direction, actTrend.change)}\n`;
        responseContent += `   Current Average: ${Math.round(actTrend.current)} steps/day\n\n`;
      }

      if (trends.sleep) {
        const sleepTrend = trends.sleep;
        responseContent += `😴 Sleep Trend: ${this.describeTrend(sleepTrend.direction, sleepTrend.change)}\n`;
        responseContent += `   Current Average: ${sleepTrend.current.toFixed(1)} hours\n\n`;
      }

      return {
        content: responseContent,
        type: 'trend_analysis',
        data: trends,
        suggestions: [
          'Detailed analysis',
          'Set improvement goals',
          'Compare with targets'
        ]
      };

    } catch (error) {
      logger.error('Error handling trend analysis:', error);
      throw error;
    }
  }

  // Handle device status queries
  async handleDeviceStatus(userId) {
    try {
      const deviceStatus = await healthDataService.getDeviceStatus(userId);

      if (!deviceStatus || deviceStatus.devices.length === 0) {
        return {
          content: "You don't have any health monitoring devices connected yet. Would you like help setting up a device? 📱",
          type: 'no_devices',
          data: null,
          suggestions: ['Device setup guide', 'Supported devices', 'Contact support']
        };
      }

      let responseContent = "📱 Device Status:\n\n";

      deviceStatus.devices.forEach(device => {
        responseContent += `**${device.name}** (${device.type})\n`;
        responseContent += `   Status: ${device.isOnline ? '🟢 Online' : '🔴 Offline'}\n`;
        
        if (device.lastSeen) {
          responseContent += `   Last seen: ${this.formatTimeAgo(device.lastSeen)}\n`;
        }
        
        if (device.batteryLevel !== undefined) {
          const batteryIcon = device.batteryLevel > 20 ? '🔋' : '🪫';
          responseContent += `   Battery: ${batteryIcon} ${device.batteryLevel}%\n`;
        }
        
        responseContent += '\n';
      });

      return {
        content: responseContent,
        type: 'device_status',
        data: deviceStatus,
        suggestions: [
          'Troubleshoot connection',
          'Battery optimization',
          'Calibrate sensors'
        ]
      };

    } catch (error) {
      logger.error('Error handling device status:', error);
      throw error;
    }
  }

  // Handle general/fallback responses
  async handleGeneralResponse(userId, messageAnalysis, conversation) {
    const templates = [
      "I'm here to help with your health monitoring! You can ask me about your health data, get recommendations, or check device status. What interests you? 🤔",
      "I can help you understand your health metrics, track trends, and provide wellness tips. What would you like to explore? 📊",
      "Let me assist you with your health journey! I can show data, analyze trends, or give personalized advice. What can I do for you? 💙"
    ];

    const suggestions = [
      'Show my health data',
      'Check device status',
      'Give me health tips',
      'Analyze my trends'
    ];

    // Add context-aware suggestions based on conversation history
    if (conversation.messages.length > 2) {
      suggestions.push('Continue our previous topic');
    }

    return {
      content: this.getRandomFromArray(templates),
      type: 'general',
      data: null,
      suggestions
    };
  }

  // Helper method to create error responses
  createErrorResponse() {
    return {
      content: this.getRandomTemplate('error'),
      type: 'error',
      data: null,
      suggestions: [
        'Try asking about your health data',
        'Check device status',
        'Ask for health tips'
      ]
    };
  }

  // Helper methods for response generation
  filterRequestedMetrics(entities, metrics) {
    const requested = {};
    const availableMetrics = ['heartRate', 'bloodOxygen', 'temperature', 'activity'];

    // If specific metrics are mentioned, filter to those
    const mentionedMetrics = entities
      .filter(entity => entity.type === 'health_metric')
      .map(entity => this.mapMetricName(entity.value));

    if (mentionedMetrics.length > 0) {
      mentionedMetrics.forEach(metric => {
        if (metrics[metric]) {
          requested[metric] = metrics[metric];
        }
      });
    } else {
      // If no specific metrics mentioned, return all available
      availableMetrics.forEach(metric => {
        if (metrics[metric]) {
          requested[metric] = metrics[metric];
        }
      });
    }

    return requested;
  }

  mapMetricName(entityValue) {
    const mapping = {
      'heart rate': 'heartRate',
      'pulse': 'heartRate',
      'blood pressure': 'bloodPressure',
      'oxygen': 'bloodOxygen',
      'temperature': 'temperature',
      'steps': 'activity'
    };
    return mapping[entityValue] || entityValue;
  }

  getHealthAssessment(metric, value) {
    const assessments = {
      heartRate: (bpm) => {
        if (bpm < 60) return " (Low - consult doctor if experiencing symptoms)";
        if (bpm > 100) return " (Elevated - consider rest and relaxation)";
        return " (Normal range ✅)";
      },
      bloodOxygen: (spo2) => {
        if (spo2 < 95) return " (Low - seek medical attention ⚠️)";
        if (spo2 >= 98) return " (Excellent ✅)";
        return " (Normal ✅)";
      },
      temperature: (temp) => {
        if (temp < 36) return " (Low - consider warming up)";
        if (temp > 37.5) return " (Elevated - monitor for fever ⚠️)";
        return " (Normal ✅)";
      }
    };

    return assessments[metric] ? assessments[metric](value) : "";
  }

  generateHealthSuggestions(healthData) {
    const suggestions = ['Show trends', 'Get recommendations'];
    
    if (healthData.heartRate && (healthData.heartRate > 100 || healthData.heartRate < 60)) {
      suggestions.push('Heart rate guidance');
    }
    
    if (healthData.steps && healthData.steps < 5000) {
      suggestions.push('Activity tips');
    }

    return suggestions;
  }

  extractTimeframe(messageAnalysis) {
    const timeExpressions = {
      'today': '1d',
      'yesterday': '1d',
      'this week': '7d',
      'last week': '7d',
      'this month': '30d',
      'last month': '30d'
    };

    for (const entity of messageAnalysis.entities) {
      if (entity.type === 'time_expression' && timeExpressions[entity.value]) {
        return timeExpressions[entity.value];
      }
    }

    return null;
  }

  describeTrend(direction, change) {
    const descriptions = {
      'increasing': `📈 Increasing by ${change}%`,
      'decreasing': `📉 Decreasing by ${change}%`,
      'stable': `➡️ Stable (${change}% change)`
    };
    return descriptions[direction] || 'No clear trend';
  }

  formatTimeAgo(date) {
    const now = new Date();
    const diffMs = now - date;
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 60) return `${diffMins} minutes ago`;
    if (diffHours < 24) return `${diffHours} hours ago`;
    return `${diffDays} days ago`;
  }

  getRandomTemplate(type) {
    const templates = this.responseTemplates[type];
    return templates ? this.getRandomFromArray(templates) : "I'm here to help!";
  }

  getRandomFromArray(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  // Placeholder methods for specialized queries
  async handleMedicationQuery(userId, entities) {
    return {
      content: "💊 Medication tracking is coming soon! For now, I recommend keeping a manual log of your medications and discussing them with your healthcare provider.",
      type: 'medication',
      data: null,
      suggestions: ['Health reminders', 'Contact doctor', 'Wellness tips']
    };
  }

  async handleExerciseQuery(userId, entities) {
    return {
      content: "🏃‍♀️ Exercise insights are being developed! Check your activity data to see your daily steps and movement patterns.",
      type: 'exercise',
      data: null,
      suggestions: ['Show activity data', 'Fitness tips', 'Set step goals']
    };
  }

  async handleSleepQuery(userId, entities) {
    return {
      content: "😴 Sleep analysis features are coming soon! For better sleep, try maintaining consistent bedtime routines and limiting screen time before bed.",
      type: 'sleep',
      data: null,
      suggestions: ['Sleep tips', 'Bedtime routine', 'Relaxation techniques']
    };
  }

  async handleDietQuery(userId, entities) {
    return {
      content: "🥗 Nutrition guidance is in development! Focus on balanced meals with plenty of fruits, vegetables, and adequate hydration.",
      type: 'diet',
      data: null,
      suggestions: ['Nutrition tips', 'Healthy recipes', 'Hydration reminders']
    };
  }
}

module.exports = new ResponseGenerator();