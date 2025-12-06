const morgan = require('morgan');
const logger = require('../utils/logger');

// Custom token for device ID
morgan.token('device-id', (req) => {
  return req.headers['x-device-id'] || 'unknown';
});

// Custom token for user ID
morgan.token('user-id', (req) => {
  return req.user?.id || 'anonymous';
});

// Custom format for health monitoring
const healthMonitoringFormat = ':remote-addr - :user-id [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent" device-id=:device-id response-time=:response-time ms';

// Skip logging for health checks in production
const skipHealthChecks = (req, res) => {
  return process.env.NODE_ENV === 'production' && req.path === '/health';
};

const loggingMiddleware = morgan(healthMonitoringFormat, {
  stream: logger.stream,
  skip: skipHealthChecks
});

module.exports = loggingMiddleware;