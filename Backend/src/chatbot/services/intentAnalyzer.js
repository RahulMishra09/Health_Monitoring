class IntentAnalyzer {
  
  constructor() {
    // Define health-related keywords and patterns
    this.intents = {
      health_query: {
        keywords: ['heart rate', 'blood pressure', 'temperature', 'oxygen', 'pulse', 'health', 'feeling', 'symptoms'],
        patterns: [/how.*(?:am|is).*(?:my|i)/i, /what.*my.*(?:heart|blood|temp)/i]
      },
      data_request: {
        keywords: ['show me', 'what is my', 'how is my', 'stats', 'data', 'metrics', 'report'],
        patterns: [/show.*(?:me|my)/i, /give.*me.*(?:data|stats)/i]
      },
      advice_request: {
        keywords: ['advice', 'recommend', 'suggest', 'should i', 'what should', 'help', 'tips'],
        patterns: [/what.*should.*i/i, /give.*(?:advice|tips)/i, /recommend/i]
      },
      emergency: {
        keywords: ['emergency', 'urgent', 'pain', 'chest pain', 'difficulty breathing', 'dizzy', 'faint'],
        patterns: [/(?:emergency|urgent|help)/i, /(?:chest|severe).*pain/i, /can.?t.*breathe/i]
      },
      trend_analysis: {
        keywords: ['trend', 'pattern', 'compare', 'over time', 'last week', 'yesterday', 'history'],
        patterns: [/(?:trend|pattern|history)/i, /(?:last|past).*(?:week|month|day)/i]
      },
      device_status: {
        keywords: ['device', 'sensor', 'connected', 'working', 'calibrate', 'setup'],
        patterns: [/(?:device|sensor).*(?:status|working|connected)/i]
      },
      medication: {
        keywords: ['medicine', 'medication', 'pills', 'dose', 'prescription', 'drug'],
        patterns: [/(?:medicine|medication|pills)/i]
      },
      exercise: {
        keywords: ['exercise', 'workout', 'activity', 'steps', 'calories', 'fitness'],
        patterns: [/(?:exercise|workout|activity|steps)/i]
      },
      sleep: {
        keywords: ['sleep', 'sleeping', 'tired', 'insomnia', 'rest', 'dreams'],
        patterns: [/(?:sleep|sleeping|tired|insomnia)/i]
      },
      diet: {
        keywords: ['food', 'eat', 'diet', 'nutrition', 'calories', 'meal', 'hungry'],
        patterns: [/(?:food|eat|diet|nutrition)/i]
      },
      greeting: {
        keywords: ['hello', 'hi', 'hey', 'good morning', 'good evening', 'good afternoon'],
        patterns: [/^(?:hello|hi|hey)/i, /good.*(?:morning|evening|afternoon)/i]
      },
      goodbye: {
        keywords: ['bye', 'goodbye', 'see you', 'talk later', 'thanks'],
        patterns: [/(?:bye|goodbye|see you|talk later)/i, /thanks.*(?:bye|all)/i]
      }
    };

    this.emergencyKeywords = [
      'emergency', 'urgent', 'severe pain', 'can\'t breathe', 'chest pain', 
      'call 911', 'dizzy', 'faint', 'unconscious', 'blood', 'accident'
    ];

    this.healthMetrics = [
      'heart rate', 'blood pressure', 'temperature', 'oxygen', 'steps', 
      'calories', 'weight', 'bmi', 'pulse', 'respiration'
    ];

    this.positiveWords = [
      'good', 'great', 'fine', 'better', 'excellent', 'amazing', 
      'wonderful', 'fantastic', 'awesome', 'perfect'
    ];

    this.negativeWords = [
      'bad', 'terrible', 'worse', 'awful', 'sick', 'pain', 
      'worried', 'concerned', 'scared', 'horrible'
    ];
  }

  // Main method to analyze message intent
  async analyzeMessage(message, context = {}) {
    const lowercaseMessage = message.toLowerCase().trim();
    
    const analysis = {
      intent: 'general',
      entities: [],
      sentiment: 'neutral',
      urgency: 'normal',
      topics: [],
      confidence: 0,
      patterns: [],
      context: context
    };

    // Detect primary intent
    analysis.intent = this.detectIntent(lowercaseMessage);
    analysis.confidence = this.calculateIntentConfidence(lowercaseMessage, analysis.intent);

    // Extract entities (health metrics, numbers, dates)
    analysis.entities = this.extractEntities(lowercaseMessage);

    // Analyze sentiment
    analysis.sentiment = this.analyzeSentiment(lowercaseMessage);

    // Determine urgency level
    analysis.urgency = this.determineUrgency(lowercaseMessage);

    // Extract topics and themes
    analysis.topics = this.extractTopics(lowercaseMessage);

    // Detect patterns
    analysis.patterns = this.detectPatterns(lowercaseMessage);

    return analysis;
  }

  // Detect the primary intent of the message
  detectIntent(message) {
    let bestIntent = 'general';
    let highestScore = 0;

    for (const [intent, config] of Object.entries(this.intents)) {
      let score = 0;

      // Check keyword matches
      const keywordMatches = config.keywords.filter(keyword => 
        message.includes(keyword)
      ).length;
      score += keywordMatches * 2;

      // Check pattern matches
      const patternMatches = config.patterns?.filter(pattern => 
        pattern.test(message)
      ).length || 0;
      score += patternMatches * 3;

      if (score > highestScore) {
        highestScore = score;
        bestIntent = intent;
      }
    }

    return bestIntent;
  }

  // Calculate confidence score for intent detection
  calculateIntentConfidence(message, intent) {
    const config = this.intents[intent];
    if (!config) return 0.5;

    let confidence = 0;
    const words = message.split(' ');

    // Keyword density
    const keywordMatches = config.keywords.filter(keyword => 
      message.includes(keyword)
    ).length;
    confidence += (keywordMatches / config.keywords.length) * 0.6;

    // Pattern matches
    if (config.patterns) {
      const patternMatches = config.patterns.filter(pattern => 
        pattern.test(message)
      ).length;
      confidence += (patternMatches / config.patterns.length) * 0.4;
    }

    return Math.min(confidence, 1.0);
  }

  // Extract entities from the message
  extractEntities(message) {
    const entities = [];

    // Health metrics
    const metricMatches = this.healthMetrics.filter(metric => 
      message.includes(metric)
    );
    entities.push(...metricMatches.map(metric => ({
      type: 'health_metric',
      value: metric,
      confidence: 0.9
    })));

    // Numbers (potentially values)
    const numberRegex = /\b\d+(?:\.\d+)?\b/g;
    const numbers = message.match(numberRegex) || [];
    entities.push(...numbers.map(num => ({
      type: 'number',
      value: parseFloat(num),
      confidence: 0.7
    })));

    // Time expressions
    const timeExpressions = [
      'today', 'yesterday', 'last week', 'last month', 'this week', 
      'this month', 'tonight', 'this morning', 'this evening'
    ];
    const timeMatches = timeExpressions.filter(time => 
      message.includes(time)
    );
    entities.push(...timeMatches.map(time => ({
      type: 'time_expression',
      value: time,
      confidence: 0.8
    })));

    // Body parts
    const bodyParts = [
      'heart', 'chest', 'head', 'arm', 'leg', 'stomach', 'back', 
      'neck', 'shoulder', 'knee', 'foot', 'hand'
    ];
    const bodyMatches = bodyParts.filter(part => 
      message.includes(part)
    );
    entities.push(...bodyMatches.map(part => ({
      type: 'body_part',
      value: part,
      confidence: 0.8
    })));

    return entities;
  }

  // Analyze sentiment of the message
  analyzeSentiment(message) {
    let sentiment = 'neutral';
    let positiveScore = 0;
    let negativeScore = 0;

    // Count positive and negative words
    this.positiveWords.forEach(word => {
      if (message.includes(word)) positiveScore++;
    });

    this.negativeWords.forEach(word => {
      if (message.includes(word)) negativeScore++;
    });

    // Determine overall sentiment
    if (positiveScore > negativeScore) {
      sentiment = 'positive';
    } else if (negativeScore > positiveScore) {
      sentiment = 'negative';
    }

    // Check for strong emotional indicators
    const strongPositive = ['amazing', 'excellent', 'fantastic', 'wonderful'];
    const strongNegative = ['terrible', 'awful', 'horrible', 'emergency'];

    if (strongPositive.some(word => message.includes(word))) {
      sentiment = 'very_positive';
    } else if (strongNegative.some(word => message.includes(word))) {
      sentiment = 'very_negative';
    }

    return sentiment;
  }

  // Determine urgency level
  determineUrgency(message) {
    // Check for emergency keywords
    if (this.emergencyKeywords.some(keyword => message.includes(keyword))) {
      return 'high';
    }

    // Check for urgent phrases
    const urgentPhrases = [
      'need help', 'right now', 'immediately', 'asap', 'urgent',
      'severe', 'intense', 'extreme', 'very high', 'very low'
    ];

    if (urgentPhrases.some(phrase => message.includes(phrase))) {
      return 'medium';
    }

    return 'normal';
  }

  // Extract topics and themes
  extractTopics(message) {
    const topics = [];

    // Check for health-related topics
    const healthTopics = {
      cardiovascular: ['heart', 'pulse', 'blood pressure', 'circulation'],
      respiratory: ['breathing', 'oxygen', 'lungs', 'respiratory'],
      fitness: ['exercise', 'workout', 'fitness', 'activity', 'steps'],
      nutrition: ['food', 'diet', 'nutrition', 'calories', 'meal'],
      sleep: ['sleep', 'rest', 'tired', 'insomnia', 'dreams'],
      mental_health: ['stress', 'anxiety', 'mood', 'depression', 'worried'],
      medication: ['medicine', 'pills', 'prescription', 'dose'],
      symptoms: ['pain', 'fever', 'headache', 'nausea', 'dizzy']
    };

    for (const [topic, keywords] of Object.entries(healthTopics)) {
      if (keywords.some(keyword => message.includes(keyword))) {
        topics.push(topic);
      }
    }

    return topics;
  }

  // Detect specific patterns in the message
  detectPatterns(message) {
    const patterns = [];

    // Question patterns
    if (/^(?:what|how|when|where|why|is|are|can|could|would|should)/i.test(message)) {
      patterns.push('question');
    }

    // Command patterns
    if (/^(?:show|give|tell|help|explain|find)/i.test(message)) {
      patterns.push('command');
    }

    // Comparison patterns
    if (/(?:better|worse|higher|lower|more|less).*than/i.test(message)) {
      patterns.push('comparison');
    }

    // Time-based patterns
    if (/(?:last|past|previous|next|future).*(?:week|month|day|year)/i.test(message)) {
      patterns.push('temporal');
    }

    // Emotional expression patterns
    if (/(?:i feel|i am|i'm).*(?:good|bad|sick|well|tired|worried)/i.test(message)) {
      patterns.push('emotional_expression');
    }

    return patterns;
  }

  // Get confidence score for the overall analysis
  getAnalysisConfidence(analysis) {
    let confidence = 0;

    // Intent confidence
    confidence += analysis.confidence * 0.4;

    // Entity confidence
    const entityConfidence = analysis.entities.length > 0
      ? analysis.entities.reduce((sum, entity) => sum + entity.confidence, 0) / analysis.entities.length
      : 0.5;
    confidence += entityConfidence * 0.3;

    // Pattern confidence
    confidence += (analysis.patterns.length > 0 ? 0.8 : 0.5) * 0.3;

    return Math.min(confidence, 1.0);
  }
}

module.exports = new IntentAnalyzer();