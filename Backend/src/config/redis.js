const redis = require('redis');
const logger = require('../utils/logger');

// Redis client configuration optimized for health monitoring
const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
  
  // Connection Pool Optimization
  connectTimeout: 10000,           // 10 second connection timeout
  lazyConnect: true,              // Don't connect until first command
  keepAlive: 30000,               // Keep connections alive
  
  // Retry Configuration
  retryDelayOnFailover: 100,      // Retry delay on failover
  retryDelayOnClusterDown: 300,   // Retry delay on cluster down
  maxRetriesPerRequest: 3,        // Maximum retries per request
  
  // Performance Optimization
  enableReadyCheck: true,         // Enable ready check for cluster
  enableAutoPipelining: true,     // Auto pipeline commands for better performance
  maxLoadBalanceRetries: 3,       // Load balance retries
  
  // Memory Management
  keyPrefix: 'health_monitor:',   // Prefix all keys for organization
  showFriendlyErrorStack: process.env.NODE_ENV !== 'production'
};

// Create Redis client
const client = redis.createClient({
  url: `redis://${redisConfig.host}:${redisConfig.port}`,
  password: redisConfig.password
});

// Handle Redis connection events
client.on('connect', () => {
  logger.info('Connected to Redis');
});

client.on('error', (err) => {
  logger.error('Redis connection error:', err);
});

client.on('ready', () => {
  logger.info('Redis client ready');
});

client.on('end', () => {
  logger.info('Redis connection ended');
});

// Connect to Redis
const connectRedis = async () => {
  try {
    // Set a timeout for Redis connection
    const connectTimeout = new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Redis connection timeout')), 5000);
    });
    
    await Promise.race([client.connect(), connectTimeout]);
    logger.info('Redis connected successfully');
  } catch (error) {
    logger.warn('Failed to connect to Redis, continuing without cache:', error.message);
    // Don't throw error - app should work without Redis
  }
};

// Optimized cache helper functions for health monitoring
const cache = {
  // Set a key-value pair with optional expiration
  set: async (key, value, expireInSeconds = 3600) => {
    try {
      if (!client.isOpen) return false;
      
      const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
      await client.setEx(key, expireInSeconds, serializedValue);
      return true;
    } catch (error) {
      logger.error('Redis SET error:', error);
      return false;
    }
  },

  // Get a value by key
  get: async (key) => {
    try {
      if (!client.isOpen) return null;
      
      const value = await client.get(key);
      if (!value) return null;
      
      // Try to parse as JSON, return as string if it fails
      try {
        return JSON.parse(value);
      } catch {
        return value;
      }
    } catch (error) {
      logger.error('Redis GET error:', error);
      return null;
    }
  },

  // Multi-get for batch operations
  mget: async (keys) => {
    try {
      if (!client.isOpen) return {};
      
      const values = await client.mGet(keys);
      const result = {};
      
      keys.forEach((key, index) => {
        if (values[index]) {
          try {
            result[key] = JSON.parse(values[index]);
          } catch {
            result[key] = values[index];
          }
        }
      });
      
      return result;
    } catch (error) {
      logger.error('Redis MGET error:', error);
      return {};
    }
  },

  // Multi-set for batch operations
  mset: async (keyValuePairs, expireInSeconds = 3600) => {
    try {
      if (!client.isOpen) return false;
      
      const pipeline = client.multi();
      
      Object.entries(keyValuePairs).forEach(([key, value]) => {
        const serializedValue = typeof value === 'string' ? value : JSON.stringify(value);
        pipeline.setEx(key, expireInSeconds, serializedValue);
      });
      
      await pipeline.exec();
      return true;
    } catch (error) {
      logger.error('Redis MSET error:', error);
      return false;
    }
  },

  // Delete a key
  del: async (key) => {
    try {
      if (!client.isOpen) return false;
      
      await client.del(key);
      return true;
    } catch (error) {
      logger.error('Redis DEL error:', error);
      return false;
    }
  },

  // Delete multiple keys
  mdel: async (keys) => {
    try {
      if (!client.isOpen) return false;
      
      if (keys.length > 0) {
        await client.del(keys);
      }
      return true;
    } catch (error) {
      logger.error('Redis MDEL error:', error);
      return false;
    }
  },

  // Check if a key exists
  exists: async (key) => {
    try {
      if (!client.isOpen) return false;
      
      const exists = await client.exists(key);
      return exists === 1;
    } catch (error) {
      logger.error('Redis EXISTS error:', error);
      return false;
    }
  },

  // Set expiration for a key
  expire: async (key, seconds) => {
    try {
      if (!client.isOpen) return false;
      
      await client.expire(key, seconds);
      return true;
    } catch (error) {
      logger.error('Redis EXPIRE error:', error);
      return false;
    }
  },

  // Increment a numeric value
  incr: async (key) => {
    try {
      if (!client.isOpen) return null;
      
      return await client.incr(key);
    } catch (error) {
      logger.error('Redis INCR error:', error);
      return null;
    }
  },

  // Get keys by pattern
  keys: async (pattern) => {
    try {
      if (!client.isOpen) return [];
      
      return await client.keys(pattern);
    } catch (error) {
      logger.error('Redis KEYS error:', error);
      return [];
    }
  },

  // Health monitoring specific caching functions
  health: {
    // Cache user health metrics
    setUserHealthMetrics: async (userId, metrics, ttl = 300) => {
      const key = `user_health:${userId}`;
      return cache.set(key, metrics, ttl);
    },

    // Get cached user health metrics
    getUserHealthMetrics: async (userId) => {
      const key = `user_health:${userId}`;
      return cache.get(key);
    },

    // Cache sensor data
    setSensorData: async (deviceId, sensorType, data, ttl = 60) => {
      const key = `sensor_data:${deviceId}:${sensorType}`;
      return cache.set(key, data, ttl);
    },

    // Get cached sensor data
    getSensorData: async (deviceId, sensorType) => {
      const key = `sensor_data:${deviceId}:${sensorType}`;
      return cache.get(key);
    },

    // Cache aggregated data
    setAggregatedData: async (userId, period, metric, data, ttl = 1800) => {
      const key = `aggregated:${userId}:${period}:${metric}`;
      return cache.set(key, data, ttl);
    },

    // Get cached aggregated data
    getAggregatedData: async (userId, period, metric) => {
      const key = `aggregated:${userId}:${period}:${metric}`;
      return cache.get(key);
    },

    // Cache real-time dashboard data
    setDashboardData: async (userId, data, ttl = 30) => {
      const key = `dashboard:${userId}`;
      return cache.set(key, data, ttl);
    },

    // Get cached dashboard data
    getDashboardData: async (userId) => {
      const key = `dashboard:${userId}`;
      return cache.get(key);
    },

    // Clear user-related cache
    clearUserCache: async (userId) => {
      const patterns = [
        `user_health:${userId}`,
        `aggregated:${userId}:*`,
        `dashboard:${userId}`
      ];
      
      const keys = [];
      for (const pattern of patterns) {
        const patternKeys = await cache.keys(pattern);
        keys.push(...patternKeys);
      }
      
      if (keys.length > 0) {
        return cache.mdel(keys);
      }
      return true;
    }
  },

  // Performance monitoring
  getStats: async () => {
    try {
      if (!client.isOpen) return null;
      
      const info = await client.info('memory');
      return {
        memoryUsed: info.match(/used_memory:(\d+)/)?.[1],
        memoryPeak: info.match(/used_memory_peak:(\d+)/)?.[1],
        connectedClients: info.match(/connected_clients:(\d+)/)?.[1],
        totalCommands: info.match(/total_commands_processed:(\d+)/)?.[1]
      };
    } catch (error) {
      logger.error('Redis STATS error:', error);
      return null;
    }
  }
};

module.exports = {
  client,
  cache,
  connectRedis
};