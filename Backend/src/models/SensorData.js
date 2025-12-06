const mongoose = require('mongoose');

const sensorDataSchema = new mongoose.Schema({
  // Device and User Information
  deviceId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device',
    required: true
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Sensor Type
  sensorType: {
    type: String,
    enum: ['MAX30102', 'MPU6050', 'temperature', 'humidity', 'pressure'],
    required: true
  },
  
  // Timestamp (when data was collected by sensor)
  timestamp: {
    type: Date,
    required: true,
    index: true
  },
  
  // Server timestamp (when data was received)
  receivedAt: {
    type: Date,
    default: Date.now,
    index: true
  },
  
  // MAX30102 Heart Rate and SpO2 Sensor Data
  heartRate: {
    redLED: Number,     // Raw red LED values
    irLED: Number,      // Raw IR LED values
    temperature: Number  // Sensor temperature
  },
  
  // MPU6050 Accelerometer and Gyroscope Data
  motion: {
    accelerometer: {
      x: Number,
      y: Number,
      z: Number,
      magnitude: Number  // Calculated magnitude
    },
    gyroscope: {
      x: Number,
      y: Number,
      z: Number,
      magnitude: Number  // Calculated magnitude
    },
    temperature: Number
  },
  
  // Environmental Sensors
  environment: {
    temperature: Number,   // Ambient temperature in Celsius
    humidity: Number,      // Relative humidity percentage
    pressure: Number       // Atmospheric pressure in hPa
  },
  
  // Data Quality Indicators
  quality: {
    signalStrength: {
      type: Number,
      min: 0,
      max: 100
    },
    noiseLevel: {
      type: Number,
      min: 0,
      max: 100
    },
    isCalibrated: {
      type: Boolean,
      default: false
    },
    batteryLevel: {
      type: Number,
      min: 0,
      max: 100
    }
  },
  
  // Processing Status
  processing: {
    isProcessed: {
      type: Boolean,
      default: false,
      index: true
    },
    processedAt: Date,
    hasAnomalies: {
      type: Boolean,
      default: false,
      index: true
    },
    anomalies: [{
      type: {
        type: String,
        enum: ['outlier', 'missing_data', 'sensor_fault', 'calibration_error', 'signal_noise']
      },
      severity: {
        type: String,
        enum: ['low', 'medium', 'high', 'critical']
      },
      description: String,
      detectedAt: {
        type: Date,
        default: Date.now
      }
    }],
    corrections: [{
      field: String,
      originalValue: mongoose.Schema.Types.Mixed,
      correctedValue: mongoose.Schema.Types.Mixed,
      method: String,
      confidence: {
        type: Number,
        min: 0,
        max: 1
      },
      appliedAt: {
        type: Date,
        default: Date.now
      }
    }]
  },
  
  // Location data (if available)
  location: {
    latitude: Number,
    longitude: Number,
    altitude: Number,
    accuracy: Number
  },
  
  // Batch information (for bulk uploads)
  batch: {
    id: String,
    sequence: Number,
    totalCount: Number
  },
  
  // Metadata
  metadata: {
    firmwareVersion: String,
    sensorModel: String,
    samplingRate: Number,
    tags: [String],
    notes: String
  }
}, {
  timestamps: true,
  // Optimize for time-series queries
  collection: 'sensordata'
});

// Compound indexes for efficient queries
sensorDataSchema.index({ userId: 1, timestamp: -1 });
sensorDataSchema.index({ deviceId: 1, timestamp: -1 });
sensorDataSchema.index({ sensorType: 1, timestamp: -1 });
sensorDataSchema.index({ userId: 1, sensorType: 1, timestamp: -1 });
sensorDataSchema.index({ 'processing.isProcessed': 1, timestamp: -1 });
sensorDataSchema.index({ 'processing.hasAnomalies': 1, timestamp: -1 });

// TTL index for data retention (optional - remove old data after 2 years)
sensorDataSchema.index({ timestamp: 1 }, { expireAfterSeconds: 63072000 }); // 2 years in seconds

// Virtual for data age
sensorDataSchema.virtual('dataAge').get(function() {
  return Date.now() - this.timestamp;
});

// Method to check if data is stale
sensorDataSchema.methods.isStale = function(thresholdMs = 300000) { // 5 minutes default
  return (Date.now() - this.receivedAt) > thresholdMs;
};

// Method to calculate motion intensity
sensorDataSchema.methods.getMotionIntensity = function() {
  if (!this.motion || !this.motion.accelerometer) return 0;
  
  const { x, y, z } = this.motion.accelerometer;
  return Math.sqrt(x * x + y * y + z * z);
};

// Static method to get recent data for a user
sensorDataSchema.statics.getRecentData = function(userId, sensorType, limitMinutes = 60) {
  const timeThreshold = new Date(Date.now() - limitMinutes * 60 * 1000);
  
  const query = {
    userId,
    timestamp: { $gte: timeThreshold }
  };
  
  if (sensorType) {
    query.sensorType = sensorType;
  }
  
  return this.find(query).sort({ timestamp: -1 }).limit(1000);
};

// Static method to get data in time range
sensorDataSchema.statics.getDataInRange = function(userId, startTime, endTime, sensorType) {
  const query = {
    userId,
    timestamp: {
      $gte: new Date(startTime),
      $lte: new Date(endTime)
    }
  };
  
  if (sensorType) {
    query.sensorType = sensorType;
  }
  
  return this.find(query).sort({ timestamp: 1 });
};

module.exports = mongoose.model('SensorData', sensorDataSchema);