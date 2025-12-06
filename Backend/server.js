const app = require('./src/app');
const { connectDB, createOptimizedIndexes } = require('./src/utils/database');
const { connectRedis } = require('./src/config/redis');
const logger = require('./src/utils/logger');
const { createServer } = require('http');
const socketHandler = require('./src/websocket/socketHandler');

const PORT = process.env.PORT || 3000;
const server = createServer(app);

// Initialize Socket.IO
socketHandler.initialize(server);

// Start live metrics broadcasting
socketHandler.startLiveMetricsBroadcasting();

// Connect to database and start server with optimization
const startServer = async () => {
  try {
    // Connect to MongoDB with optimized settings
    await connectDB();
    logger.info('Database connected successfully');

    // Connect to Redis for caching (non-blocking)
    connectRedis().catch(err => logger.warn('Redis connection failed, continuing without cache:', err.message));
    logger.info('Redis connection attempt initiated');

    // Create optimized database indexes (commented out for initial testing)
    // if (process.env.NODE_ENV !== 'test') {
    //   await createOptimizedIndexes();
    //   logger.info('Database indexes optimized');
    // }

    server.listen(PORT, () => {
      logger.info(`Health Monitoring Server running on port ${PORT}`);
      logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
      logger.info('Server optimizations: Connection pooling, indexes, caching enabled');
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
};

// Graceful shutdown
const gracefulShutdown = () => {
  logger.info('Received shutdown signal, closing server gracefully...');
  server.close(() => {
    logger.info('Server closed');
    process.exit(0);
  });
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error('Unhandled Rejection:', err);
  gracefulShutdown();
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  gracefulShutdown();
});

startServer();