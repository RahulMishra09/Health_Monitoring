const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
  // Basic Information
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true,
    maxlength: [50, 'First name cannot exceed 50 characters']
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true,
    maxlength: [50, 'Last name cannot exceed 50 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  phone: {
    type: String,
    match: [/^\+?[1-9]\d{1,14}$/, 'Please enter a valid phone number']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false
  },
  
  // Physical Attributes
  dateOfBirth: {
    type: Date,
    validate: {
      validator: function(date) {
        return date <= new Date();
      },
      message: 'Date of birth cannot be in the future'
    }
  },
  gender: {
    type: String,
    enum: ['male', 'female', 'other', 'prefer_not_to_say'],
    default: 'prefer_not_to_say'
  },
  height: {
    type: Number, // in cm
    min: [30, 'Height must be at least 30cm'],
    max: [300, 'Height cannot exceed 300cm']
  },
  weight: {
    type: Number, // in kg
    min: [1, 'Weight must be at least 1kg'],
    max: [1000, 'Weight cannot exceed 1000kg']
  },
  bloodType: {
    type: String,
    enum: ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']
  },
  
  // Health Profile
  medicalConditions: [{
    condition: String,
    diagnosedDate: Date,
    severity: {
      type: String,
      enum: ['mild', 'moderate', 'severe']
    },
    notes: String
  }],
  medications: [{
    name: String,
    dosage: String,
    frequency: String,
    startDate: Date,
    endDate: Date,
    notes: String
  }],
  allergies: [{
    allergen: String,
    severity: {
      type: String,
      enum: ['mild', 'moderate', 'severe', 'life_threatening']
    },
    reaction: String
  }],
  
  // Emergency Contacts
  emergencyContacts: [{
    name: String,
    relationship: String,
    phone: String,
    email: String,
    isPrimary: {
      type: Boolean,
      default: false
    }
  }],
  
  // Healthcare Providers
  healthcareProviders: [{
    name: String,
    specialty: String,
    phone: String,
    email: String,
    address: String,
    canAccessData: {
      type: Boolean,
      default: false
    }
  }],
  
  // Health Status & Baseline
  healthBaseline: {
    restingHeartRate: {
      value: Number, // bpm
      measuredAt: Date,
      confidence: Number // 0-1
    },
    averageBloodOxygen: {
      value: Number, // percentage
      measuredAt: Date,
      confidence: Number
    },
    baselineActivity: {
      dailySteps: Number,
      weeklyActiveMinutes: Number,
      measuredAt: Date
    },
    sleepPattern: {
      averageSleepDuration: Number, // minutes
      averageBedtime: String, // HH:MM format
      averageWakeTime: String, // HH:MM format
      sleepEfficiency: Number, // percentage
      measuredAt: Date
    },
    stressLevel: {
      baselineScore: Number, // 0-100
      hrvBaseline: Number,
      measuredAt: Date
    },
    bodyTemperature: {
      baselineTemp: Number, // celsius
      measuredAt: Date
    }
  },
  
  // Activity & Fitness Profile
  activityProfile: {
    fitnessLevel: {
      type: String,
      enum: ['sedentary', 'lightly_active', 'moderately_active', 'very_active', 'extremely_active'],
      default: 'lightly_active'
    },
    isAthlete: {
      type: Boolean,
      default: false
    },
    primaryActivities: [{
      activity: String, // running, cycling, swimming, etc.
      frequency: String, // daily, weekly, etc.
      duration: Number, // minutes
      intensity: {
        type: String,
        enum: ['low', 'moderate', 'high']
      }
    }],
    exerciseRestrictions: [String],
    maxHeartRate: Number, // calculated or measured
    targetHeartRateZones: {
      resting: { min: Number, max: Number },
      fatBurning: { min: Number, max: Number },
      cardio: { min: Number, max: Number },
      peak: { min: Number, max: Number }
    }
  },
  
  // Health Thresholds & Alert Preferences
  healthThresholds: {
    heartRate: {
      minAlert: { type: Number, default: 50 }, // bradycardia threshold
      maxAlert: { type: Number, default: 120 }, // tachycardia threshold (resting)
      exerciseMaxAlert: Number, // during exercise
      enableAlerts: { type: Boolean, default: true }
    },
    bloodOxygen: {
      minAlert: { type: Number, default: 95 }, // SpO2 threshold
      criticalAlert: { type: Number, default: 90 },
      enableAlerts: { type: Boolean, default: true }
    },
    bodyTemperature: {
      minAlert: { type: Number, default: 35.0 }, // hypothermia
      feverAlert: { type: Number, default: 38.0 }, // fever
      highFeverAlert: { type: Number, default: 39.0 }, // high fever
      enableAlerts: { type: Boolean, default: true }
    },
    activity: {
      inactivityAlert: { type: Number, default: 240 }, // minutes of inactivity
      dailyStepsGoal: { type: Number, default: 10000 },
      enableAlerts: { type: Boolean, default: true }
    },
    sleep: {
      minSleepAlert: { type: Number, default: 6 }, // hours
      bedtimeReminder: String, // HH:MM format
      enableAlerts: { type: Boolean, default: true }
    }
  },
  
  // ML Model Preferences
  mlPreferences: {
    personalizationEnabled: { type: Boolean, default: true },
    dataLearningEnabled: { type: Boolean, default: true },
    anomalyDetectionSensitivity: {
      type: String,
      enum: ['low', 'medium', 'high'],
      default: 'medium'
    },
    predictiveAnalysisEnabled: { type: Boolean, default: true },
    modelVersion: { type: String, default: '2.0.0' }
  },
  
  // Health Trends & Analytics
  healthTrends: {
    lastUpdated: Date,
    heartRateTrend: {
      direction: { type: String, enum: ['improving', 'stable', 'declining'] },
      changePercent: Number,
      confidence: Number
    },
    activityTrend: {
      direction: { type: String, enum: ['improving', 'stable', 'declining'] },
      changePercent: Number,
      confidence: Number
    },
    sleepQualityTrend: {
      direction: { type: String, enum: ['improving', 'stable', 'declining'] },
      changePercent: Number,
      confidence: Number
    },
    overallHealthScore: {
      score: { type: Number, min: 0, max: 100 },
      lastCalculated: Date,
      components: {
        cardiovascular: Number,
        respiratory: Number,
        activity: Number,
        sleep: Number,
        stress: Number
      }
    }
  },
  
  // Goals & Preferences
  healthGoals: [{
    type: {
      type: String,
      enum: ['weight_loss', 'weight_gain', 'fitness', 'heart_health', 'sleep', 'stress', 'blood_pressure', 'steps', 'active_minutes', 'other']
    },
    target: String,
    currentValue: Number,
    targetValue: Number,
    unit: String,
    targetDate: Date,
    progress: {
      percentage: { type: Number, default: 0 },
      lastUpdated: Date
    },
    milestones: [{
      value: Number,
      achievedAt: Date,
      description: String
    }],
    isActive: {
      type: Boolean,
      default: true
    }
  }],
  
  // Notification Preferences
  notifications: {
    email: {
      enabled: { type: Boolean, default: true },
      frequency: {
        type: String,
        enum: ['immediate', 'daily', 'weekly', 'never'],
        default: 'daily'
      }
    },
    sms: {
      enabled: { type: Boolean, default: false },
      emergencyOnly: { type: Boolean, default: true }
    },
    push: {
      enabled: { type: Boolean, default: true },
      healthAlerts: { type: Boolean, default: true },
      reminders: { type: Boolean, default: true }
    }
  },
  
  // Privacy Settings
  privacy: {
    dataSharing: {
      researchers: { type: Boolean, default: false },
      healthcareProviders: { type: Boolean, default: false },
      anonymousAnalytics: { type: Boolean, default: true }
    },
    profileVisibility: {
      type: String,
      enum: ['public', 'friends', 'private'],
      default: 'private'
    }
  },
  
  // Account Status
  role: {
    type: String,
    enum: ['user', 'healthcare_provider', 'admin'],
    default: 'user'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  
  // Authentication
  refreshTokens: [{
    token: String,
    createdAt: {
      type: Date,
      default: Date.now
    },
    expiresAt: Date,
    isRevoked: {
      type: Boolean,
      default: false
    }
  }],
  
  // Verification
  emailVerificationToken: String,
  emailVerificationExpires: Date,
  passwordResetToken: String,
  passwordResetExpires: Date,
  
  // Login tracking
  lastLogin: Date,
  loginAttempts: {
    count: {
      type: Number,
      default: 0
    },
    lastAttempt: Date,
    lockUntil: Date
  },
  
  // Devices
  connectedDevices: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Device'
  }],
  
  // Timezone
  timezone: {
    type: String,
    default: 'UTC'
  },
  
  // Profile Image
  profileImage: {
    url: String,
    publicId: String
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for age
userSchema.virtual('age').get(function() {
  if (!this.dateOfBirth) return null;
  const today = new Date();
  const birthDate = new Date(this.dateOfBirth);
  let age = today.getFullYear() - birthDate.getFullYear();
  const monthDiff = today.getMonth() - birthDate.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age;
});

// Virtual for BMI
userSchema.virtual('bmi').get(function() {
  if (!this.weight || !this.height) return null;
  const heightInMeters = this.height / 100;
  return Math.round((this.weight / (heightInMeters * heightInMeters)) * 10) / 10;
});

// Virtual for BMI category
userSchema.virtual('bmiCategory').get(function() {
  const bmi = this.bmi;
  if (!bmi) return null;
  
  if (bmi < 18.5) return 'underweight';
  if (bmi < 25) return 'normal';
  if (bmi < 30) return 'overweight';
  return 'obese';
});

// Virtual for calculated max heart rate (age-based)
userSchema.virtual('calculatedMaxHeartRate').get(function() {
  if (!this.age) return null;
  return 220 - this.age;
});

// Virtual for target heart rate zones (if not manually set)
userSchema.virtual('calculatedHeartRateZones').get(function() {
  const maxHR = this.activityProfile?.maxHeartRate || this.calculatedMaxHeartRate;
  const restingHR = this.healthBaseline?.restingHeartRate?.value || 70;
  
  if (!maxHR) return null;
  
  const reserve = maxHR - restingHR;
  
  return {
    resting: { min: restingHR - 10, max: restingHR + 10 },
    fatBurning: { 
      min: Math.round(restingHR + (reserve * 0.5)), 
      max: Math.round(restingHR + (reserve * 0.6)) 
    },
    cardio: { 
      min: Math.round(restingHR + (reserve * 0.6)), 
      max: Math.round(restingHR + (reserve * 0.7)) 
    },
    peak: { 
      min: Math.round(restingHR + (reserve * 0.7)), 
      max: Math.round(restingHR + (reserve * 0.85)) 
    }
  };
});

// Virtual for health profile completeness
userSchema.virtual('profileCompleteness').get(function() {
  let completedFields = 0;
  const totalFields = 15;
  
  // Basic info
  if (this.firstName && this.lastName) completedFields++;
  if (this.email) completedFields++;
  if (this.phone) completedFields++;
  
  // Physical attributes
  if (this.dateOfBirth) completedFields++;
  if (this.gender && this.gender !== 'prefer_not_to_say') completedFields++;
  if (this.height) completedFields++;
  if (this.weight) completedFields++;
  
  // Health baseline
  if (this.healthBaseline?.restingHeartRate?.value) completedFields++;
  if (this.healthBaseline?.baselineActivity?.dailySteps) completedFields++;
  if (this.healthBaseline?.sleepPattern?.averageSleepDuration) completedFields++;
  
  // Activity profile
  if (this.activityProfile?.fitnessLevel) completedFields++;
  
  // Goals
  if (this.healthGoals && this.healthGoals.length > 0) completedFields++;
  
  // Emergency contact
  if (this.emergencyContacts && this.emergencyContacts.length > 0) completedFields++;
  
  // Thresholds
  if (this.healthThresholds?.heartRate?.minAlert) completedFields++;
  if (this.healthThresholds?.activity?.dailyStepsGoal) completedFields++;
  
  return Math.round((completedFields / totalFields) * 100);
});

// Virtual for active health goals
userSchema.virtual('activeHealthGoals').get(function() {
  if (!this.healthGoals) return [];
  return this.healthGoals.filter(goal => goal.isActive);
});

// Indexes
userSchema.index({ email: 1 });
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ 'refreshTokens.token': 1 });
userSchema.index({ emailVerificationToken: 1 });
userSchema.index({ passwordResetToken: 1 });

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  // Only hash password if it has been modified
  if (!this.isModified('password')) return next();
  
  try {
    // Hash password with salt rounds from environment or default 12
    const saltRounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
    this.password = await bcrypt.hash(this.password, saltRounds);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to check password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// Method to generate email verification token
userSchema.methods.generateEmailVerificationToken = function() {
  const token = crypto.randomBytes(32).toString('hex');
  this.emailVerificationToken = crypto.createHash('sha256').update(token).digest('hex');
  this.emailVerificationExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  return token;
};

// Method to generate password reset token
userSchema.methods.generatePasswordResetToken = function() {
  const token = crypto.randomBytes(32).toString('hex');
  this.passwordResetToken = crypto.createHash('sha256').update(token).digest('hex');
  this.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
  return token;
};

// Method to add refresh token
userSchema.methods.addRefreshToken = function(token, expiresIn = '7d') {
  const expirationTime = new Date();
  expirationTime.setTime(expirationTime.getTime() + (7 * 24 * 60 * 60 * 1000)); // 7 days
  
  this.refreshTokens.push({
    token,
    expiresAt: expirationTime
  });
  
  // Keep only the latest 5 refresh tokens
  if (this.refreshTokens.length > 5) {
    this.refreshTokens = this.refreshTokens.slice(-5);
  }
};

// Method to remove refresh token
userSchema.methods.removeRefreshToken = function(token) {
  this.refreshTokens = this.refreshTokens.filter(rt => rt.token !== token);
};

// Method to check if account is locked
userSchema.methods.isLocked = function() {
  return !!(this.loginAttempts.lockUntil && this.loginAttempts.lockUntil > Date.now());
};

// Method to increment login attempts
userSchema.methods.incrementLoginAttempts = function() {
  // Reset attempts if lock has expired
  if (this.loginAttempts.lockUntil && this.loginAttempts.lockUntil <= Date.now()) {
    return this.updateOne({
      $unset: {
        'loginAttempts.lockUntil': 1
      },
      $set: {
        'loginAttempts.count': 1,
        'loginAttempts.lastAttempt': Date.now()
      }
    });
  }
  
  const updates = {
    $inc: {
      'loginAttempts.count': 1
    },
    $set: {
      'loginAttempts.lastAttempt': Date.now()
    }
  };
  
  // Lock account after 5 failed attempts for 2 hours
  if (this.loginAttempts.count + 1 >= 5 && !this.isLocked()) {
    updates.$set['loginAttempts.lockUntil'] = Date.now() + 2 * 60 * 60 * 1000; // 2 hours
  }
  
  return this.updateOne(updates);
};

// Method to reset login attempts
userSchema.methods.resetLoginAttempts = function() {
  return this.updateOne({
    $unset: {
      'loginAttempts.count': 1,
      'loginAttempts.lastAttempt': 1,
      'loginAttempts.lockUntil': 1
    },
    $set: {
      lastLogin: Date.now()
    }
  });
};

// Method to update health baseline from recent data
userSchema.methods.updateHealthBaseline = function(healthData) {
  const updates = {};
  
  if (healthData.restingHeartRate) {
    updates['healthBaseline.restingHeartRate'] = {
      value: healthData.restingHeartRate,
      measuredAt: new Date(),
      confidence: healthData.heartRateConfidence || 0.8
    };
  }
  
  if (healthData.averageBloodOxygen) {
    updates['healthBaseline.averageBloodOxygen'] = {
      value: healthData.averageBloodOxygen,
      measuredAt: new Date(),
      confidence: healthData.bloodOxygenConfidence || 0.8
    };
  }
  
  if (healthData.dailySteps || healthData.weeklyActiveMinutes) {
    updates['healthBaseline.baselineActivity'] = {
      ...(this.healthBaseline?.baselineActivity || {}),
      ...(healthData.dailySteps && { dailySteps: healthData.dailySteps }),
      ...(healthData.weeklyActiveMinutes && { weeklyActiveMinutes: healthData.weeklyActiveMinutes }),
      measuredAt: new Date()
    };
  }
  
  if (healthData.sleepData) {
    updates['healthBaseline.sleepPattern'] = {
      ...(this.healthBaseline?.sleepPattern || {}),
      ...healthData.sleepData,
      measuredAt: new Date()
    };
  }
  
  if (healthData.stressLevel || healthData.hrvBaseline) {
    updates['healthBaseline.stressLevel'] = {
      ...(this.healthBaseline?.stressLevel || {}),
      ...(healthData.stressLevel && { baselineScore: healthData.stressLevel }),
      ...(healthData.hrvBaseline && { hrvBaseline: healthData.hrvBaseline }),
      measuredAt: new Date()
    };
  }
  
  return this.updateOne({ $set: updates });
};

// Method to update health trends
userSchema.methods.updateHealthTrends = function(trendData) {
  const updates = {
    'healthTrends.lastUpdated': new Date()
  };
  
  if (trendData.heartRate) {
    updates['healthTrends.heartRateTrend'] = trendData.heartRate;
  }
  
  if (trendData.activity) {
    updates['healthTrends.activityTrend'] = trendData.activity;
  }
  
  if (trendData.sleepQuality) {
    updates['healthTrends.sleepQualityTrend'] = trendData.sleepQuality;
  }
  
  if (trendData.overallHealthScore) {
    updates['healthTrends.overallHealthScore'] = {
      ...trendData.overallHealthScore,
      lastCalculated: new Date()
    };
  }
  
  return this.updateOne({ $set: updates });
};

// Method to add or update health goal
userSchema.methods.updateHealthGoal = function(goalData) {
  const existingGoalIndex = this.healthGoals.findIndex(
    goal => goal.type === goalData.type && goal.isActive
  );
  
  if (existingGoalIndex >= 0) {
    // Update existing goal
    this.healthGoals[existingGoalIndex] = {
      ...this.healthGoals[existingGoalIndex],
      ...goalData,
      progress: {
        ...this.healthGoals[existingGoalIndex].progress,
        ...goalData.progress,
        lastUpdated: new Date()
      }
    };
  } else {
    // Add new goal
    this.healthGoals.push({
      ...goalData,
      progress: {
        percentage: 0,
        lastUpdated: new Date(),
        ...goalData.progress
      }
    });
  }
  
  return this.save();
};

// Method to calculate goal progress
userSchema.methods.calculateGoalProgress = function(goalType, currentValue) {
  const goal = this.healthGoals.find(g => g.type === goalType && g.isActive);
  if (!goal || !goal.targetValue) return null;
  
  const progress = Math.min(100, Math.max(0, (currentValue / goal.targetValue) * 100));
  
  // Update goal progress
  goal.currentValue = currentValue;
  goal.progress.percentage = Math.round(progress);
  goal.progress.lastUpdated = new Date();
  
  // Check for milestones
  const milestoneValues = [25, 50, 75, 100]; // percentage milestones
  const currentPercentage = Math.floor(progress);
  
  milestoneValues.forEach(milestone => {
    const alreadyAchieved = goal.milestones.some(m => m.value === milestone);
    if (currentPercentage >= milestone && !alreadyAchieved) {
      goal.milestones.push({
        value: milestone,
        achievedAt: new Date(),
        description: `${milestone}% of goal achieved`
      });
    }
  });
  
  return progress;
};

// Method to get personalized health thresholds
userSchema.methods.getPersonalizedThresholds = function() {
  const baseThresholds = this.healthThresholds;
  const age = this.age;
  const isAthlete = this.activityProfile?.isAthlete;
  const fitnessLevel = this.activityProfile?.fitnessLevel;
  
  // Adjust thresholds based on user profile
  const personalizedThresholds = JSON.parse(JSON.stringify(baseThresholds));
  
  if (age && personalizedThresholds.heartRate) {
    // Adjust heart rate thresholds for age
    if (age > 65) {
      personalizedThresholds.heartRate.minAlert = Math.max(45, personalizedThresholds.heartRate.minAlert - 5);
    }
    
    // Adjust for fitness level
    if (isAthlete || fitnessLevel === 'very_active' || fitnessLevel === 'extremely_active') {
      personalizedThresholds.heartRate.minAlert = Math.max(40, personalizedThresholds.heartRate.minAlert - 10);
    }
  }
  
  // Adjust activity thresholds based on fitness level
  if (personalizedThresholds.activity && fitnessLevel) {
    const stepMultipliers = {
      'sedentary': 0.7,
      'lightly_active': 0.8,
      'moderately_active': 1.0,
      'very_active': 1.3,
      'extremely_active': 1.5
    };
    
    const multiplier = stepMultipliers[fitnessLevel] || 1.0;
    personalizedThresholds.activity.dailyStepsGoal = Math.round(
      personalizedThresholds.activity.dailyStepsGoal * multiplier
    );
  }
  
  return personalizedThresholds;
};

// Method to check if user needs baseline establishment
userSchema.methods.needsBaselineEstablishment = function() {
  const baseline = this.healthBaseline;
  const oneWeekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  
  return !baseline?.restingHeartRate?.measuredAt || 
         baseline.restingHeartRate.measuredAt < oneWeekAgo ||
         !baseline?.baselineActivity?.measuredAt ||
         baseline.baselineActivity.measuredAt < oneWeekAgo;
};

// Method to get health summary for dashboard
userSchema.methods.getHealthSummary = function() {
  return {
    profile: {
      age: this.age,
      bmi: this.bmi,
      bmiCategory: this.bmiCategory,
      fitnessLevel: this.activityProfile?.fitnessLevel,
      profileCompleteness: this.profileCompleteness
    },
    baseline: this.healthBaseline,
    trends: this.healthTrends,
    activeGoals: this.activeHealthGoals,
    thresholds: this.getPersonalizedThresholds(),
    needsBaseline: this.needsBaselineEstablishment()
  };
};

module.exports = mongoose.model('User', userSchema);