const mongoose = require('mongoose');

const alertSchema = new mongoose.Schema({
  // User and Device Information
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  deviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device'
  },
  
  // Alert Classification
  type: {
    type: String,
    enum: [
      'heart_rate_high', 'heart_rate_low', 'heart_rate_irregular',
      'blood_oxygen_low', 'blood_oxygen_critical',
      'fall_detected', 'no_movement',
      'temperature_high', 'temperature_low',
      'stress_high', 'stress_prolonged',
      'sleep_disruption', 'sleep_apnea_risk',
      'medication_reminder', 'appointment_reminder',
      'device_offline', 'device_low_battery', 'device_error',
      'data_anomaly', 'sensor_malfunction',
      'emergency_contact', 'medical_emergency',
      'goal_achievement', 'goal_missed',
      'inactivity_prolonged', 'activity_unusual',
      'custom'
    ],
    required: true,
    index: true
  },
  
  // Alert Severity
  severity: {
    type: String,
    enum: ['info', 'warning', 'critical', 'emergency'],
    required: true,
    index: true
  },
  
  // Alert Priority
  priority: {
    type: Number,
    min: 1,
    max: 5,
    default: 3
  },
  
  // Alert Details
  title: {
    type: String,
    required: true,
    maxlength: 200
  },
  message: {
    type: String,
    required: true,
    maxlength: 1000
  },
  description: {
    type: String,
    maxlength: 2000
  },
  
  // Trigger Information
  trigger: {
    metric: String,           // e.g., 'heart_rate', 'blood_oxygen'
    value: mongoose.Schema.Types.Mixed,  // The value that triggered the alert
    threshold: mongoose.Schema.Types.Mixed, // The threshold that was crossed
    condition: String,        // e.g., 'greater_than', 'less_than', 'equals'
    duration: Number,         // How long the condition persisted (seconds)
    dataSource: {
      type: String,
      enum: ['sensor_data', 'health_metrics', 'aggregated_data', 'manual', 'system']
    },
    sourceId: mongoose.Schema.Types.ObjectId // ID of the source document
  },
  
  // Timing Information
  triggeredAt: {
    type: Date,
    required: true,
    default: Date.now,
    index: true
  },
  detectedAt: {
    type: Date,
    default: Date.now
  },
  
  // Status Tracking
  status: {
    type: String,
    enum: ['active', 'acknowledged', 'resolved', 'false_positive', 'escalated'],
    default: 'active',
    index: true
  },
  
  // Response Tracking
  responses: [{
    action: {
      type: String,
      enum: ['acknowledged', 'resolved', 'escalated', 'dismissed', 'snoozed']
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    notes: String,
    automated: {
      type: Boolean,
      default: false
    }
  }],
  
  // Acknowledgment
  acknowledgedAt: Date,
  acknowledgedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  acknowledgmentMethod: {
    type: String,
    enum: ['app', 'web', 'sms', 'call', 'automatic']
  },
  
  // Resolution
  resolvedAt: Date,
  resolvedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  resolutionMethod: {
    type: String,
    enum: ['manual', 'automatic', 'timeout', 'system']
  },
  resolutionNotes: String,
  
  // Escalation
  escalated: {
    type: Boolean,
    default: false
  },
  escalationLevel: {
    type: Number,
    min: 0,
    max: 5,
    default: 0
  },
  escalatedAt: Date,
  escalationReason: String,
  
  // Notification Status
  notifications: {
    email: {
      sent: { type: Boolean, default: false },
      sentAt: Date,
      attempts: { type: Number, default: 0 },
      lastAttempt: Date,
      error: String
    },
    sms: {
      sent: { type: Boolean, default: false },
      sentAt: Date,
      attempts: { type: Number, default: 0 },
      lastAttempt: Date,
      error: String
    },
    push: {
      sent: { type: Boolean, default: false },
      sentAt: Date,
      attempts: { type: Number, default: 0 },
      lastAttempt: Date,
      error: String
    },
    call: {
      attempted: { type: Boolean, default: false },
      connected: { type: Boolean, default: false },
      attemptedAt: Date,
      connectedAt: Date,
      duration: Number // seconds
    }
  },
  
  // Emergency Information
  emergency: {
    isEmergency: {
      type: Boolean,
      default: false
    },
    emergencyLevel: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical']
    },
    contactsNotified: [{
      contactId: mongoose.Schema.Types.ObjectId,
      contactType: {
        type: String,
        enum: ['emergency_contact', 'healthcare_provider', 'emergency_services']
      },
      notifiedAt: Date,
      method: String,
      status: {
        type: String,
        enum: ['sent', 'delivered', 'acknowledged', 'failed']
      }
    }],
    locationShared: {
      type: Boolean,
      default: false
    },
    emergencyServices: {
      contacted: { type: Boolean, default: false },
      contactedAt: Date,
      incidentNumber: String
    }
  },
  
  // Context and Environment
  context: {
    location: {
      coordinates: {
        latitude: Number,
        longitude: Number
      },
      address: String,
      accuracy: Number
    },
    activity: String,          // User's activity when alert triggered
    heartRate: Number,
    bloodOxygen: Number,
    temperature: Number,
    environmentalFactors: {
      temperature: Number,
      humidity: Number,
      pressure: Number
    },
    additionalMetrics: mongoose.Schema.Types.Mixed
  },
  
  // Similar Alerts (for pattern detection)
  relatedAlerts: [{
    alertId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Alert'
    },
    relationship: {
      type: String,
      enum: ['duplicate', 'similar', 'follow_up', 'escalation', 'cluster']
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    }
  }],
  
  // Machine Learning Insights
  mlInsights: {
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    falsePositiveProbability: {
      type: Number,
      min: 0,
      max: 1
    },
    riskScore: {
      type: Number,
      min: 0,
      max: 100
    },
    patternMatch: {
      matched: Boolean,
      patternId: String,
      similarity: Number
    },
    recommendations: [String]
  },
  
  // Snooze Information
  snoozed: {
    type: Boolean,
    default: false
  },
  snoozeUntil: Date,
  snoozeReason: String,
  
  // Auto-resolution
  autoResolve: {
    enabled: {
      type: Boolean,
      default: false
    },
    timeoutMinutes: {
      type: Number,
      default: 60
    },
    conditions: [String]  // Conditions that would auto-resolve
  },
  
  // Feedback and Learning
  feedback: {
    wasHelpful: Boolean,
    userRating: {
      type: Number,
      min: 1,
      max: 5
    },
    comments: String,
    falsePositive: {
      type: Boolean,
      default: false
    },
    improvement: String
  },
  
  // Metadata
  metadata: {
    source: String,           // Where the alert was generated
    version: String,          // Algorithm version
    tags: [String],
    customFields: mongoose.Schema.Types.Mixed
  }
}, {
  timestamps: true,
  collection: 'alerts'
});

// Compound indexes for efficient queries
alertSchema.index({ userId: 1, triggeredAt: -1 });
alertSchema.index({ userId: 1, status: 1, severity: 1 });
alertSchema.index({ type: 1, severity: 1, triggeredAt: -1 });
alertSchema.index({ status: 1, triggeredAt: -1 });
alertSchema.index({ 'emergency.isEmergency': 1, triggeredAt: -1 });
alertSchema.index({ snoozed: 1, snoozeUntil: 1 });

// TTL index for resolved alerts (keep for 2 years)
alertSchema.index({ resolvedAt: 1 }, { expireAfterSeconds: 63072000, partialFilterExpression: { status: 'resolved' } });

// Virtual for alert age
alertSchema.virtual('ageMinutes').get(function() {
  return Math.floor((Date.now() - this.triggeredAt) / (1000 * 60));
});

// Virtual for response time
alertSchema.virtual('responseTimeMinutes').get(function() {
  if (!this.acknowledgedAt) return null;
  return Math.floor((this.acknowledgedAt - this.triggeredAt) / (1000 * 60));
});

// Virtual for resolution time
alertSchema.virtual('resolutionTimeMinutes').get(function() {
  if (!this.resolvedAt) return null;
  return Math.floor((this.resolvedAt - this.triggeredAt) / (1000 * 60));
});

// Method to check if alert is active
alertSchema.methods.isActive = function() {
  return this.status === 'active' && !this.snoozed;
};

// Method to check if alert is overdue
alertSchema.methods.isOverdue = function(thresholdMinutes = 30) {
  if (this.status !== 'active') return false;
  return this.ageMinutes > thresholdMinutes;
};

// Method to acknowledge alert
alertSchema.methods.acknowledge = function(userId, method = 'app', notes = '') {
  this.status = 'acknowledged';
  this.acknowledgedAt = new Date();
  this.acknowledgedBy = userId;
  this.acknowledgmentMethod = method;
  
  this.responses.push({
    action: 'acknowledged',
    userId,
    notes,
    automated: false
  });
  
  return this.save();
};

// Method to resolve alert
alertSchema.methods.resolve = function(userId, method = 'manual', notes = '') {
  this.status = 'resolved';
  this.resolvedAt = new Date();
  this.resolvedBy = userId;
  this.resolutionMethod = method;
  this.resolutionNotes = notes;
  
  this.responses.push({
    action: 'resolved',
    userId,
    notes,
    automated: method === 'automatic'
  });
  
  return this.save();
};

// Method to escalate alert
alertSchema.methods.escalate = function(reason = '', level = 1) {
  this.escalated = true;
  this.escalationLevel = Math.min(level, 5);
  this.escalatedAt = new Date();
  this.escalationReason = reason;
  
  // Increase severity if not already at maximum
  if (this.severity === 'info') this.severity = 'warning';
  else if (this.severity === 'warning') this.severity = 'critical';
  else if (this.severity === 'critical') this.severity = 'emergency';
  
  this.responses.push({
    action: 'escalated',
    notes: reason,
    automated: true
  });
  
  return this.save();
};

// Method to snooze alert
alertSchema.methods.snooze = function(minutes = 60, reason = '') {
  this.snoozed = true;
  this.snoozeUntil = new Date(Date.now() + minutes * 60 * 1000);
  this.snoozeReason = reason;
  
  this.responses.push({
    action: 'snoozed',
    notes: `Snoozed for ${minutes} minutes: ${reason}`,
    automated: false
  });
  
  return this.save();
};

// Static method to get active alerts for user
alertSchema.statics.getActiveForUser = function(userId) {
  return this.find({
    userId,
    status: 'active',
    $or: [
      { snoozed: false },
      { snoozed: true, snoozeUntil: { $lt: new Date() } }
    ]
  }).sort({ priority: -1, triggeredAt: -1 });
};

// Static method to get emergency alerts
alertSchema.statics.getEmergencyAlerts = function(userId) {
  const query = {
    status: { $in: ['active', 'acknowledged'] },
    $or: [
      { severity: 'emergency' },
      { 'emergency.isEmergency': true }
    ]
  };
  
  if (userId) {
    query.userId = userId;
  }
  
  return this.find(query).sort({ triggeredAt: -1 });
};

// Static method to get overdue alerts
alertSchema.statics.getOverdueAlerts = function(thresholdMinutes = 30) {
  const thresholdTime = new Date(Date.now() - thresholdMinutes * 60 * 1000);
  
  return this.find({
    status: 'active',
    triggeredAt: { $lt: thresholdTime },
    snoozed: { $ne: true }
  }).sort({ triggeredAt: 1 });
};

// Static method to find similar alerts
alertSchema.statics.findSimilarAlerts = function(userId, type, timeWindowHours = 24) {
  const timeThreshold = new Date(Date.now() - timeWindowHours * 60 * 60 * 1000);
  
  return this.find({
    userId,
    type,
    triggeredAt: { $gte: timeThreshold },
    status: { $ne: 'false_positive' }
  }).sort({ triggeredAt: -1 });
};

module.exports = mongoose.model('Alert', alertSchema);