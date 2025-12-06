const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
const WS_BASE_URL = import.meta.env.VITE_WS_URL || 'ws://localhost:3000';

export const API_CONFIG = {
  BASE_URL: API_BASE_URL,
  WS_URL: WS_BASE_URL,
  ENDPOINTS: {
    // Authentication
    REGISTER: '/api/auth/register',
    LOGIN: '/api/auth/login',
    LOGOUT: '/api/auth/logout',
    REFRESH_TOKEN: '/api/auth/refresh-token',

    // Health Data
    HEALTH_STATUS: '/api/health/status',
    LATEST_METRICS: '/api/health/metrics/latest',
    HEART_RATE: '/api/health/heart-rate',
    BLOOD_OXYGEN: '/api/health/blood-oxygen',
    ACTIVITY: '/api/health/activity',
    SLEEP: '/api/health/sleep',
    TRENDS: '/api/health/trends',

    // Sensor Data
    SENSOR_SINGLE: '/api/sensors/data/single',
    SENSOR_BATCH: '/api/sensors/data/batch',
    SENSOR_HISTORY: '/api/sensors/data/history',
    SENSOR_RECENT: '/api/sensors/data/recent',
    SENSOR_STATUS: '/api/sensors/status',
    SENSOR_CALIBRATE: '/api/sensors/calibrate',

    // Analytics
    ANALYTICS_SUMMARY: '/api/analytics/summary',
    ANALYTICS_TRENDS: '/api/analytics/trends',
    ANALYTICS_AGGREGATED: '/api/analytics/aggregated',
    ANALYTICS_INSIGHTS: '/api/analytics/insights',
    ANALYTICS_COMPARISON: '/api/analytics/comparison',

    // User
    USER_PROFILE: '/api/users/profile',
    USER_DEVICES: '/api/users/devices',
    USER_ALERTS: '/api/users/alerts',
    USER_SETTINGS: '/api/users/settings',

    // Real-time
    REALTIME_DASHBOARD: '/api/realtime/dashboard',
    REALTIME_STREAM_STATUS: '/api/realtime/stream/status',
  }
};

export default API_CONFIG;
