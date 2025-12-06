const mongoose = require('mongoose');

const aggregatedDataSchema = new mongoose.Schema({
  // User Information
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  
  // Time Period Information
  period: {
    type: {
      type: String,
      enum: ['hourly', 'daily', 'weekly', 'monthly', 'yearly'],
      required: true,
      index: true
    },
    startTime: {
      type: Date,
      required: true,
      index: true
    },
    endTime: {
      type: Date,
      required: true
    },
    duration: Number // in seconds
  },
  
  // Heart Rate Statistics
  heartRate: {
    count: Number,
    average: Number,
    median: Number,
    min: Number,
    max: Number,
    standardDeviation: Number,
    percentiles: {
      p25: Number,
      p50: Number,
      p75: Number,
      p90: Number,
      p95: Number
    },
    timeInZones: {
      resting: Number,      // minutes
      fatBurning: Number,
      cardio: Number,
      peak: Number
    },
    trends: {
      slope: Number,        // trend line slope
      correlation: Number,  // correlation coefficient
      changePercent: Number // percentage change from start to end
    },
    variability: {
      averageRMSSD: Number,
      averageSDNN: Number,
      averagePNN50: Number,
      stressScore: Number
    }
  },
  
  // Blood Oxygen Statistics
  bloodOxygen: {
    count: Number,
    average: Number,
    median: Number,
    min: Number,
    max: Number,
    standardDeviation: Number,
    percentiles: {
      p25: Number,
      p50: Number,
      p75: Number,
      p90: Number,
      p95: Number
    },
    timeBelow95: Number,  // minutes with SpO2 < 95%
    timeBelow90: Number,  // minutes with SpO2 < 90%
    desaturationEvents: Number,
    trends: {
      slope: Number,
      changePercent: Number
    }
  },
  
  // Activity Statistics
  activity: {
    totalSteps: Number,
    totalDistance: Number, // in meters
    totalCalories: Number,
    activeMinutes: {
      light: Number,
      moderate: Number,
      vigorous: Number,
      total: Number
    },
    sedentaryMinutes: Number,
    
    // Activity distribution
    activityBreakdown: {
      sedentary: Number,    // percentage
      light: Number,
      moderate: Number,
      vigorous: Number
    },
    
    // Movement patterns
    movementStats: {
      averageIntensity: Number,
      peakIntensity: Number,
      movementVariability: Number,
      postureChanges: Number
    },
    
    // Goals and achievements
    goals: {
      stepsGoal: Number,
      stepsAchieved: Boolean,
      caloriesGoal: Number,
      caloriesAchieved: Boolean,
      activeMinutesGoal: Number,
      activeMinutesAchieved: Boolean
    },
    
    trends: {
      stepsChangePercent: Number,
      activityTrend: {
        type: String,
        enum: ['increasing', 'decreasing', 'stable']
      }
    }
  },
  
  // Sleep Statistics
  sleep: {
    totalSleepTime: Number,     // minutes
    sleepEfficiency: Number,    // percentage
    timeInBed: Number,         // minutes
    sleepLatency: Number,      // minutes to fall asleep
    awakeDuration: Number,     // minutes awake during sleep
    awakenings: Number,        // number of awakenings
    
    // Sleep stages
    stages: {
      light: Number,    // minutes
      deep: Number,
      rem: Number,
      awake: Number
    },
    
    // Sleep quality metrics
    quality: {
      score: Number,           // 0-100
      restlessness: Number,    // movement during sleep
      consistency: Number,     // sleep pattern consistency
      timing: {
        bedtime: Date,
        wakeTime: Date,
        midpointSleep: Date
      }
    },
    
    // Sleep trends
    trends: {
      durationChangePercent: Number,
      efficiencyChangePercent: Number,
      qualityTrend: {
        type: String,
        enum: ['improving', 'declining', 'stable']
      }
    }
  },
  
  // Stress and Recovery Statistics
  stress: {
    averageLevel: Number,
    maxLevel: Number,
    timeInStressZones: {
      low: Number,        // minutes
      moderate: Number,
      high: Number,
      veryHigh: Number
    },
    stressEvents: Number,   // number of high stress events
    
    recovery: {
      averageScore: Number,
      recoveryTime: Number,  // average time to recover from stress
      readinessScore: Number
    },
    
    trends: {
      stressTrend: {
        type: String,
        enum: ['increasing', 'decreasing', 'stable']
      },
      recoveryTrend: {
        type: String,
        enum: ['improving', 'declining', 'stable']
      }
    }
  },
  
  // Temperature Statistics
  temperature: {
    body: {
      count: Number,
      average: Number,
      min: Number,
      max: Number,
      standardDeviation: Number,
      feverMinutes: Number,    // minutes with fever
      temperatureEvents: Number // number of fever events
    },
    ambient: {
      average: Number,
      min: Number,
      max: Number,
      humidity: {
        average: Number,
        min: Number,
        max: Number
      }
    }
  },
  
  // Health Scores Statistics
  healthScores: {
    overall: {
      average: Number,
      min: Number,
      max: Number,
      trend: {
        type: String,
        enum: ['improving', 'declining', 'stable']
      },
      distribution: {
        excellent: Number,  // percentage of time
        good: Number,
        fair: Number,
        poor: Number,
        critical: Number
      }
    },
    cardiovascular: {
      average: Number,
      riskLevel: {
        type: String,
        enum: ['low', 'moderate', 'high', 'very_high']
      },
      trend: {
        type: String,
        enum: ['improving', 'declining', 'stable']
      }
    },
    fitness: {
      average: Number,
      level: {
        type: String,
        enum: ['sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extremely_active']
      },
      improvement: Number  // percentage improvement
    },
    wellness: {
      average: Number,
      factors: {
        sleep: Number,
        stress: Number,
        activity: Number,
        recovery: Number
      }
    }
  },
  
  // Alerts and Events Summary
  alerts: {
    total: Number,
    byType: {
      heart_rate_high: Number,
      heart_rate_low: Number,
      irregular_heartbeat: Number,
      low_oxygen: Number,
      fall_detected: Number,
      fever: Number,
      stress_high: Number,
      inactivity: Number,
      sleep_disruption: Number,
      device_offline: Number
    },
    bySeverity: {
      info: Number,
      warning: Number,
      critical: Number,
      emergency: Number
    },
    averageResolutionTime: Number, // minutes
    unresolvedCount: Number
  },
  
  // Data Quality Metrics
  dataQuality: {
    totalDataPoints: Number,
    missingDataPoints: Number,
    dataCompleteness: Number,      // percentage
    averageSignalQuality: Number,
    deviceUptimePercentage: Number,
    anomaliesDetected: Number,
    correctionsApplied: Number
  },
  
  // Comparison with Previous Period
  comparison: {
    previousPeriodId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'AggregatedData'
    },
    changes: {
      heartRate: {
        value: Number,
        percent: Number,
        significance: {
          type: String,
          enum: ['significant_improvement', 'improvement', 'stable', 'decline', 'significant_decline']
        }
      },
      bloodOxygen: {
        value: Number,
        percent: Number,
        significance: {
          type: String,
          enum: ['significant_improvement', 'improvement', 'stable', 'decline', 'significant_decline']
        }
      },
      activity: {
        steps: {
          value: Number,
          percent: Number
        },
        calories: {
          value: Number,
          percent: Number
        },
        significance: {
          type: String,
          enum: ['significant_improvement', 'improvement', 'stable', 'decline', 'significant_decline']
        }
      },
      sleep: {
        duration: {
          value: Number,
          percent: Number
        },
        efficiency: {
          value: Number,
          percent: Number
        },
        significance: {
          type: String,
          enum: ['significant_improvement', 'improvement', 'stable', 'decline', 'significant_decline']
        }
      },
      overallHealth: {
        value: Number,
        percent: Number,
        significance: {
          type: String,
          enum: ['significant_improvement', 'improvement', 'stable', 'decline', 'significant_decline']
        }
      }
    }
  },
  
  // Insights and Recommendations
  insights: [{
    type: {
      type: String,
      enum: ['achievement', 'concern', 'recommendation', 'pattern', 'goal_progress']
    },
    category: {
      type: String,
      enum: ['heart_rate', 'blood_oxygen', 'activity', 'sleep', 'stress', 'overall_health']
    },
    title: String,
    description: String,
    severity: {
      type: String,
      enum: ['info', 'warning', 'critical']
    },
    confidence: {
      type: Number,
      min: 0,
      max: 1
    },
    actionable: Boolean,
    generatedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Processing Information
  processing: {
    lastCalculated: {
      type: Date,
      default: Date.now
    },
    calculationDuration: Number, // milliseconds
    dataSourcesCount: Number,
    algorithmVersion: String,
    isComplete: {
      type: Boolean,
      default: true
    }
  }
}, {
  timestamps: true,
  collection: 'aggregateddata'
});

// Compound indexes for efficient querying
aggregatedDataSchema.index({ userId: 1, 'period.type': 1, 'period.startTime': -1 });
aggregatedDataSchema.index({ 'period.type': 1, 'period.startTime': -1 });
aggregatedDataSchema.index({ userId: 1, 'healthScores.overall.average': -1 });
aggregatedDataSchema.index({ userId: 1, 'alerts.total': -1 });

// TTL index - keep aggregated data for 10 years
aggregatedDataSchema.index({ 'period.startTime': 1 }, { expireAfterSeconds: 315360000 }); // 10 years

// Virtual for period description
aggregatedDataSchema.virtual('periodDescription').get(function() {
  const start = this.period.startTime;
  const type = this.period.type;
  
  if (type === 'daily') {
    return start.toLocaleDateString();
  } else if (type === 'weekly') {
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`;
  } else if (type === 'monthly') {
    return `${start.getFullYear()}-${String(start.getMonth() + 1).padStart(2, '0')}`;
  } else if (type === 'yearly') {
    return start.getFullYear().toString();
  }
  
  return `${start.toLocaleDateString()} (${type})`;
});

// Method to calculate overall health trend
aggregatedDataSchema.methods.getOverallTrend = function() {
  const comparison = this.comparison?.changes;
  if (!comparison) return 'stable';
  
  let improvementCount = 0;
  let declineCount = 0;
  let totalMetrics = 0;
  
  ['heartRate', 'bloodOxygen', 'activity', 'sleep'].forEach(metric => {
    if (comparison[metric] && comparison[metric].significance) {
      totalMetrics++;
      const significance = comparison[metric].significance;
      if (significance.includes('improvement')) improvementCount++;
      if (significance.includes('decline')) declineCount++;
    }
  });
  
  if (totalMetrics === 0) return 'stable';
  
  const improvementRatio = improvementCount / totalMetrics;
  const declineRatio = declineCount / totalMetrics;
  
  if (improvementRatio >= 0.6) return 'improving';
  if (declineRatio >= 0.6) return 'declining';
  return 'stable';
};

// Method to get critical insights
aggregatedDataSchema.methods.getCriticalInsights = function() {
  return this.insights.filter(insight => insight.severity === 'critical');
};

// Static method to get user's trend data
aggregatedDataSchema.statics.getUserTrends = function(userId, periodType, limit = 12) {
  return this.find({
    userId,
    'period.type': periodType
  })
  .sort({ 'period.startTime': -1 })
  .limit(limit)
  .select('period heartRate.average bloodOxygen.average activity.totalSteps sleep.totalSleepTime healthScores.overall.average');
};

// Static method to get latest aggregation for user
aggregatedDataSchema.statics.getLatestForUser = function(userId, periodType) {
  return this.findOne({
    userId,
    'period.type': periodType
  })
  .sort({ 'period.startTime': -1 });
};

module.exports = mongoose.model('AggregatedData', aggregatedDataSchema);