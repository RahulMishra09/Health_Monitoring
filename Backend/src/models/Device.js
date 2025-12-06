const mongoose = require('mongoose');
const crypto = require('crypto');

const deviceSchema = new mongoose.Schema({
  deviceId: {
    type: String,
    required: [true, 'Device ID is required'],
    unique: true,
    trim: true
  },
  name: {
    type: String,
    required: [true, 'Device name is required'],
    trim: true
  },
  type: {
    type: String,
    enum: ['health_monitor', 'sensor_hub', 'mobile_app', 'wearable'],
    required: true
  },
  manufacturer: String,
  model: String,
  firmwareVersion: String,
  
  // API Key for authentication
  apiKey: {
    type: String,
    required: true,
    select: false
  },
  
  // Owner information
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Device status
  isActive: {
    type: Boolean,
    default: true
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  lastSeen: Date,
  
  // Device configuration
  sensors: [{
    type: {
      type: String,
      enum: ['MAX30102', 'MPU6050', 'temperature', 'humidity', 'pressure']
    },
    enabled: {
      type: Boolean,
      default: true
    },
    calibration: {
      offset: { type: Number, default: 0 },
      scale: { type: Number, default: 1 }
    }
  }],
  
  // Data collection settings
  dataCollection: {
    interval: {
      type: Number,
      default: 1000, // milliseconds
      min: 100,
      max: 60000
    },
    batchSize: {
      type: Number,
      default: 10,
      min: 1,
      max: 1000
    }
  },
  
  // Location information
  location: {
    name: String,
    coordinates: {
      latitude: Number,
      longitude: Number
    }
  },
  
  // Statistics
  stats: {
    totalDataPoints: {
      type: Number,
      default: 0
    },
    lastDataReceived: Date,
    averageBatteryLevel: Number
  }
}, {
  timestamps: true
});

// Indexes
deviceSchema.index({ deviceId: 1 });
deviceSchema.index({ userId: 1, isActive: 1 });
deviceSchema.index({ apiKey: 1 });

// Pre-save middleware to generate API key
deviceSchema.pre('save', function(next) {
  if (!this.apiKey) {
    this.apiKey = crypto.randomBytes(32).toString('hex');
  }
  next();
});

// Method to update last seen
deviceSchema.methods.updateLastSeen = function() {
  this.lastSeen = new Date();
  this.isOnline = true;
  return this.save();
};

// Method to set offline
deviceSchema.methods.setOffline = function() {
  this.isOnline = false;
  return this.save();
};

module.exports = mongoose.model('Device', deviceSchema);