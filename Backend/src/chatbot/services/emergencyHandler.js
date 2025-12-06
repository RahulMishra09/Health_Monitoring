const healthDataService = require('./healthDataService');
const logger = require('../../utils/logger');

class EmergencyHandler {
  
  constructor() {
    this.emergencyKeywords = [
      'emergency', 'urgent', 'help', 'pain', 'chest pain', 'heart attack',
      'stroke', 'seizure', 'unconscious', 'bleeding', 'choking', 'overdose',
      'allergic reaction', 'difficulty breathing', 'can\'t breathe', 'dizzy',
      'faint', 'collapsed', 'severe pain', 'accident', 'injury'
    ];

    this.criticalSymptoms = {
      cardiovascular: [
        'chest pain', 'heart attack', 'severe chest pressure', 'crushing chest pain',
        'radiating arm pain', 'jaw pain with chest discomfort', 'cold sweats with chest pain'
      ],
      respiratory: [
        'difficulty breathing', 'can\'t breathe', 'choking', 'severe shortness of breath',
        'blue lips', 'gasping for air'
      ],
      neurological: [
        'stroke', 'seizure', 'sudden severe headache', 'loss of consciousness',
        'sudden confusion', 'sudden vision loss', 'sudden speech problems'
      ],
      trauma: [
        'severe bleeding', 'deep cut', 'broken bone', 'head injury', 'spinal injury',
        'severe burn', 'accident', 'fall from height'
      ],
      allergic: [
        'allergic reaction', 'anaphylaxis', 'swelling face', 'throat closing',
        'severe rash', 'hives with breathing problems'
      ]
    };

    this.emergencyNumbers = {
      'US': '911',
      'UK': '999',
      'EU': '112',
      'default': '911'
    };
  }

  // Main method to handle emergency situations
  async handleEmergency(userId, messageAnalysis) {
    try {
      logger.warn(`Emergency detection for user ${userId}:`, messageAnalysis);

      // Assess emergency severity
      const severity = await this.assessEmergencySeverity(userId, messageAnalysis);
      
      // Get immediate response based on severity
      const response = await this.generateEmergencyResponse(severity, messageAnalysis);
      
      // Log emergency for monitoring
      await this.logEmergencyEvent(userId, messageAnalysis, severity);
      
      // Trigger alerts if necessary
      if (severity.level === 'critical' || severity.level === 'high') {
        await this.triggerEmergencyAlerts(userId, severity, messageAnalysis);
      }

      return response;

    } catch (error) {
      logger.error('Error handling emergency:', error);
      return this.createFailsafeResponse();
    }
  }

  // Assess the severity of the emergency
  async assessEmergencySeverity(userId, messageAnalysis) {
    const assessment = {
      level: 'medium', // low, medium, high, critical
      confidence: 0,
      categories: [],
      immediateActions: [],
      riskFactors: []
    };

    const message = messageAnalysis.originalMessage || '';
    const lowercaseMessage = message.toLowerCase();

    // Check for critical symptoms
    for (const [category, symptoms] of Object.entries(this.criticalSymptoms)) {
      const matchingSymptoms = symptoms.filter(symptom => 
        lowercaseMessage.includes(symptom.toLowerCase())
      );
      
      if (matchingSymptoms.length > 0) {
        assessment.categories.push(category);
        assessment.confidence += 0.3;
        
        if (category === 'cardiovascular' || category === 'respiratory') {
          assessment.level = 'critical';
          assessment.confidence = Math.min(assessment.confidence + 0.4, 1.0);
        } else if (category === 'neurological' || category === 'trauma') {
          assessment.level = 'high';
          assessment.confidence = Math.min(assessment.confidence + 0.3, 1.0);
        }
      }
    }

    // Check current health metrics for additional context
    try {
      const recentMetrics = await healthDataService.getRecentMetrics(userId);
      if (recentMetrics) {
        // Heart rate assessment
        if (recentMetrics.heartRate) {
          const hr = recentMetrics.heartRate.bpm;
          if (hr > 120 || hr < 50) {
            assessment.riskFactors.push(`Heart rate: ${hr} BPM`);
            assessment.confidence += 0.2;
            if (hr > 150 || hr < 40) {
              assessment.level = Math.max(assessment.level, 'high');
            }
          }
        }

        // Blood oxygen assessment
        if (recentMetrics.bloodOxygen && recentMetrics.bloodOxygen.spo2 < 90) {
          assessment.riskFactors.push(`Low oxygen: ${recentMetrics.bloodOxygen.spo2}%`);
          assessment.level = 'critical';
          assessment.confidence = 1.0;
        }

        // Temperature assessment
        if (recentMetrics.temperature) {
          const temp = parseFloat(recentMetrics.temperature.body);
          if (temp > 39.0 || temp < 35.0) {
            assessment.riskFactors.push(`Temperature: ${temp}°C`);
            assessment.confidence += 0.15;
          }
        }
      }
    } catch (error) {
      logger.error('Error fetching metrics during emergency assessment:', error);
    }

    // Assess based on keywords and urgency
    if (messageAnalysis.urgency === 'high') {
      assessment.confidence = Math.min(assessment.confidence + 0.3, 1.0);
    }

    // Final level determination
    if (assessment.confidence > 0.8) {
      assessment.level = 'critical';
    } else if (assessment.confidence > 0.6) {
      assessment.level = 'high';
    } else if (assessment.confidence > 0.3) {
      assessment.level = 'medium';
    }

    return assessment;
  }

  // Generate appropriate emergency response
  async generateEmergencyResponse(severity, messageAnalysis) {
    const emergencyNumber = this.getEmergencyNumber();
    
    switch (severity.level) {
      case 'critical':
        return this.createCriticalResponse(emergencyNumber, severity);
      
      case 'high':
        return this.createHighPriorityResponse(emergencyNumber, severity);
      
      case 'medium':
        return this.createMediumPriorityResponse(severity);
      
      default:
        return this.createGeneralEmergencyResponse();
    }
  }

  // Create critical emergency response
  createCriticalResponse(emergencyNumber, severity) {
    let content = `🚨 **CRITICAL EMERGENCY DETECTED** 🚨\n\n`;
    content += `**CALL ${emergencyNumber} IMMEDIATELY**\n\n`;
    
    if (severity.categories.includes('cardiovascular')) {
      content += `❤️ **Possible Heart Emergency:**\n`;
      content += `• Call ${emergencyNumber} now\n`;
      content += `• If conscious, chew aspirin if not allergic\n`;
      content += `• Sit upright, loosen tight clothing\n`;
      content += `• Stay calm, help is coming\n\n`;
    }
    
    if (severity.categories.includes('respiratory')) {
      content += `🫁 **Breathing Emergency:**\n`;
      content += `• Call ${emergencyNumber} immediately\n`;
      content += `• Sit upright, lean slightly forward\n`;
      content += `• If you have an inhaler, use it\n`;
      content += `• Don't lie down\n\n`;
    }

    if (severity.riskFactors.length > 0) {
      content += `⚠️ **Current Health Alerts:**\n`;
      severity.riskFactors.forEach(factor => {
        content += `• ${factor}\n`;
      });
      content += '\n';
    }

    content += `📍 **If you cannot speak:**\n`;
    content += `• Tap or knock to signal\n`;
    content += `• Text someone nearby\n`;
    content += `• Use emergency SOS on your phone\n\n`;
    content += `🚑 **Emergency services are trained to help you**\n`;
    content += `*This is not a substitute for professional medical care*`;

    return {
      content,
      type: 'critical_emergency',
      urgency: 'critical',
      data: {
        emergencyNumber,
        severity: severity.level,
        categories: severity.categories,
        timestamp: new Date()
      },
      suggestions: []
    };
  }

  // Create high priority emergency response
  createHighPriorityResponse(emergencyNumber, severity) {
    let content = `⚠️ **HIGH PRIORITY HEALTH CONCERN** ⚠️\n\n`;
    content += `**Strongly consider calling ${emergencyNumber}**\n\n`;
    
    content += `🩺 **Immediate Actions:**\n`;
    content += `• Assess your current condition\n`;
    content += `• Call ${emergencyNumber} if symptoms worsen\n`;
    content += `• Get to a safe, comfortable position\n`;
    content += `• Have someone stay with you if possible\n\n`;

    if (severity.categories.includes('neurological')) {
      content += `🧠 **Neurological Symptoms - Act Fast:**\n`;
      content += `• Time is critical\n`;
      content += `• Note when symptoms started\n`;
      content += `• Call ${emergencyNumber} for stroke/seizure symptoms\n\n`;
    }

    if (severity.riskFactors.length > 0) {
      content += `📊 **Your Current Metrics:**\n`;
      severity.riskFactors.forEach(factor => {
        content += `• ${factor}\n`;
      });
      content += '\n';
    }

    content += `📞 **When to call ${emergencyNumber}:**\n`;
    content += `• Symptoms getting worse\n`;
    content += `• New concerning symptoms\n`;
    content += `• You feel this is an emergency\n\n`;
    content += `*Trust your instincts - it's better to be safe*`;

    return {
      content,
      type: 'high_priority_emergency',
      urgency: 'high',
      data: {
        emergencyNumber,
        severity: severity.level,
        categories: severity.categories
      },
      suggestions: [
        `Call ${emergencyNumber}`,
        'Contact emergency contact',
        'Get help from someone nearby'
      ]
    };
  }

  // Create medium priority emergency response
  createMediumPriorityResponse(severity) {
    const emergencyNumber = this.getEmergencyNumber();
    
    let content = `⚡ **Health Concern Detected** ⚡\n\n`;
    content += `I'm here to help assess your situation.\n\n`;
    
    content += `🔍 **Let's evaluate your symptoms:**\n`;
    content += `• How severe is your discomfort (1-10)?\n`;
    content += `• When did symptoms start?\n`;
    content += `• Are symptoms getting worse?\n\n`;
    
    content += `⚠️ **Call ${emergencyNumber} if you experience:**\n`;
    content += `• Severe pain (8+ out of 10)\n`;
    content += `• Difficulty breathing\n`;
    content += `• Chest pain or pressure\n`;
    content += `• Loss of consciousness\n`;
    content += `• Severe bleeding\n\n`;
    
    content += `🩺 **Consider contacting:**\n`;
    content += `• Your doctor or urgent care\n`;
    content += `• Telehealth services\n`;
    content += `• Trusted healthcare provider\n\n`;
    
    content += `*I'm here to help, but cannot replace medical professionals*`;

    return {
      content,
      type: 'medium_priority_health',
      urgency: 'medium',
      data: {
        emergencyNumber,
        severity: severity.level
      },
      suggestions: [
        'Describe symptoms in detail',
        'Rate pain level (1-10)',
        'Contact healthcare provider',
        'Emergency guidance'
      ]
    };
  }

  // Create general emergency guidance
  createGeneralEmergencyResponse() {
    const emergencyNumber = this.getEmergencyNumber();
    
    const content = `🤝 **I'm here to help with your health concern**\n\n` +
      `**For immediate emergencies: Call ${emergencyNumber}**\n\n` +
      `I can help you:\n` +
      `• Assess your symptoms\n` +
      `• Provide general health guidance\n` +
      `• Determine if you need emergency care\n` +
      `• Monitor your health metrics\n\n` +
      `Please describe your symptoms and I'll help guide you to appropriate care.\n\n` +
      `*Remember: When in doubt, seek professional medical care*`;

    return {
      content,
      type: 'general_emergency_guidance',
      urgency: 'normal',
      data: { emergencyNumber },
      suggestions: [
        'Describe my symptoms',
        'Check my health data',
        'Emergency guidance',
        'Contact information'
      ]
    };
  }

  // Create failsafe response for system errors
  createFailsafeResponse() {
    const emergencyNumber = this.getEmergencyNumber();
    
    return {
      content: `🚨 **If this is a medical emergency, call ${emergencyNumber} immediately** 🚨\n\n` +
        `I'm experiencing technical difficulties, but your safety is the priority.\n\n` +
        `**For immediate help:**\n` +
        `• Medical emergency: ${emergencyNumber}\n` +
        `• Poison control: 1-800-222-1222 (US)\n` +
        `• Crisis text line: Text HOME to 741741\n\n` +
        `*Don't wait - get help now if you need it*`,
      type: 'emergency_failsafe',
      urgency: 'high',
      data: { emergencyNumber },
      suggestions: []
    };
  }

  // Log emergency events for monitoring
  async logEmergencyEvent(userId, messageAnalysis, severity) {
    try {
      const logEntry = {
        userId,
        timestamp: new Date(),
        severity: severity.level,
        confidence: severity.confidence,
        categories: severity.categories,
        riskFactors: severity.riskFactors,
        originalMessage: messageAnalysis.originalMessage,
        intent: messageAnalysis.intent,
        urgency: messageAnalysis.urgency,
        handled: true
      };

      logger.warn('Emergency event logged:', logEntry);
      
      // In a real system, this would save to a monitoring database
      // await EmergencyLog.create(logEntry);

    } catch (error) {
      logger.error('Error logging emergency event:', error);
    }
  }

  // Trigger emergency alerts to contacts/systems
  async triggerEmergencyAlerts(userId, severity, messageAnalysis) {
    try {
      logger.warn(`Triggering emergency alerts for user ${userId}, severity: ${severity.level}`);
      
      // In a real system, this would:
      // 1. Notify emergency contacts
      // 2. Send alerts to healthcare providers
      // 3. Trigger monitoring system alerts
      // 4. Potentially contact emergency services
      
      const alertData = {
        userId,
        severity: severity.level,
        timestamp: new Date(),
        location: null, // Would get from user's location
        healthMetrics: null, // Would include current readings
        emergencyType: severity.categories,
        autoGenerated: true
      };

      // Mock alert actions
      logger.info('Emergency alert data prepared:', alertData);

    } catch (error) {
      logger.error('Error triggering emergency alerts:', error);
    }
  }

  // Get appropriate emergency number based on location
  getEmergencyNumber(country = 'US') {
    return this.emergencyNumbers[country] || this.emergencyNumbers.default;
  }

  // Check if message indicates emergency
  isEmergencyMessage(message) {
    const lowercaseMessage = message.toLowerCase();
    return this.emergencyKeywords.some(keyword => 
      lowercaseMessage.includes(keyword)
    );
  }

  // Get emergency guidance for specific conditions
  getEmergencyGuidance(condition) {
    const guidance = {
      'heart_attack': {
        immediate: ['Call 911', 'Chew aspirin if not allergic', 'Sit upright'],
        avoid: ['Don\'t drive yourself', 'Don\'t delay calling for help']
      },
      'stroke': {
        immediate: ['Call 911', 'Note time symptoms started', 'FAST test (Face, Arms, Speech, Time)'],
        avoid: ['Don\'t give aspirin', 'Don\'t give food or water']
      },
      'choking': {
        immediate: ['Heimlich maneuver', 'Call 911 if unconscious', 'Back blows between shoulder blades'],
        avoid: ['Don\'t finger sweep blindly', 'Don\'t hit on back if person can cough']
      },
      'allergic_reaction': {
        immediate: ['Use EpiPen if available', 'Call 911', 'Remove/avoid allergen'],
        avoid: ['Don\'t assume mild reaction will stay mild', 'Don\'t delay treatment']
      }
    };

    return guidance[condition] || null;
  }
}

module.exports = new EmergencyHandler();