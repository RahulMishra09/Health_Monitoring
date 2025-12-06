# Health Monitoring Chatbot Module

A comprehensive, modular chatbot system designed specifically for health monitoring applications. This module provides intelligent conversation capabilities with health data integration, emergency detection, and personalized recommendations.

## 📁 Directory Structure

```
src/chatbot/
├── controllers/
│   └── chatbot.controller.js    # HTTP request handlers for chatbot endpoints
├── routes/
│   └── chatbot.routes.js        # Express routes for chatbot API
├── models/
│   └── Conversation.js          # MongoDB model for conversation storage
├── validations/
│   └── chatbot.validation.js    # Input validation middleware
├── services/
│   ├── chatbot.service.js       # Main chatbot service orchestrator
│   ├── messageProcessor.js     # Core message processing logic
│   ├── conversationManager.js  # Conversation lifecycle management
│   ├── intentAnalyzer.js       # NLP-style intent detection
│   ├── responseGenerator.js    # Context-aware response generation
│   ├── healthDataService.js    # Health metrics integration
│   ├── emergencyHandler.js     # Emergency detection and response
│   └── recommendationEngine.js # Personalized health recommendations
├── middleware/                  # (Future: chatbot-specific middleware)
├── index.js                     # Module exports and metadata
└── README.md                    # This documentation
```

## 🚀 Key Features

### 🤖 **Intelligent Conversations**
- NLP-style intent analysis with health-focused vocabulary
- Context-aware responses with conversation memory
- Multi-turn conversation support with topic tracking

### 🏥 **Health Data Integration**
- Real-time sensor data analysis and insights
- Historical health trend analysis
- Personalized health summaries and reports

### 🚨 **Emergency Detection**
- Critical symptom recognition with severity assessment
- Immediate emergency guidance with proper escalation
- Integration with health metrics for comprehensive assessment

### 💡 **Personalized Recommendations**
- Context-aware health advice based on user data
- Categorized recommendations (fitness, nutrition, sleep, etc.)
- Priority-based recommendation system

### 📊 **Analytics & Insights**
- Conversation analytics and user engagement metrics
- Health trend analysis with conversational explanations
- Export capabilities for data portability

## 🔧 Usage

### Basic Setup
```javascript
const { chatbotService } = require('../chatbot');

// Initialize the chatbot service
await chatbotService.initialize();
```

### Processing Messages
```javascript
const response = await chatbotService.processMessage({
  userId: 'user-123',
  message: 'How is my heart rate today?',
  conversationId: 'conv-456', // optional
  context: { urgency: 'normal' } // optional
});
```

### Health Insights
```javascript
const insights = await chatbotService.getHealthInsights(userId, {
  timeframe: '7d',
  type: 'comprehensive',
  includeRecommendations: true
});
```

### Emergency Handling
```javascript
const emergencyResponse = await chatbotService.handleEmergency(userId, {
  symptoms: ['chest pain', 'difficulty breathing'],
  severity: 'severe',
  duration: '5 minutes'
});
```

## 🛣️ API Endpoints

All endpoints are prefixed with `/api/chatbot` and require authentication.

### Core Conversation
- `POST /message` - Send message to chatbot
- `GET /conversations` - Get user's conversations
- `POST /conversations` - Start new conversation
- `GET /conversations/:id/history` - Get conversation history
- `PUT /conversations/:id/settings` - Update conversation settings
- `DELETE /conversations/:id` - Delete conversation

### Health Features
- `GET /health/insights` - Get health insights and analytics
- `POST /health/question` - Ask specific health question
- `GET /health/recommendations` - Get personalized recommendations
- `GET /health/summary` - Get conversational health summary

### Emergency & Safety
- `POST /emergency` - Emergency health check and guidance

### Analytics & Export
- `GET /analytics` - Conversation analytics
- `GET /conversations/:id/export` - Export conversation data
- `POST /messages/:id/rate` - Rate chatbot responses

### System
- `GET /status` - Chatbot system status
- `GET /websocket-info` - WebSocket connection information

## 📝 Message Types

The chatbot supports various message types for different contexts:

- `text` - General text messages
- `greeting` - Welcome and introduction messages
- `health_data` - Health metric presentations
- `health_advice` - Personalized recommendations
- `emergency` - Emergency guidance and alerts
- `trend_analysis` - Health trend explanations
- `device_status` - Device connectivity information

## 🧠 Intent Analysis

The system recognizes these primary intents:

- `health_query` - Questions about health metrics
- `data_request` - Requests for health data/analytics
- `advice_request` - Seeking health recommendations
- `emergency` - Emergency situations requiring immediate attention
- `trend_analysis` - Requests for health trend analysis
- `device_status` - Device connectivity queries
- `medication` - Medication-related queries
- `exercise` - Fitness and activity questions
- `sleep` - Sleep-related inquiries
- `diet` - Nutrition and dietary questions

## ⚙️ Configuration

### Environment Variables
```env
CHATBOT_MAX_MESSAGE_LENGTH=1000
CHATBOT_CONVERSATION_TIMEOUT=1800000  # 30 minutes
CHATBOT_EMERGENCY_THRESHOLD=0.8
CHATBOT_RESPONSE_DELAY=500  # ms
```

### Conversation Settings
Users can configure:
- `notifications` - Enable/disable conversation notifications
- `autoInsights` - Automatic health insights
- `personalityType` - Bot personality (professional, friendly, encouraging, detailed)
- `language` - Language preference
- `timezone` - User timezone for time-based features

## 🔒 Security Features

- Authentication required for all endpoints
- Input validation and sanitization
- Rate limiting for message endpoints
- Data privacy controls
- Secure export functionality

## 📈 Analytics

The system tracks:
- Message counts and conversation duration
- Intent distribution and topic trends
- User satisfaction ratings
- Response time metrics
- Emergency detection events

## 🚀 Future Enhancements

- Multi-language support
- Voice message processing
- Advanced ML-based intent recognition
- Integration with external health APIs
- Real-time WebSocket communication
- Chatbot personality customization
- Advanced analytics dashboards

## 🤝 Integration

### With Health Monitoring System
```javascript
// Integration with sensor data
const healthData = await healthDataService.getRecentMetrics(userId);
// Integration with device status
const deviceStatus = await healthDataService.getDeviceStatus(userId);
```

### With Emergency Systems
```javascript
// Emergency escalation
if (emergencyResponse.urgency === 'critical') {
  await emergencyHandler.triggerEmergencyAlerts(userId, emergencyData);
}
```

## 📋 Dependencies

- `express` - Web framework
- `mongoose` - MongoDB integration
- `express-validator` - Input validation
- `uuid` - Unique ID generation
- Custom utilities from parent application

## 🧪 Testing

```bash
# Run chatbot-specific tests
npm test -- --grep "chatbot"

# Test specific services
npm test -- --grep "messageProcessor"
npm test -- --grep "emergencyHandler"
```

## 📚 Documentation

For more detailed API documentation, see the OpenAPI specification in the main project documentation.

---

**Note**: This module is designed to complement medical care, not replace it. All emergency features include appropriate disclaimers and escalation procedures.