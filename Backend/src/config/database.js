const mongoose = require('mongoose');
const logger = require('../utils/logger');

const connectDB = async () => {
  try {
    const mongoURI = process.env.NODE_ENV === 'test' 
      ? process.env.MONGODB_URI_TEST 
      : process.env.MONGODB_URI;

    // Optimized connection options for high-performance health monitoring
    const options = {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      
      // Connection Pool Optimization
      maxPoolSize: 50,                    // Increased for high concurrency
      minPoolSize: 5,                     // Maintain minimum connections
      maxIdleTimeMS: 30000,               // Close connections after 30s idle
      
      // Timeout Optimization
      serverSelectionTimeoutMS: 5000,     // Server selection timeout
      socketTimeoutMS: 0,                 // Disable socket timeout for long operations
      connectTimeoutMS: 10000,            // Connection timeout
      
      // Buffer Optimization (deprecated options removed)
      bufferCommands: false,              // Disable mongoose buffering
      
      // Write Concern Optimization
      writeConcern: {
        w: 1,                             // Acknowledge writes from primary only
        j: false,                         // Don't wait for journal confirmation (faster)
        wtimeout: 5000                    // Write timeout
      },
      
      // Read Preference Optimization
      readPreference: 'primary',          // Always read from primary for consistency
      readConcern: { level: 'local' },    // Use local read concern for better performance
      
      // Compression
      compressors: ['zlib'],              // Enable compression for network traffic
      zlibCompressionLevel: 6,            // Balanced compression level
      
      // Auto Index Creation
      autoIndex: process.env.NODE_ENV !== 'production', // Disable in production
      autoCreate: true                    // Auto-create collections
    };

    await mongoose.connect(mongoURI, options);
    
    // Set mongoose optimizations
    mongoose.set('strictQuery', true);           // Better query performance
    mongoose.set('sanitizeFilter', true);        // Auto-sanitize filters
    mongoose.set('runValidators', true);         // Always run validators
    
    // Optimize for production
    if (process.env.NODE_ENV === 'production') {
      mongoose.set('debug', false);              // Disable debug mode
      mongoose.set('bufferCommands', false);     // Disable command buffering
    }
    
    logger.info(`MongoDB connected: ${mongoose.connection.host}`);
    logger.info(`Database optimization settings: Pool Size: ${options.maxPoolSize}, Write Concern: w=${options.writeConcern.w}`);
    
    // Handle connection events
    mongoose.connection.on('error', (err) => {
      logger.error('MongoDB connection error:', err);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      logger.info('MongoDB reconnected');
    });
    
    // Performance monitoring events
    mongoose.connection.on('fullsetup', () => {
      logger.info('MongoDB replica set connection established');
    });
    
    mongoose.connection.on('timeout', () => {
      logger.warn('MongoDB connection timeout');
    });
    
    mongoose.connection.on('close', () => {
      logger.warn('MongoDB connection closed');
    });

  } catch (error) {
    logger.error('Database connection failed:', error);
    throw error;
  }
};

const disconnectDB = async () => {
  try {
    await mongoose.connection.close();
    logger.info('Database connection closed');
  } catch (error) {
    logger.error('Error closing database connection:', error);
    throw error;
  }
};

module.exports = {
  connectDB,
  disconnectDB
};