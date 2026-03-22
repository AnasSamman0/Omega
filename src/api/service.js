/**
 * =============================================================================
 *  API Service
 *  Main API management and coordination service
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed } = require('../shared/utils');

class APIService {
  constructor() {
    this.endpoints = new Map(); // endpoint -> handler
    this.middleware = new Map(); // middleware -> Set of functions
    this.apiKeys = new Map(); // apiKey -> key data
    this.apiStats = new Map(); // endpoint -> usage statistics
    this.config = {
      enabled: true,
      port: 3001,
      host: 'localhost',
      version: 'v1',
      corsEnabled: true,
      corsOrigins: ['*'],
      rateLimitEnabled: true,
      authEnabled: true,
      loggingEnabled: true,
      docsEnabled: true,
      maxRequestSize: '10mb',
      timeout: 30000
    };
  }

  /**
   * Initialize API service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load API keys
      await this.loadAPIKeys();
      
      // Load middleware
      await this.loadMiddleware();
      
      // Register endpoints
      await this.registerEndpoints();
      
      logger.info('API service initialized');
    } catch (error) {
      logger.error('Failed to initialize API service:', error);
      throw error;
    }
  }

  /**
   * Load API configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('api_config', {
        enabled: true,
        port: 3001,
        host: 'localhost',
        version: 'v1',
        corsEnabled: true,
        corsOrigins: ['*'],
        rateLimitEnabled: true,
        authEnabled: true,
        loggingEnabled: true,
        docsEnabled: true,
        maxRequestSize: '10mb',
        timeout: 30000,
        security: {
          helmetEnabled: true,
          compressionEnabled: true,
          trustProxy: false
        },
        limits: {
          maxRequestsPerMinute: 100,
          maxRequestsPerHour: 1000,
          maxRequestsPerDay: 10000
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('API configuration loaded');
    } catch (error) {
      logger.error('Error loading API configuration:', error);
    }
  }

  /**
   * Load API keys
   */
  async loadAPIKeys() {
    try {
      const jsonStore = getService('jsonStore');
      const apiKeys = await jsonStore.read('api_keys', {});
      
      for (const [keyId, keyData] of Object.entries(apiKeys)) {
        this.apiKeys.set(keyId, {
          id: keyId,
          key: keyData.key,
          name: keyData.name,
          permissions: keyData.permissions || [],
          userId: keyData.userId,
          guildId: keyData.guildId,
          createdAt: keyData.createdAt,
          lastUsed: keyData.lastUsed,
          usageCount: keyData.usageCount || 0,
          enabled: keyData.enabled !== false,
          expiresAt: keyData.expiresAt
        });
      }
      
      logger.debug(`Loaded ${this.apiKeys.size} API keys`);
    } catch (error) {
      logger.error('Error loading API keys:', error);
    }
  }

  /**
   * Load middleware
   */
  async loadMiddleware() {
    try {
      // Load global middleware
      this.registerMiddleware('cors', this.corsMiddleware.bind(this));
      this.registerMiddleware('helmet', this.helmetMiddleware.bind(this));
      this.registerMiddleware('compression', this.compressionMiddleware.bind(this));
      this.registerMiddleware('logging', this.loggingMiddleware.bind(this));
      this.registerMiddleware('rateLimit', this.rateLimitMiddleware.bind(this));
      this.registerMiddleware('auth', this.authMiddleware.bind(this));
      this.registerMiddleware('validation', this.validationMiddleware.bind(this));
      this.registerMiddleware('errorHandler', this.errorHandlerMiddleware.bind(this));

      logger.debug('API middleware loaded');
    } catch (error) {
      logger.error('Error loading API middleware:', error);
    }
  }

  /**
   * Register endpoints
   */
  async registerEndpoints() {
    try {
      // Register core endpoints
      await this.registerCoreEndpoints();
      
      // Register premium endpoints
      const premiumAPI = getService('premiumAPI');
      await premiumAPI.registerEndpoints(this);
      
      // Register levels endpoints
      const levelsAPI = getService('levelsAPI');
      await levelsAPI.registerEndpoints(this);
      
      // Register analytics endpoints
      const analyticsAPI = getService('analyticsAPI');
      await analyticsAPI.registerEndpoints(this);

      logger.debug(`Registered ${this.endpoints.size} API endpoints`);
    } catch (error) {
      logger.error('Error registering endpoints:', error);
    }
  }

  /**
   * Register core endpoints
   */
  async registerCoreEndpoints() {
    // Health check
    this.registerEndpoint('GET', '/health', this.healthEndpoint.bind(this));
    
    // API info
    this.registerEndpoint('GET', '/info', this.infoEndpoint.bind(this));
    
    // API keys management
    this.registerEndpoint('GET', '/keys', this.getKeysEndpoint.bind(this));
    this.registerEndpoint('POST', '/keys', this.createKeyEndpoint.bind(this));
    this.registerEndpoint('DELETE', '/keys/:keyId', this.deleteKeyEndpoint.bind(this));
    
    // API statistics
    this.registerEndpoint('GET', '/stats', this.getStatsEndpoint.bind(this));
    
    // Documentation
    this.registerEndpoint('GET', '/docs', this.docsEndpoint.bind(this));
    this.registerEndpoint('GET', '/docs/:endpoint', this.endpointDocsEndpoint.bind(this));
  }

  /**
   * Register API endpoint
   * @param {string} method - HTTP method
   * @param {string} path - Endpoint path
   * @param {function} handler - Endpoint handler
   * @param {object} options - Endpoint options
   */
  registerEndpoint(method, path, handler, options = {}) {
    try {
      const endpoint = {
        method: method.toUpperCase(),
        path,
        handler,
        middleware: options.middleware || [],
        auth: options.auth !== false,
        rateLimit: options.rateLimit !== false,
        permissions: options.permissions || [],
        description: options.description || '',
        parameters: options.parameters || [],
        responses: options.responses || {},
        tags: options.tags || []
      };

      this.endpoints.set(`${method}:${path}`, endpoint);
      
      // Initialize stats
      if (!this.apiStats.has(endpoint.path)) {
        this.apiStats.set(endpoint.path, {
          requests: 0,
          errors: 0,
          avgResponseTime: 0,
          lastRequested: null
        });
      }

      logger.debug(`Registered API endpoint: ${method} ${path}`);

    } catch (error) {
      logger.error('Error registering endpoint:', error);
    }
  }

  /**
   * Register middleware
   * @param {string} name - Middleware name
   * @param {function} middleware - Middleware function
   */
  registerMiddleware(name, middleware) {
    try {
      if (!this.middleware.has(name)) {
        this.middleware.set(name, new Set());
      }
      
      this.middleware.get(name).add(middleware);
      logger.debug(`Registered API middleware: ${name}`);
    } catch (error) {
      logger.error('Error registering middleware:', error);
    }
  }

  /**
   * Handle API request
   * @param {object} req - Express request
   * @param {object} res - Express response
   * @param {function} next - Express next function
   */
  async handleRequest(req, res, next) {
    try {
      const startTime = Date.now();
      const endpointKey = `${req.method}:${req.route?.path || req.path}`;
      const endpoint = this.endpoints.get(endpointKey);

      if (!endpoint) {
        return this.sendError(res, 404, 'Endpoint not found');
      }

      // Update stats
      this.updateEndpointStats(endpoint.path, startTime);

      // Apply middleware
      const middlewareResult = await this.applyMiddleware(req, res, endpoint);
      if (middlewareResult !== true) {
        return;
      }

      // Execute endpoint handler
      await endpoint.handler(req, res);

    } catch (error) {
      logger.error('Error handling API request:', error);
      this.sendError(res, 500, 'Internal server error', error);
    }
  }

  /**
   * Apply middleware to request
   * @param {object} req - Express request
   * @param {object} res - Express response
   * @param {object} endpoint - Endpoint data
   * @returns {boolean} True if middleware chain completed
   */
  async applyMiddleware(req, res, endpoint) {
    try {
      const middlewareChain = this.buildMiddlewareChain(endpoint);

      for (const middleware of middlewareChain) {
        const result = await middleware(req, res);
        if (result === false) {
          return false;
        }
      }

      return true;

    } catch (error) {
      logger.error('Error applying middleware:', error);
      this.sendError(res, 500, 'Middleware error', error);
      return false;
    }
  }

  /**
   * Build middleware chain for endpoint
   * @param {object} endpoint - Endpoint data
   * @returns {Array} Middleware chain
   */
  buildMiddlewareChain(endpoint) {
    const chain = [];

    // Global middleware
    if (this.config.corsEnabled) {
      chain.push(...(this.middleware.get('cors') || []));
    }

    if (this.config.security?.helmetEnabled) {
      chain.push(...(this.middleware.get('helmet') || []));
    }

    if (this.config.security?.compressionEnabled) {
      chain.push(...(this.middleware.get('compression') || []));
    }

    if (this.config.loggingEnabled) {
      chain.push(...(this.middleware.get('logging') || []));
    }

    if (this.config.rateLimitEnabled && endpoint.rateLimit) {
      chain.push(...(this.middleware.get('rateLimit') || []));
    }

    if (this.config.authEnabled && endpoint.auth) {
      chain.push(...(this.middleware.get('auth') || []));
    }

    chain.push(...(this.middleware.get('validation') || []));
    chain.push(...(this.middleware.get('errorHandler') || []));

    // Endpoint-specific middleware
    chain.push(...endpoint.middleware);

    return chain;
  }

  /**
   * Update endpoint statistics
   * @param {string} path - Endpoint path
   * @param {number} startTime - Request start time
   */
  updateEndpointStats(path, startTime) {
    try {
      const stats = this.apiStats.get(path);
      if (!stats) return;

      const responseTime = Date.now() - startTime;
      
      stats.requests++;
      stats.lastRequested = Date.now();
      stats.avgResponseTime = Math.round(
        (stats.avgResponseTime * (stats.requests - 1) + responseTime) / stats.requests
      );

    } catch (error) {
      logger.error('Error updating endpoint stats:', error);
    }
  }

  /**
   * Send success response
   * @param {object} res - Express response
   * @param {object} data - Response data
   * @param {number} statusCode - HTTP status code
   */
  sendSuccess(res, data = null, statusCode = 200) {
    const response = {
      success: true,
      data,
      timestamp: new Date().toISOString(),
      version: this.config.version
    };

    res.status(statusCode).json(response);
  }

  /**
   * Send error response
   * @param {object} res - Express response
   * @param {number} statusCode - HTTP status code
   * @param {string} message - Error message
   * @param {Error} error - Error object
   */
  sendError(res, statusCode, message, error = null) {
    const response = {
      success: false,
      error: {
        code: statusCode,
        message,
        details: error?.message || null
      },
      timestamp: new Date().toISOString(),
      version: this.config.version
    };

    // Update error stats
    if (req?.route?.path) {
      const stats = this.apiStats.get(req.route.path);
      if (stats) {
        stats.errors++;
      }
    }

    res.status(statusCode).json(response);
  }

  /**
   * CORS middleware
   */
  corsMiddleware(req, res, next) {
    if (!this.config.corsEnabled) {
      return next();
    }

    const origin = req.headers.origin;
    const allowedOrigins = this.config.corsOrigins;

    if (allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      res.header('Access-Control-Allow-Origin', origin || '*');
    }

    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    res.header('Access-Control-Allow-Credentials', 'true');

    if (req.method === 'OPTIONS') {
      res.sendStatus(200);
      return false;
    }

    return next();
  }

  /**
   * Helmet middleware
   */
  helmetMiddleware(req, res, next) {
    // Basic security headers
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('X-Frame-Options', 'DENY');
    res.header('X-XSS-Protection', '1; mode=block');
    res.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

    return next();
  }

  /**
   * Compression middleware
   */
  compressionMiddleware(req, res, next) {
    // This would integrate with actual compression middleware
    return next();
  }

  /**
   * Logging middleware
   */
  loggingMiddleware(req, res, next) {
    const startTime = Date.now();
    
    res.on('finish', () => {
      const duration = Date.now() - startTime;
      logger.info(`API Request: ${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
    });

    return next();
  }

  /**
   * Rate limit middleware
   */
  async rateLimitMiddleware(req, res, next) {
    try {
      const rateLimitService = getService('rateLimitService');
      const key = req.ip || req.connection.remoteAddress;
      
      const allowed = await rateLimitService.checkLimit(`api:${key}`, 
        this.config.limits.maxRequestsPerMinute, 60000);

      if (!allowed) {
        this.sendError(res, 429, 'Rate limit exceeded');
        return false;
      }

      return next();

    } catch (error) {
      logger.error('Rate limit middleware error:', error);
      return next();
    }
  }

  /**
   * Authentication middleware
   */
  async authMiddleware(req, res, next) {
    try {
      const authHeader = req.headers.authorization;
      
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        this.sendError(res, 401, 'Missing or invalid authorization header');
        return false;
      }

      const token = authHeader.substring(7);
      const authResult = await this.validateAPIToken(token);

      if (!authResult.valid) {
        this.sendError(res, 401, 'Invalid API token');
        return false;
      }

      req.apiKey = authResult.keyData;
      req.user = authResult.user;

      return next();

    } catch (error) {
      logger.error('Auth middleware error:', error);
      this.sendError(res, 401, 'Authentication failed');
      return false;
    }
  }

  /**
   * Validation middleware
   */
  validationMiddleware(req, res, next) {
    // Basic request validation
    if (req.method !== 'GET' && req.method !== 'DELETE') {
      const contentType = req.headers['content-type'];
      
      if (!contentType || !contentType.includes('application/json')) {
        this.sendError(res, 400, 'Content-Type must be application/json');
        return false;
      }
    }

    return next();
  }

  /**
   * Error handler middleware
   */
  errorHandlerMiddleware(error, req, res, next) {
    logger.error('API Error:', error);
    this.sendError(res, 500, 'Internal server error', error);
  }

  /**
   * Validate API token
   * @param {string} token - API token
   * @returns {object} Validation result
   */
  async validateAPIToken(token) {
    try {
      for (const [keyId, keyData] of this.apiKeys.entries()) {
        if (keyData.key === token && keyData.enabled) {
          // Check expiration
          if (keyData.expiresAt && Date.now() > keyData.expiresAt) {
            continue;
          }

          // Update usage
          keyData.lastUsed = Date.now();
          keyData.usageCount++;
          await this.saveAPIKey(keyId, keyData);

          return {
            valid: true,
            keyData,
            user: { id: keyData.userId }
          };
        }
      }

      return { valid: false };

    } catch (error) {
      logger.error('Error validating API token:', error);
      return { valid: false };
    }
  }

  /**
   * Core endpoint handlers
   */
  async healthEndpoint(req, res) {
    this.sendSuccess(res, {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: this.config.version
    });
  }

  async infoEndpoint(req, res) {
    this.sendSuccess(res, {
      name: 'Discord Bot API',
      version: this.config.version,
      endpoints: Array.from(this.endpoints.keys()).length,
      documentation: '/docs'
    });
  }

  async getKeysEndpoint(req, res) {
    const userKeys = Array.from(this.apiKeys.values())
      .filter(key => key.userId === req.user.id)
      .map(key => ({
        id: key.id,
        name: key.name,
        permissions: key.permissions,
        createdAt: key.createdAt,
        lastUsed: key.lastUsed,
        usageCount: key.usageCount
      }));

    this.sendSuccess(res, userKeys);
  }

  async createKeyEndpoint(req, res) {
    try {
      const { name, permissions } = req.body;
      
      if (!name) {
        this.sendError(res, 400, 'Name is required');
        return;
      }

      const keyId = `key_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const apiKey = this.generateAPIKey();

      const keyData = {
        id: keyId,
        key: apiKey,
        name,
        permissions: permissions || [],
        userId: req.user.id,
        createdAt: Date.now(),
        lastUsed: null,
        usageCount: 0,
        enabled: true,
        expiresAt: null
      };

      this.apiKeys.set(keyId, keyData);
      await this.saveAPIKey(keyId, keyData);

      this.sendSuccess(res, {
        id: keyId,
        name,
        key: apiKey,
        permissions: keyData.permissions,
        createdAt: keyData.createdAt
      }, 201);

    } catch (error) {
      logger.error('Error creating API key:', error);
      this.sendError(res, 500, 'Failed to create API key');
    }
  }

  async deleteKeyEndpoint(req, res) {
    try {
      const { keyId } = req.params;
      const keyData = this.apiKeys.get(keyId);

      if (!keyData || keyData.userId !== req.user.id) {
        this.sendError(res, 404, 'API key not found');
        return;
      }

      this.apiKeys.delete(keyId);
      await this.saveAPIKey(keyId, null);

      this.sendSuccess(res, { message: 'API key deleted successfully' });

    } catch (error) {
      logger.error('Error deleting API key:', error);
      this.sendError(res, 500, 'Failed to delete API key');
    }
  }

  async getStatsEndpoint(req, res) {
    const stats = {
      endpoints: Array.from(this.apiStats.entries()).map(([path, data]) => ({
        path,
        ...data
      })),
      totalRequests: Array.from(this.apiStats.values())
        .reduce((sum, data) => sum + data.requests, 0),
      totalErrors: Array.from(this.apiStats.values())
        .reduce((sum, data) => sum + data.errors, 0),
      avgResponseTime: Array.from(this.apiStats.values())
        .reduce((sum, data) => sum + data.avgResponseTime, 0) / this.apiStats.size
    };

    this.sendSuccess(res, stats);
  }

  async docsEndpoint(req, res) {
    const documentationService = getService('documentationService');
    const docs = await documentationService.generateDocumentation();
    this.sendSuccess(res, docs);
  }

  async endpointDocsEndpoint(req, res) {
    const { endpoint } = req.params;
    const endpointKey = this.endpoints.get(endpoint);

    if (!endpointKey) {
      this.sendError(res, 404, 'Endpoint documentation not found');
      return;
    }

    const docs = {
      method: endpointKey.method,
      path: endpointKey.path,
      description: endpointKey.description,
      parameters: endpointKey.parameters,
      responses: endpointKey.responses,
      auth: endpointKey.auth,
      rateLimit: endpointKey.rateLimit,
      permissions: endpointKey.permissions,
      tags: endpointKey.tags
    };

    this.sendSuccess(res, docs);
  }

  /**
   * Generate API key
   * @returns {string} Generated API key
   */
  generateAPIKey() {
    return `db_${Date.now()}_${Math.random().toString(36).substr(2, 32)}`;
  }

  /**
   * Save API key to database
   */
  async saveAPIKey(keyId, keyData) {
    try {
      const jsonStore = getService('jsonStore');
      const apiKeys = await jsonStore.read('api_keys', {});
      
      if (keyData) {
        apiKeys[keyId] = keyData;
      } else {
        delete apiKeys[keyId];
      }
      
      await jsonStore.write('api_keys', apiKeys);
    } catch (error) {
      logger.error('Error saving API key:', error);
    }
  }

  /**
   * Get API service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalEndpoints: this.endpoints.size,
      totalMiddleware: Array.from(this.middleware.values())
        .reduce((sum, set) => sum + set.size, 0),
      totalAPIKeys: this.apiKeys.size,
      apiStats: this.apiStats.size,
      config: this.config
    };
  }
}

module.exports = { APIService };
