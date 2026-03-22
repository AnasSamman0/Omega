/**
 * =============================================================================
 *  REST Server
 *  Express server setup and configuration
 * =============================================================================
 */

"use strict";

const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const compression = require('compression');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class RESTServer {
  constructor() {
    this.app = express();
    this.server = null;
    this.config = {
      port: 3001,
      host: 'localhost',
      environment: 'development'
    };
  }

  /**
   * Initialize REST server
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Setup Express app
      this.setupExpress();
      
      // Setup middleware
      this.setupMiddleware();
      
      // Setup routes
      this.setupRoutes();
      
      // Setup error handling
      this.setupErrorHandling();
      
      logger.info('REST server initialized');
    } catch (error) {
      logger.error('Failed to initialize REST server:', error);
      throw error;
    }
  }

  /**
   * Load server configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('server_config', {
        port: 3001,
        host: 'localhost',
        environment: 'development',
        ssl: {
          enabled: false,
          keyPath: null,
          certPath: null
        },
        trustProxy: false,
        maxConnections: 1000,
        keepAliveTimeout: 5000,
        headersTimeout: 6000
      });

      this.config = { ...this.config, ...config };
      logger.debug('Server configuration loaded');
    } catch (error) {
      logger.error('Error loading server configuration:', error);
    }
  }

  /**
   * Setup Express app
   */
  setupExpress() {
    // Trust proxy if configured
    if (this.config.trustProxy) {
      this.app.set('trust proxy', this.config.trustProxy);
    }

    // Set view engine if needed
    this.app.set('view engine', 'ejs');
    this.app.set('views', 'src/views');

    // Configure JSON parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));
  }

  /**
   * Setup middleware
   */
  setupMiddleware() {
    // Security middleware
    if (this.config.environment === 'production') {
      this.app.use(helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"]
          }
        }
      }));
    }

    // CORS middleware
    this.app.use(cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);
        
        // In production, you'd check against allowed origins
        if (this.config.environment === 'production') {
          const allowedOrigins = ['https://yourdomain.com'];
          if (!allowedOrigins.includes(origin)) {
            return callback(new Error('Not allowed by CORS'));
          }
        }
        
        return callback(null, true);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Origin', 'X-Requested-With', 'Content-Type', 'Accept', 'Authorization']
    }));

    // Compression middleware
    this.app.use(compression());

    // Request logging middleware
    this.app.use((req, res, next) => {
      const startTime = Date.now();
      
      res.on('finish', () => {
        const duration = Date.now() - startTime;
        const logLevel = res.statusCode >= 400 ? 'warn' : 'info';
        
        logger[logLevel](`${req.method} ${req.path} - ${res.statusCode} (${duration}ms) - ${req.ip}`);
      });
      
      next();
    });

    // API service middleware
    const apiService = getService('apiService');
    this.app.use('/api/v1', (req, res, next) => {
      apiService.handleRequest(req, res, next);
    });
  }

  /**
   * Setup routes
   */
  setupRoutes() {
    // Health check route
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: this.config.environment
      });
    });

    // API documentation route
    this.app.get('/api/docs', (req, res) => {
      res.json({
        name: 'Discord Bot API',
        version: 'v1',
        description: 'RESTful API for Discord bot management',
        baseUrl: `${req.protocol}://${req.get('host')}/api/v1`,
        endpoints: '/api/v1/docs/endpoints',
        authentication: {
          type: 'Bearer Token',
          description: 'Include your API key in the Authorization header'
        }
      });
    });

    // Static files for documentation
    this.app.use('/docs', express.static('src/api/docs'));

    // 404 handler
    this.app.use('*', (req, res) => {
      res.status(404).json({
        success: false,
        error: {
          code: 404,
          message: 'Endpoint not found',
          path: req.originalUrl
        },
        timestamp: new Date().toISOString()
      });
    });
  }

  /**
   * Setup error handling
   */
  setupErrorHandling() {
    // Global error handler
    this.app.use((error, req, res, next) => {
      logger.error('Unhandled server error:', error);
      
      // Don't send error details in production
      const message = this.config.environment === 'production' 
        ? 'Internal server error' 
        : error.message;
      
      res.status(500).json({
        success: false,
        error: {
          code: 500,
          message,
          ...(this.config.environment !== 'production' && { stack: error.stack })
        },
        timestamp: new Date().toISOString()
      });
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      this.gracefulShutdown('SIGTERM');
    });

    // Handle unhandled rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });

    // Handle process signals
    process.on('SIGTERM', () => this.gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => this.gracefulShutdown('SIGINT'));
  }

  /**
   * Start server
   */
  async start() {
    try {
      const options = {
        host: this.config.host,
        port: this.config.port,
        maxConnections: this.config.maxConnections,
        keepAliveTimeout: this.config.keepAliveTimeout,
        headersTimeout: this.config.headersTimeout
      };

      // SSL configuration
      if (this.config.ssl?.enabled) {
        const fs = require('fs');
        options.key = fs.readFileSync(this.config.ssl.keyPath);
        options.cert = fs.readFileSync(this.config.ssl.certPath);
        
        const https = require('https');
        this.server = https.createServer(options, this.app);
      } else {
        this.server = require('http').createServer(this.app);
      }

      // Start listening
      this.server.listen(options.port, options.host, () => {
        logger.info(`REST server started on ${this.config.ssl?.enabled ? 'https' : 'http'}://${this.config.host}:${this.config.port}`);
        logger.info(`Environment: ${this.config.environment}`);
        logger.info(`API documentation: http://${this.config.host}:${this.config.port}/api/docs`);
      });

      // Handle server errors
      this.server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
          logger.error(`Port ${this.config.port} is already in use`);
        } else {
          logger.error('Server error:', error);
        }
      });

    } catch (error) {
      logger.error('Failed to start server:', error);
      throw error;
    }
  }

  /**
   * Stop server
   */
  async stop() {
    try {
      if (this.server) {
        await new Promise((resolve) => {
          this.server.close(resolve);
        });
        
        logger.info('REST server stopped');
      }
    } catch (error) {
      logger.error('Error stopping server:', error);
    }
  }

  /**
   * Graceful shutdown
   * @param {string} signal - Shutdown signal
   */
  async gracefulShutdown(signal) {
    logger.info(`Received ${signal}, starting graceful shutdown...`);
    
    try {
      // Stop accepting new connections
      if (this.server) {
        this.server.close();
      }

      // Close database connections
      const jsonStore = getService('jsonStore');
      if (jsonStore && typeof jsonStore.close === 'function') {
        await jsonStore.close();
      }

      logger.info('Graceful shutdown completed');
      process.exit(0);

    } catch (error) {
      logger.error('Error during graceful shutdown:', error);
      process.exit(1);
    }
  }

  /**
   * Get server instance
   * @returns {object} Express server instance
   */
  getServer() {
    return this.server;
  }

  /**
   * Get Express app
   * @returns {object} Express app instance
   */
  getApp() {
    return this.app;
  }

  /**
   * Get server configuration
   * @returns {object} Server configuration
   */
  getConfig() {
    return { ...this.config };
  }

  /**
   * Update server configuration
   * @param {object} newConfig - New configuration
   */
  updateConfig(newConfig) {
    this.config = { ...this.config, ...newConfig };
    logger.info('Server configuration updated');
  }

  /**
   * Get server statistics
   * @returns {object} Server statistics
   */
  getStatistics() {
    const stats = {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      connections: this.server?.connections || 0,
      config: this.config
    };

    if (this.server) {
      stats.address = this.server.address();
    }

    return stats;
  }

  /**
   * Health check
   * @returns {object} Health status
   */
  async healthCheck() {
    try {
      const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        server: {
          listening: this.server?.listening || false,
          connections: this.server?.connections || 0
        }
      };

      // Check database connection
      const jsonStore = getService('jsonStore');
      try {
        await jsonStore.read('health_check', {});
        health.database = { status: 'connected' };
      } catch (error) {
        health.database = { status: 'disconnected', error: error.message };
        health.status = 'unhealthy';
      }

      return health;

    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }
}

module.exports = { RESTServer };
