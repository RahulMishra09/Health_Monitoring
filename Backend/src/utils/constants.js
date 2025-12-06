// Health monitoring system constants

// Sensor types
const SENSOR_TYPES = {
  MAX30102: 'MAX30102',
  MPU6050: 'MPU6050',
  TEMPERATURE: 'temperature',
  HUMIDITY: 'humidity',
  PRESSURE: 'pressure'
};

// Device types
const DEVICE_TYPES = {
  HEALTH_MONITOR: 'health_monitor',
  SENSOR_HUB: 'sensor_hub',
  MOBILE_APP: 'mobile_app',
  WEARABLE: 'wearable'
};

// User roles
const USER_ROLES = {
  USER: 'user',
  HEALTHCARE_PROVIDER: 'healthcare_provider',
  ADMIN: 'admin'
};

// Alert types
const ALERT_TYPES = {
  HEART_RATE_HIGH: 'heart_rate_high',
  HEART_RATE_LOW: 'heart_rate_low',
  HEART_RATE_IRREGULAR: 'heart_rate_irregular',
  BLOOD_OXYGEN_LOW: 'blood_oxygen_low',
  BLOOD_OXYGEN_CRITICAL: 'blood_oxygen_critical',
  FALL_DETECTED: 'fall_detected',
  NO_MOVEMENT: 'no_movement',
  TEMPERATURE_HIGH: 'temperature_high',
  TEMPERATURE_LOW: 'temperature_low',
  STRESS_HIGH: 'stress_high',
  DEVICE_OFFLINE: 'device_offline',
  DATA_ANOMALY: 'data_anomaly',
  EMERGENCY: 'emergency_contact'
};

// Alert severities
const ALERT_SEVERITIES = {
  INFO: 'info',
  WARNING: 'warning',
  CRITICAL: 'critical',
  EMERGENCY: 'emergency'
};

// Activity types
const ACTIVITY_TYPES = {
  SEDENTARY: 'sedentary',
  LIGHT: 'light',
  MODERATE: 'moderate',
  VIGOROUS: 'vigorous',
  SLEEPING: 'sleeping',
  UNKNOWN: 'unknown'
};

// Sleep stages
const SLEEP_STAGES = {
  AWAKE: 'awake',
  LIGHT: 'light',
  DEEP: 'deep',
  REM: 'rem',
  UNKNOWN: 'unknown'
};

// Health score categories
const HEALTH_CATEGORIES = {
  EXCELLENT: 'excellent',
  GOOD: 'good',
  FAIR: 'fair',
  POOR: 'poor',
  CRITICAL: 'critical'
};

// Time periods for aggregation
const TIME_PERIODS = {
  HOURLY: 'hourly',
  DAILY: 'daily',
  WEEKLY: 'weekly',
  MONTHLY: 'monthly',
  YEARLY: 'yearly'
};

// Normal ranges for health metrics
const HEALTH_RANGES = {
  HEART_RATE: {
    RESTING_MIN: 60,
    RESTING_MAX: 100,
    MAX_SAFE: 220 // Age-adjusted max should be calculated
  },
  BLOOD_OXYGEN: {
    NORMAL_MIN: 95,
    CONCERNING: 90,
    CRITICAL: 85
  },
  BODY_TEMPERATURE: {
    NORMAL_MIN: 36.1, // Celsius
    NORMAL_MAX: 37.2,
    FEVER: 38.0,
    HIGH_FEVER: 39.0
  }
};

// API response codes
const RESPONSE_CODES = {
  SUCCESS: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  VALIDATION_ERROR: 422,
  RATE_LIMITED: 429,
  INTERNAL_ERROR: 500,
  SERVICE_UNAVAILABLE: 503
};

// Cache keys
const CACHE_KEYS = {
  USER_PROFILE: (userId) => `user:profile:${userId}`,
  USER_DEVICES: (userId) => `user:devices:${userId}`,
  LATEST_METRICS: (userId) => `metrics:latest:${userId}`,
  DEVICE_STATUS: (deviceId) => `device:status:${deviceId}`,
  HEALTH_SUMMARY: (userId) => `health:summary:${userId}`,
  ALERTS: (userId) => `alerts:active:${userId}`
};

// Cache TTL (Time To Live) in seconds
const CACHE_TTL = {
  SHORT: 300,      // 5 minutes
  MEDIUM: 1800,    // 30 minutes
  LONG: 3600,      // 1 hour
  VERY_LONG: 86400 // 24 hours
};

// Data validation limits
const VALIDATION_LIMITS = {
  MAX_BATCH_SIZE: 1000,
  MAX_QUERY_LIMIT: 10000,
  MAX_EXPORT_DAYS: 365,
  MIN_PASSWORD_LENGTH: 8,
  MAX_DEVICE_NAME_LENGTH: 100,
  MAX_ALERT_MESSAGE_LENGTH: 1000
};

// System configuration
const SYSTEM_CONFIG = {
  DEFAULT_TIMEZONE: 'UTC',
  DEFAULT_LANGUAGE: 'en',
  MAX_FAILED_LOGIN_ATTEMPTS: 5,
  ACCOUNT_LOCK_DURATION_HOURS: 2,
  TOKEN_CLEANUP_INTERVAL_HOURS: 24,
  DATA_RETENTION_YEARS: 7
};

module.exports = {
  SENSOR_TYPES,
  DEVICE_TYPES,
  USER_ROLES,
  ALERT_TYPES,
  ALERT_SEVERITIES,
  ACTIVITY_TYPES,
  SLEEP_STAGES,
  HEALTH_CATEGORIES,
  TIME_PERIODS,
  HEALTH_RANGES,
  RESPONSE_CODES,
  CACHE_KEYS,
  CACHE_TTL,
  VALIDATION_LIMITS,
  SYSTEM_CONFIG
};