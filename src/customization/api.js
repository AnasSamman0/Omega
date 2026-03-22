/**
 * =============================================================================
 *  Customization API
 *  REST API endpoints for customization features
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class CustomizationAPI {
  constructor() {
    this.routes = new Map(); // routeId -> route configuration
    this.middleware = new Map(); // middlewareId -> middleware function
    this.config = {
      enabled: true,
      basePath: '/api/customization',
      version: 'v1',
      rateLimiting: true,
      authentication: true,
      cors: true
    };
  }

  /**
   * Initialize customization API
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load routes
      await this.loadRoutes();
      
      // Load middleware
      await this.loadMiddleware();
      
      // Setup API routes
      this.setupAPIRoutes();
      
      // Setup middleware
      this.setupMiddleware();
      
      logger.info('Customization API initialized');
    } catch (error) {
      logger.error('Failed to initialize customization API:', error);
      throw error;
    }
  }

  /**
   * Load API configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('customization_api_config', {
        enabled: true,
        basePath: '/api/customization',
        version: 'v1',
        rateLimiting: true,
        authentication: true,
        cors: true,
        features: {
          themes: true,
          branding: true,
          preferences: true,
          configurations: true,
          assets: true
        },
        security: {
          authentication: true,
          authorization: true,
          rateLimiting: true,
          validation: true,
          encryption: true
        },
        cors: {
          enabled: true,
          origins: ['*'],
          methods: ['GET', 'POST', 'PUT', 'DELETE'],
          headers: ['Content-Type', 'Authorization']
        },
        rateLimit: {
          enabled: true,
          windowMs: 900000,
          max: 100
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Customization API configuration loaded');
    } catch (error) {
      logger.error('Error loading customization API configuration:', error);
    }
  }

  /**
   * Load routes
   */
  async loadRoutes() {
    try {
      const jsonStore = getService('jsonStore');
      const routes = await jsonStore.read('customization_api_routes', {});
      
      for (const [routeId, routeData] of Object.entries(routes)) {
        this.routes.set(routeId, routeData);
      }
      
      logger.debug(`Loaded ${this.routes.size} API routes`);
    } catch (error) {
      logger.error('Error loading API routes:', error);
    }
  }

  /**
   * Load middleware
   */
  async loadMiddleware() {
    try {
      const jsonStore = getService('jsonStore');
      const middleware = await jsonStore.read('customization_api_middleware', {});
      
      for (const [middlewareId, middlewareData] of Object.entries(middleware)) {
        this.middleware.set(middlewareId, middlewareData);
      }
      
      logger.debug(`Loaded ${this.middleware.size} API middleware`);
    } catch (error) {
      logger.error('Error loading API middleware:', error);
    }
  }

  /**
   * Setup API routes
   */
  setupAPIRoutes() {
    // Theme routes
    this.registerRoute('themes.list', {
      method: 'GET',
      path: '/themes',
      handler: this.handleListThemes.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'List all available themes'
    });

    this.registerRoute('themes.get', {
      method: 'GET',
      path: '/themes/:themeId',
      handler: this.handleGetTheme.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Get theme details'
    });

    this.registerRoute('themes.create', {
      method: 'POST',
      path: '/themes',
      handler: this.handleCreateTheme.bind(this),
      middleware: ['auth', 'rateLimit', 'validate'],
      description: 'Create custom theme'
    });

    this.registerRoute('themes.update', {
      method: 'PUT',
      path: '/themes/:themeId',
      handler: this.handleUpdateTheme.bind(this),
      middleware: ['auth', 'rateLimit', 'validate'],
      description: 'Update theme'
    });

    this.registerRoute('themes.delete', {
      method: 'DELETE',
      path: '/themes/:themeId',
      handler: this.handleDeleteTheme.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Delete theme'
    });

    // Branding routes
    this.registerRoute('branding.list', {
      method: 'GET',
      path: '/branding',
      handler: this.handleListBranding.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'List all branding configurations'
    });

    this.registerRoute('branding.get', {
      method: 'GET',
      path: '/branding/:brandingId',
      handler: this.handleGetBranding.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Get branding details'
    });

    this.registerRoute('branding.create', {
      method: 'POST',
      path: '/branding',
      handler: this.handleCreateBranding.bind(this),
      middleware: ['auth', 'rateLimit', 'validate'],
      description: 'Create custom branding'
    });

    this.registerRoute('branding.update', {
      method: 'PUT',
      path: '/branding/:brandingId',
      handler: this.handleUpdateBranding.bind(this),
      middleware: ['auth', 'rateLimit', 'validate'],
      description: 'Update branding'
    });

    this.registerRoute('branding.delete', {
      method: 'DELETE',
      path: '/branding/:brandingId',
      handler: this.handleDeleteBranding.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Delete branding'
    });

    // Preferences routes
    this.registerRoute('preferences.get', {
      method: 'GET',
      path: '/preferences',
      handler: this.handleGetPreferences.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Get user preferences'
    });

    this.registerRoute('preferences.set', {
      method: 'POST',
      path: '/preferences',
      handler: this.handleSetPreferences.bind(this),
      middleware: ['auth', 'rateLimit', 'validate'],
      description: 'Set user preferences'
    });

    this.registerRoute('preferences.reset', {
      method: 'POST',
      path: '/preferences/reset',
      handler: this.handleResetPreferences.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Reset user preferences'
    });

    // Configuration routes
    this.registerRoute('config.list', {
      method: 'GET',
      path: '/configurations',
      handler: this.handleListConfigurations.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'List all configurations'
    });

    this.registerRoute('config.get', {
      method: 'GET',
      path: '/configurations/:configId',
      handler: this.handleGetConfiguration.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Get configuration details'
    });

    this.registerRoute('config.create', {
      method: 'POST',
      path: '/configurations',
      handler: this.handleCreateConfiguration.bind(this),
      middleware: ['auth', 'rateLimit', 'validate'],
      description: 'Create configuration'
    });

    this.registerRoute('config.update', {
      method: 'PUT',
      path: '/configurations/:configId',
      handler: this.handleUpdateConfiguration.bind(this),
      middleware: ['auth', 'rateLimit', 'validate'],
      description: 'Update configuration'
    });

    this.registerRoute('config.delete', {
      method: 'DELETE',
      path: '/configurations/:configId',
      handler: this.handleDeleteConfiguration.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Delete configuration'
    });

    // Asset routes
    this.registerRoute('assets.upload', {
      method: 'POST',
      path: '/assets/upload',
      handler: this.handleUploadAsset.bind(this),
      middleware: ['auth', 'rateLimit', 'upload'],
      description: 'Upload asset'
    });

    this.registerRoute('assets.get', {
      method: 'GET',
      path: '/assets/:assetId',
      handler: this.handleGetAsset.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Get asset'
    });

    this.registerRoute('assets.delete', {
      method: 'DELETE',
      path: '/assets/:assetId',
      handler: this.handleDeleteAsset.bind(this),
      middleware: ['auth', 'rateLimit'],
      description: 'Delete asset'
    });

    logger.debug('Setup API routes');
  }

  /**
   * Setup middleware
   */
  setupMiddleware() {
    // Authentication middleware
    this.registerMiddleware('auth', this.createAuthMiddleware.bind(this));

    // Rate limiting middleware
    this.registerMiddleware('rateLimit', this.createRateLimitMiddleware.bind(this));

    // CORS middleware
    this.registerMiddleware('cors', this.createCorsMiddleware.bind(this));

    // Validation middleware
    this.registerMiddleware('validate', this.createValidationMiddleware.bind(this));

    // Upload middleware
    this.registerMiddleware('upload', this.createUploadMiddleware.bind(this));

    logger.debug('Setup API middleware');
  }

  /**
   * Register route
   * @param {string} routeId - Route ID
   * @param {object} route - Route configuration
   */
  registerRoute(routeId, route) {
    try {
      const routeData = {
        id: routeId,
        method: route.method,
        path: route.path,
        handler: route.handler,
        middleware: route.middleware || [],
        description: route.description,
        created: Date.now
      };

      this.routes.set(routeId, routeData);
      logger.info(`Registered API route: ${routeId}`);

    } catch (error) {
      logger.error('Error registering API route:', error);
    }
  }

  /**
   * Register middleware
   * @param {string} middlewareId - Middleware ID
   * @param {function} middleware - Middleware function
   */
  registerMiddleware(middlewareId, middleware) {
    try {
      this.middleware.set(middlewareId, middleware);
      logger.info(`Registered API middleware: ${middlewareId}`);

    } catch (error) {
      logger.error('Error registering API middleware:', error);
    }
  }

  // Route handlers

  /**
   * Handle list themes
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleListThemes(req, res) {
    try {
      const themeManager = getService('themeManager');
      const filters = req.query;
      
      const themes = themeManager.getAllThemes(filters);
      
      res.json({
        success: true,
        data: themes,
        count: themes.length
      });

    } catch (error) {
      logger.error('Error handling list themes:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle get theme
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleGetTheme(req, res) {
    try {
      const themeManager = getService('themeManager');
      const { themeId } = req.params;
      
      const theme = themeManager.getTheme(themeId);
      
      if (!theme) {
        return res.status(404).json({
          success: false,
          error: 'Theme not found'
        });
      }

      res.json({
        success: true,
        data: theme
      });

    } catch (error) {
      logger.error('Error handling get theme:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle create theme
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleCreateTheme(req, res) {
    try {
      const themeManager = getService('themeManager');
      const themeData = req.body;
      
      const result = await themeManager.createCustomTheme(themeData.id, themeData);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.status(201).json({
        success: true,
        data: { themeId: themeData.id }
      });

    } catch (error) {
      logger.error('Error handling create theme:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle update theme
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleUpdateTheme(req, res) {
    try {
      const themeManager = getService('themeManager');
      const { themeId } = req.params;
      const updates = req.body;
      
      const result = await themeManager.updateTheme(themeId, updates);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true,
        data: { themeId }
      });

    } catch (error) {
      logger.error('Error handling update theme:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle delete theme
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleDeleteTheme(req, res) {
    try {
      const themeManager = getService('themeManager');
      const { themeId } = req.params;
      
      const result = await themeManager.deleteTheme(themeId);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true,
        data: { themeId }
      });

    } catch (error) {
      logger.error('Error handling delete theme:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle list branding
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleListBranding(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      const filters = req.query;
      
      const branding = brandingManager.getAllBranding(filters);
      
      res.json({
        success: true,
        data: branding,
        count: branding.length
      });

    } catch (error) {
      logger.error('Error handling list branding:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle get branding
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleGetBranding(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      const { brandingId } = req.params;
      
      const branding = brandingManager.getBranding(brandingId);
      
      if (!branding) {
        return res.status(404).json({
          success: false,
          error: 'Branding not found'
        });
      }

      res.json({
        success: true,
        data: branding
      });

    } catch (error) {
      logger.error('Error handling get branding:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle create branding
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleCreateBranding(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      const brandingData = req.body;
      
      const result = await brandingManager.createCustomBranding(brandingData.id, brandingData);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.status(201).json({
        success: true,
        data: { brandingId: brandingData.id }
      });

    } catch (error) {
      logger.error('Error handling create branding:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle update branding
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleUpdateBranding(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      const { brandingId } = req.params;
      const updates = req.body;
      
      const result = await brandingManager.updateBranding(brandingId, updates);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true,
        data: { brandingId }
      });

    } catch (error) {
      logger.error('Error handling update branding:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle delete branding
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleDeleteBranding(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      const { brandingId } = req.params;
      
      const result = await brandingManager.deleteBranding(brandingId);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true,
        data: { brandingId }
      });

    } catch (error) {
      logger.error('Error handling delete branding:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle get preferences
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleGetPreferences(req, res) {
    try {
      const preferenceManager = getService('preferenceManager');
      const userId = req.user?.id || 'anonymous';
      
      const preferences = preferenceManager.getAllUserPreferences(userId);
      
      res.json({
        success: true,
        data: preferences
      });

    } catch (error) {
      logger.error('Error handling get preferences:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle set preferences
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleSetPreferences(req, res) {
    try {
      const preferenceManager = getService('preferenceManager');
      const userId = req.user?.id || 'anonymous';
      const preferences = req.body;
      
      const result = await preferenceManager.setUserPreferences(userId, preferences);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true
      });

    } catch (error) {
      logger.error('Error handling set preferences:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle reset preferences
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleResetPreferences(req, res) {
    try {
      const preferenceManager = getService('preferenceManager');
      const userId = req.user?.id || 'anonymous';
      const { keys } = req.body;
      
      const result = await preferenceManager.resetUserPreferences(userId, keys);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true
      });

    } catch (error) {
      logger.error('Error handling reset preferences:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle list configurations
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleListConfigurations(req, res) {
    try {
      const configManager = getService('configurationManager');
      const filters = req.query;
      
      const configurations = configManager.getAllConfigurations(filters);
      
      res.json({
        success: true,
        data: configurations,
        count: configurations.length
      });

    } catch (error) {
      logger.error('Error handling list configurations:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle get configuration
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleGetConfiguration(req, res) {
    try {
      const configManager = getService('configurationManager');
      const { configId } = req.params;
      
      const configuration = configManager.getConfiguration(configId);
      
      if (!configuration) {
        return res.status(404).json({
          success: false,
          error: 'Configuration not found'
        });
      }

      res.json({
        success: true,
        data: configuration
      });

    } catch (error) {
      logger.error('Error handling get configuration:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle create configuration
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleCreateConfiguration(req, res) {
    try {
      const configManager = getService('configurationManager');
      const { configId, templateId, data, environment } = req.body;
      
      const result = await configManager.createConfiguration(configId, templateId, data, environment);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.status(201).json({
        success: true,
        data: { configId }
      });

    } catch (error) {
      logger.error('Error handling create configuration:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle update configuration
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleUpdateConfiguration(req, res) {
    try {
      const configManager = getService('configurationManager');
      const { configId } = req.params;
      const updates = req.body;
      
      const result = await configManager.updateConfiguration(configId, updates);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true,
        data: { configId }
      });

    } catch (error) {
      logger.error('Error handling update configuration:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle delete configuration
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleDeleteConfiguration(req, res) {
    try {
      const configManager = getService('configurationManager');
      const { configId } = req.params;
      
      const result = await configManager.deleteConfiguration(configId);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.json({
        success: true,
        data: { configId }
      });

    } catch (error) {
      logger.error('Error handling delete configuration:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle upload asset
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleUploadAsset(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      
      // Handle file upload
      const asset = await this.handleFileUpload(req);
      
      const result = await brandingManager.uploadAsset(asset);
      
      if (!result.success) {
        return res.status(400).json({
          success: false,
          error: result.error
        });
      }

      res.status(201).json({
        success: true,
        data: { assetId: result.assetId }
      });

    } catch (error) {
      logger.error('Error handling upload asset:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle get asset
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleGetAsset(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      const { assetId } = req.params;
      
      const asset = brandingManager.getAsset(assetId);
      
      if (!asset) {
        return res.status(404).json({
          success: false,
          error: 'Asset not found'
        });
      }

      res.json({
        success: true,
        data: asset
      });

    } catch (error) {
      logger.error('Error handling get asset:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  /**
   * Handle delete asset
   * @param {object} req - Request object
   * @param {object} res - Response object
   */
  async handleDeleteAsset(req, res) {
    try {
      const brandingManager = getService('brandingManager');
      const { assetId } = req.params;
      
      // Delete asset file
      await this.deleteAssetFile(assetId);
      
      // Remove from database
      this.branding.assets.delete(assetId);
      await this.branding.saveAsset(assetId, null);

      res.json({
        success: true,
        data: { assetId }
      });

    } catch (error) {
      logger.error('Error handling delete asset:', error);
      res.status(500).json({
        success: false,
        error: 'Internal server error'
      });
    }
  }

  // Middleware functions

  /**
   * Create authentication middleware
   * @returns {function} Middleware function
   */
  createAuthMiddleware() {
    return (req, res, next) => {
      // This would implement authentication
      // In a real implementation, this would verify JWT tokens, etc.
      
      // For now, we'll set a mock user
      req.user = {
        id: 'user123',
        username: 'testuser',
        permissions: ['read', 'write']
      };
      
      next();
    };
  }

  /**
   * Create rate limiting middleware
   * @returns {function} Middleware function
   */
  createRateLimitMiddleware() {
    return (req, res, next) => {
      // This would implement rate limiting
      // In a real implementation, this would use a rate limiting library
      
      next();
    };
  }

  /**
   * Create CORS middleware
   * @returns {function} Middleware function
   */
  createCorsMiddleware() {
    return (req, res, next) => {
      // This would implement CORS handling
      // In a real implementation, this would use the cors middleware
      
      res.header('Access-Control-Allow-Origin', '*');
      res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      
      if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
      }
      
      next();
    };
  }

  /**
   * Create validation middleware
   * @returns {function} Middleware function
   */
  createValidationMiddleware() {
    return (req, res, next) => {
      // This would implement request validation
      // In a real implementation, this would validate request bodies
      
      next();
    };
  }

  /**
   * Create upload middleware
   * @returns {function} Middleware function
   */
  createUploadMiddleware() {
    return (req, res, next) => {
      // This would handle file uploads
      // In a real implementation, this would use multer or similar
      
      next();
    };
  }

  /**
   * Handle file upload
   * @param {object} req - Request object
   * @returns {object} Uploaded file data
   */
  async handleFileUpload(req) {
    // This would handle file uploads
    // In a real implementation, this would process multipart/form-data
    
    return {
      name: 'test.png',
      type: 'image/png',
      size: 1024,
      url: '/assets/test.png'
    };
  }

  /**
   * Delete asset file
   * @param {string} assetId - Asset ID
   */
  async deleteAssetFile(assetId) {
    // This would delete the actual file
    // In a real implementation, this would remove the file from storage
  }

  /**
   * Get API statistics
   * @returns {object} API statistics
   */
  getStatistics() {
    return {
      totalRoutes: this.routes.size,
      totalMiddleware: this.middleware.size,
      config: this.config
    };
  }
}

module.exports = { CustomizationAPI };
