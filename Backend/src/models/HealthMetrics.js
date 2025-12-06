const mongoose = require('mongoose');

const healthMetricsSchema = new mongoose.Schema({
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
  
  // Time Information
  timestamp: {
    type: Date,
    required: true,
    index: true
  },
  measurementPeriod: {
    startTime: Date,
    endTime: Date,
    duration: Number // in seconds
  },
  
  // Heart Rate Metrics (from MAX30102)
  heartRate: {
    bpm: {
      type: Number,
      min: 30,
      max: 220
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    variability: {
      rmssd: Number,    // Root mean square of successive differences
      sdnn: Number,     // Standard deviation of NN intervals
      pnn50: Number,    // Percentage of successive NN intervals > 50ms
      triangularIndex: Number,
      stressIndex: Number
    },
    rhythm: {
      isRegular: Boolean,
      irregularityCount: Number,
      arrhythmiaRisk: {
        type: String,
        enum: ['low', 'medium', 'high']
      }
    },
    zones: {
      resting: {
        type: Boolean,
        default: false
      },
      fatBurning: {
        type: Boolean,
        default: false
      },
      cardio: {
        type: Boolean,
        default: false
      },
      peak: {
        type: Boolean,
        default: false
      }
    }
  },
  
  // Blood Oxygen Saturation (from MAX30102)
  bloodOxygen: {
    spo2: {
      type: Number,
      min: 70,
      max: 100
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    trend: {
      type: String,
      enum: ['stable', 'increasing', 'decreasing']
    },
    perfusionIndex: Number,
    oxygenationStatus: {
      type: String,
      enum: ['normal', 'mild_hypoxemia', 'moderate_hypoxemia', 'severe_hypoxemia']
    }
  },
  
  // Activity Metrics (from MPU6050)
  activity: {
    steps: {
      count: {
        type: Number,
        default: 0
      },
      confidence: {
        type: Number,
        min: 0,
        max: 1
      }
    },
    
    // Activity classification
    type: {
      type: String,
      enum: ['sedentary', 'light', 'moderate', 'vigorous', 'sleeping', 'unknown'],
      default: 'unknown'
    },
    intensity: {
      level: {
        type: Number,
        min: 0,
        max: 10
      },
      metabolicEquivalent: Number, // METs
      caloriesBurned: Number
    },
    
    // Movement patterns
    movement: {
      totalMovement: Number,
      averageAcceleration: Number,
      peakAcceleration: Number,
      movementVariability: Number
    },
    
    // Posture analysis
    posture: {
      position: {
        type: String,
        enum: ['upright', 'lying_down', 'tilted', 'unknown']
      },
      stability: {
        type: Number,
        min: 0,
        max: 1
      },
      postureChanges: Number
    },
    
    // Fall detection
    fallDetection: {
      fallDetected: {
        type: Boolean,
        default: false
      },
      confidence: {
        type: Number,
        min: 0,
        max: 1
      },
      impactMagnitude: Number
    }
  },
  
  // Sleep Metrics
  sleep: {
    isAsleep: {
      type: Boolean,
      default: false
    },
    sleepStage: {
      type: String,
      enum: ['awake', 'light', 'deep', 'rem', 'unknown']
    },
    sleepQuality: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      efficiency: Number, // Time asleep / Time in bed
      restlessness: Number,
      interruptions: Number
    },
    duration: {
      totalSleep: Number,    // minutes
      lightSleep: Number,
      deepSleep: Number,
      remSleep: Number,
      awakeTime: Number
    }
  },
  
  // Stress and Recovery Metrics
  stress: {
    level: {
      type: Number,
      min: 0,
      max: 100
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    category: {
      type: String,
      enum: ['low', 'moderate', 'high', 'very_high']
    },
    recovery: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      readiness: {
        type: String,
        enum: ['excellent', 'good', 'fair', 'poor']
      }
    }
  },
  
  // Temperature and Environmental
  temperature: {
    body: {
      celsius: Number,
      fahrenheit: Number,
      status: {
        type: String,
        enum: ['normal', 'low_grade_fever', 'fever', 'high_fever']
      }
    },
    ambient: {
      celsius: Number,
      humidity: Number,
      pressure: Number
    }
  },
  
  // Composite Health Scores
  healthScores: {
    overall: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      category: {
        type: String,
        enum: ['excellent', 'good', 'fair', 'poor', 'critical']
      }
    },
    cardiovascular: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      riskLevel: {
        type: String,
        enum: ['low', 'moderate', 'high', 'very_high']
      }
    },
    fitness: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      level: {
        type: String,
        enum: ['sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extremely_active']
      }
    },
    wellness: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      factors: {
        sleep: Number,
        stress: Number,
        activity: Number,
        recovery: Number
      }
    }
  },
  
  // Alerts and Notifications
  alerts: [{
    type: {
      type: String,
      enum: [
        'heart_rate_high', 'heart_rate_low', 'irregular_heartbeat',
        'low_oxygen', 'fall_detected', 'fever', 'stress_high',
        'inactivity', 'sleep_disruption', 'device_offline'
      ]
    },
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical', 'emergency']
    },
    message: String,
    triggered: {
      type: Boolean,
      default: false
    },
    acknowledgedAt: Date,
    resolvedAt: Date
  }],
  
  // Data Source and Quality
  source: {
    rawDataPoints: Number,
    processingMethod: String,
    algorithmVersion: String,
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    dataQuality: {
      score: {
        type: Number,
        min: 0,
        max: 100
      },
      issues: [String]
    }
  },
  
  // Trends (comparison with previous measurements)
  trends: {
    heartRate: {
      change: Number,
      direction: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    bloodOxygen: {
      change: Number,
      direction: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    activity: {
      change: Number,
      direction: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    sleep: {
      change: Number,
      direction: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    },
    stress: {
      change: Number,
      direction: {
        type: String,
        enum: ['up', 'down', 'stable']
      }
    }
  }
}, {
  timestamps: true,
  collection: 'healthmetrics'
});

// Compound indexes for efficient queries
healthMetricsSchema.index({ userId: 1, timestamp: -1 });
healthMetricsSchema.index({ userId: 1, 'alerts.type': 1, 'alerts.triggered': 1 });
healthMetricsSchema.index({ 'healthScores.overall.category': 1, timestamp: -1 });
healthMetricsSchema.index({ 'activity.type': 1, timestamp: -1 });
healthMetricsSchema.index({ 'sleep.isAsleep': 1, timestamp: -1 });

// TTL index for data retention (keep for 5 years)
healthMetricsSchema.index({ timestamp: 1 }, { expireAfterSeconds: 157680000 }); // 5 years

// Virtual for measurement duration
healthMetricsSchema.virtual('measurementDurationMinutes').get(function() {
  if (this.measurementPeriod && this.measurementPeriod.duration) {
    return Math.round(this.measurementPeriod.duration / 60);
  }
  return null;
});

// Method to check if any critical alerts are active
healthMetricsSchema.methods.hasCriticalAlerts = function() {
  return this.alerts.some(alert => 
    alert.triggered && 
    (alert.severity === 'critical' || alert.severity === 'emergency') &&
    !alert.resolvedAt
  );
};

// Method to get active alerts
healthMetricsSchema.methods.getActiveAlerts = function() {
  return this.alerts.filter(alert => alert.triggered && !alert.resolvedAt);
};

// Method to calculate overall health trend
healthMetricsSchema.methods.calculateOverallTrend = function() {
  const trends = this.trends;
  if (!trends) return 'stable';
  
  let upCount = 0;
  let downCount = 0;
  let totalCount = 0;
  
  ['heartRate', 'bloodOxygen', 'activity', 'sleep'].forEach(metric => {
    if (trends[metric] && trends[metric].direction) {
      totalCount++;
      if (trends[metric].direction === 'up') upCount++;
      if (trends[metric].direction === 'down') downCount++;
    }
  });
  
  const upRatio = upCount / totalCount;
  const downRatio = downCount / totalCount;
  
  if (upRatio > 0.6) return 'improving';
  if (downRatio > 0.6) return 'declining';
  return 'stable';
};

// Static method to get latest metrics for user
healthMetricsSchema.statics.getLatestForUser = function(userId, limit = 1) {
  return this.find({ userId })
    .sort({ timestamp: -1 })
    .limit(limit)
    .populate('deviceId', 'name type');
};

// Static method to get metrics in date range
healthMetricsSchema.statics.getMetricsInRange = function(userId, startDate, endDate) {
  return this.find({
    userId,
    timestamp: {
      $gte: new Date(startDate),
      $lte: new Date(endDate)
    }
  }).sort({ timestamp: 1 });
};

// Static method to get active alerts for user
healthMetricsSchema.statics.getActiveAlertsForUser = function(userId) {
  return this.find({
    userId,
    'alerts.triggered': true,
    'alerts.resolvedAt': { $exists: false }
  }, {
    'alerts.$': 1,
    timestamp: 1
  }).sort({ timestamp: -1 });
};

module.exports = mongoose.model('HealthMetrics', healthMetricsSchema);