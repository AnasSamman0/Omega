/**
 * =============================================================================
 *  Configuration Manager
 *  System configuration management and settings
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ConfigurationManager {
  constructor() {
    this.configurations = new Map(); // configId -> configuration data
    this.environments = new Map(); // envId -> environment configuration
    this.templates = new Map(); // templateId -> configuration template
    this.history = new Map(); // configId -> change history
    this.config = {
      enabled: true,
      defaultEnvironment: 'production',
      allowCustomConfigs: true,
      maxHistoryEntries: 100,
      validationEnabled: true,
      encryptionEnabled: false,
      cacheEnabled: true,
      cacheTimeout: 300000 // 5 minutes
    };
  }

  /**
   * Initialize configuration manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load configurations
      await this.loadConfigurations();
      
      // Load environments
      await this.loadEnvironments();
      
      // Load templates
      await this.loadTemplates();
      
      // Load history
      await this.loadHistory();
      
      // Setup default environments
      this.setupDefaultEnvironments();
      
      // Setup configuration templates
      this.setupConfigurationTemplates();
      
      // Setup validation rules
      this.setupValidationRules();
      
      logger.info('Configuration manager initialized');
    } catch (error) {
      logger.error('Failed to initialize configuration manager:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('configuration_manager_config', {
        enabled: true,
        defaultEnvironment: 'production',
        allowCustomConfigs: true,
        maxHistoryEntries: 100,
        validationEnabled: true,
        encryptionEnabled: false,
        cacheEnabled: true,
        cacheTimeout: 300000,
        features: {
          environments: true,
          templates: true,
          validation: true,
          history: true,
          encryption: true,
          caching: true
        },
        environments: {
          development: true,
          staging: true,
          production: true,
          testing: true
        },
        validation: {
          strict: true,
          schemas: true,
          types: true,
          required: true
        },
        security: {
          encryption: true,
          accessControl: true,
          audit: true,
          backup: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Configuration manager configuration loaded');
    } catch (error) {
      logger.error('Error loading configuration manager configuration:', error);
    }
  }

  /**
   * Load configurations
   */
  async loadConfigurations() {
    try {
      const jsonStore = getService('jsonStore');
      const configurations = await jsonStore.read('configuration_manager_configs', {});
      
      for (const [configId, configData] of Object.entries(configurations)) {
        this.configurations.set(configId, configData);
      }
      
      logger.debug(`Loaded ${this.configurations.size} configurations`);
    } catch (error) {
      logger.error('Error loading configurations:', error);
    }
  }

  /**
   * Load environments
   */
  async loadEnvironments() {
    try {
      const jsonStore = getService('jsonStore');
      const environments = await jsonStore.read('configuration_environments', {});
      
      for (const [envId, envData] of Object.entries(environments)) {
        this.environments.set(envId, envData);
      }
      
      logger.debug(`Loaded ${this.environments.size} environments`);
    } catch (error) {
      logger.error('Error loading environments:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('configuration_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} configuration templates`);
    } catch (error) {
      logger.error('Error loading configuration templates:', error);
    }
  }

  /**
   * Load history
   */
  async loadHistory() {
    try {
      const jsonStore = getService('jsonStore');
      const history = await jsonStore.read('configuration_history', {});
      
      for (const [configId, historyData] of Object.entries(history)) {
        this.history.set(configId, historyData);
      }
      
      logger.debug(`Loaded ${this.history.size} configuration histories`);
    } catch (error) {
      logger.error('Error loading configuration history:', error);
    }
  }

  /**
   * Setup default environments
   */
  setupDefaultEnvironments() {
    // Development environment
    this.registerEnvironment('development', {
      name: 'Development',
      displayName: 'Development Environment',
      description: 'Development environment configuration',
      type: 'development',
      enabled: true,
      debug: true,
      logging: 'debug',
      monitoring: 'minimal',
      features: {
        hotReload: true,
        debugTools: true,
        mockData: true,
        testMode: true
      },
      security: {
        encryption: false,
        authentication: 'basic',
        accessControl: 'disabled'
      },
      performance: {
        caching: false,
        optimization: 'disabled',
        profiling: true
      }
    });

    // Staging environment
    this.registerEnvironment('staging', {
      name: 'Staging',
      displayName: 'Staging Environment',
      description: 'Staging environment configuration',
      type: 'staging',
      enabled: true,
      debug: false,
      logging: 'info',
      monitoring: 'full',
      features: {
        hotReload: false,
        debugTools: false,
        mockData: false,
        testMode: false
      },
      security: {
        encryption: true,
        authentication: 'full',
        accessControl: 'enabled'
      },
      performance: {
        caching: true,
        optimization: 'enabled',
        profiling: false
      }
    });

    // Production environment
    this.registerEnvironment('production', {
      name: 'Production',
      displayName: 'Production Environment',
      description: 'Production environment configuration',
      type: 'production',
      enabled: true,
      debug: false,
      logging: 'error',
      monitoring: 'full',
      features: {
        hotReload: false,
        debugTools: false,
        mockData: false,
        testMode: false
      },
      security: {
        encryption: true,
        authentication: 'full',
        accessControl: 'strict'
      },
      performance: {
        caching: true,
        optimization: 'aggressive',
        profiling: false
      }
    });

    // Testing environment
    this.registerEnvironment('testing', {
      name: 'Testing',
      displayName: 'Testing Environment',
      description: 'Testing environment configuration',
      type: 'testing',
      enabled: true,
      debug: true,
      logging: 'debug',
      monitoring: 'minimal',
      features: {
        hotReload: false,
        debugTools: true,
        mockData: true,
        testMode: true
      },
      security: {
        encryption: false,
        authentication: 'mock',
        accessControl: 'disabled'
      },
      performance: {
        caching: false,
        optimization: 'disabled',
        profiling: true
      }
    });

    logger.debug('Setup default environments');
  }

  /**
   * Setup configuration templates
   */
  setupConfigurationTemplates() {
    // Bot configuration template
    this.registerTemplate('bot', {
      name: 'Bot Configuration',
      displayName: 'Bot Configuration Template',
      description: 'Default bot configuration template',
      category: 'bot',
      enabled: true,
      schema: {
        token: {
          type: 'string',
          required: true,
          encrypted: true,
          description: 'Bot token'
        },
        clientId: {
          type: 'string',
          required: true,
          description: 'Bot client ID'
        },
        prefix: {
          type: 'string',
          default: '!',
          description: 'Bot command prefix'
        },
        intents: {
          type: 'array',
          default: ['GUILDS', 'GUILD_MESSAGES'],
          description: 'Bot intents'
        },
        status: {
          type: 'object',
          default: {
            activity: 'Managing servers',
            type: 'WATCHING'
          },
          description: 'Bot status configuration'
        }
      },
      defaults: {
        prefix: '!',
        intents: ['GUILDS', 'GUILD_MESSAGES'],
        status: {
          activity: 'Managing servers',
          type: 'WATCHING'
        }
      }
    });

    // Database configuration template
    this.registerTemplate('database', {
      name: 'Database Configuration',
      displayName: 'Database Configuration Template',
      description: 'Database connection configuration template',
      category: 'database',
      enabled: true,
      schema: {
        type: {
          type: 'string',
          enum: ['sqlite', 'mysql', 'postgresql', 'mongodb'],
          required: true,
          description: 'Database type'
        },
        host: {
          type: 'string',
          required: true,
          description: 'Database host'
        },
        port: {
          type: 'number',
          required: true,
          description: 'Database port'
        },
        database: {
          type: 'string',
          required: true,
          description: 'Database name'
        },
        username: {
          type: 'string',
          required: true,
          encrypted: true,
          description: 'Database username'
        },
        password: {
          type: 'string',
          required: true,
          encrypted: true,
          description: 'Database password'
        },
        ssl: {
          type: 'boolean',
          default: false,
          description: 'Use SSL connection'
        },
        pool: {
          type: 'object',
          default: {
            min: 2,
            max: 10,
            idle: 10000
          },
          description: 'Connection pool configuration'
        }
      },
      defaults: {
        type: 'sqlite',
        ssl: false,
        pool: {
          min: 2,
          max: 10,
          idle: 10000
        }
      }
    });

    // API configuration template
    this.registerTemplate('api', {
      name: 'API Configuration',
      displayName: 'API Configuration Template',
      description: 'API server configuration template',
      category: 'api',
      enabled: true,
      schema: {
        port: {
          type: 'number',
          default: 3000,
          description: 'API server port'
        },
        host: {
          type: 'string',
          default: 'localhost',
          description: 'API server host'
        },
        cors: {
          type: 'object',
          default: {
            enabled: true,
            origins: ['*'],
            methods: ['GET', 'POST', 'PUT', 'DELETE'],
            headers: ['Content-Type', 'Authorization']
          },
          description: 'CORS configuration'
        },
        rateLimit: {
          type: 'object',
          default: {
            enabled: true,
            windowMs: 900000,
            max: 100
          },
          description: 'Rate limiting configuration'
        },
        authentication: {
          type: 'object',
          default: {
            enabled: true,
            type: 'jwt',
            secret: '',
            expiresIn: '24h'
          },
          description: 'Authentication configuration'
        }
      },
      defaults: {
        port: 3000,
        host: 'localhost',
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
        },
        authentication: {
          enabled: true,
          type: 'jwt',
          expiresIn: '24h'
        }
      }
    });

    logger.debug('Setup configuration templates');
  }

  /**
   * Setup validation rules
   */
  setupValidationRules() {
    // This would setup validation rules for configurations
    // In a real implementation, this would use JSON Schema or similar
  }

  /**
   * Register environment
   * @param {string} envId - Environment ID
   * @param {object} environment - Environment configuration
   */
  registerEnvironment(envId, environment) {
    try {
      const envData = {
        id: envId,
        name: environment.name,
        displayName: environment.displayName,
        description: environment.description,
        type: environment.type || 'custom',
        enabled: environment.enabled !== false,
        debug: environment.debug || false,
        logging: environment.logging || 'info',
        monitoring: environment.monitoring || 'full',
        features: environment.features || {},
        security: environment.security || {},
        performance: environment.performance || {},
        created: Date.now,
        updated: Date.now
      };

      this.environments.set(envId, envData);
      logger.info(`Registered environment: ${envId}`);

    } catch (error) {
      logger.error('Error registering environment:', error);
    }
  }

  /**
   * Register template
   * @param {string} templateId - Template ID
   * @param {object} template - Template configuration
   */
  registerTemplate(templateId, template) {
    try {
      const templateData = {
        id: templateId,
        name: template.name,
        displayName: template.displayName,
        description: template.description,
        category: template.category || 'general',
        enabled: template.enabled !== false,
        schema: template.schema || {},
        defaults: template.defaults || {},
        created: Date.now,
        updated: Date.now
      };

      this.templates.set(templateId, templateData);
      logger.info(`Registered configuration template: ${templateId}`);

    } catch (error) {
      logger.error('Error registering configuration template:', error);
    }
  }

  /**
   * Create configuration
   * @param {string} configId - Configuration ID
   * @param {string} templateId - Template ID
   * @param {object} data - Configuration data
   * @param {string} environment - Environment
   * @returns {object} Creation result
   */
  async createConfiguration(configId, templateId, data = {}, environment = this.config.defaultEnvironment) {
    try {
      const template = this.templates.get(templateId);
      
      if (!template) {
        return { success: false, error: 'Template not found' };
      }

      if (!template.enabled) {
        return { success: false, error: 'Template not enabled' };
      }

      // Merge template defaults with provided data
      const configData = {
        ...template.defaults,
        ...data,
        templateId,
        environment,
        createdAt: Date.now,
        updatedAt: Date.now
      };

      // Validate configuration
      const validation = this.validateConfiguration(templateId, configData);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Encrypt sensitive fields
      const encryptedData = this.encryptSensitiveFields(template, configData);

      // Store configuration
      this.configurations.set(configId, encryptedData);
      await this.saveConfiguration(configId, encryptedData);

      // Add to history
      await this.addToHistory(configId, 'create', null, encryptedData);

      logger.info(`Created configuration: ${configId} from template ${templateId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error creating configuration:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Update configuration
   * @param {string} configId - Configuration ID
   * @param {object} updates - Configuration updates
   * @returns {object} Update result
   */
  async updateConfiguration(configId, updates) {
    try {
      const config = this.configurations.get(configId);
      
      if (!config) {
        return { success: false, error: 'Configuration not found' };
      }

      const oldConfig = { ...config };

      // Apply updates
      const updatedConfig = {
        ...config,
        ...updates,
        updatedAt: Date.now
      };

      // Validate configuration
      const validation = this.validateConfiguration(config.templateId, updatedConfig);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Encrypt sensitive fields
      const encryptedData = this.encryptSensitiveFields(this.templates.get(config.templateId), updatedConfig);

      // Store configuration
      this.configurations.set(configId, encryptedData);
      await this.saveConfiguration(configId, encryptedData);

      // Add to history
      await this.addToHistory(configId, 'update', oldConfig, encryptedData);

      logger.info(`Updated configuration: ${configId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error updating configuration:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Delete configuration
   * @param {string} configId - Configuration ID
   * @returns {object} Delete result
   */
  async deleteConfiguration(configId) {
    try {
      const config = this.configurations.get(configId);
      
      if (!config) {
        return { success: false, error: 'Configuration not found' };
      }

      // Store old config for history
      const oldConfig = { ...config };

      // Remove configuration
      this.configurations.delete(configId);
      await this.saveConfiguration(configId, null);

      // Add to history
      await this.addToHistory(configId, 'delete', oldConfig, null);

      logger.info(`Deleted configuration: ${configId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error deleting configuration:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get configuration
   * @param {string} configId - Configuration ID
   * @param {boolean} decrypt - Whether to decrypt sensitive fields
   * @returns {object|null} Configuration data
   */
  getConfiguration(configId, decrypt = true) {
    try {
      const config = this.configurations.get(configId);
      
      if (!config) {
        return null;
      }

      // Decrypt sensitive fields if requested
      if (decrypt) {
        return this.decryptSensitiveFields(this.templates.get(config.templateId), config);
      }

      return config;

    } catch (error) {
      logger.error('Error getting configuration:', error);
      return null;
    }
  }

  /**
   * Get all configurations
   * @param {object} filters - Configuration filters
   * @returns {Array} Array of configurations
   */
  getAllConfigurations(filters = {}) {
    let configs = Array.from(this.configurations.values());

    // Apply filters
    if (filters.templateId) {
      configs = configs.filter(c => c.templateId === filters.templateId);
    }

    if (filters.environment) {
      configs = configs.filter(c => c.environment === filters.environment);
    }

    if (filters.category) {
      configs = configs.filter(c => {
        const template = this.templates.get(c.templateId);
        return template && template.category === filters.category;
      });
    }

    return configs;
  }

  /**
   * Get environment
   * @param {string} envId - Environment ID
   * @returns {object|null} Environment configuration
   */
  getEnvironment(envId) {
    return this.environments.get(envId) || null;
  }

  /**
   * Get all environments
   * @param {object} filters - Environment filters
   * @returns {Array} Array of environments
   */
  getAllEnvironments(filters = {}) {
    let environments = Array.from(this.environments.values());

    // Apply filters
    if (filters.type) {
      environments = environments.filter(e => e.type === filters.type);
    }

    if (filters.enabled !== undefined) {
      environments = environments.filter(e => e.enabled === filters.enabled);
    }

    return environments;
  }

  /**
   * Get template
   * @param {string} templateId - Template ID
   * @returns {object|null} Template configuration
   */
  getTemplate(templateId) {
    return this.templates.get(templateId) || null;
  }

  /**
   * Get all templates
   * @param {object} filters - Template filters
   * @returns {Array} Array of templates
   */
  getAllTemplates(filters = {}) {
    let templates = Array.from(this.templates.values());

    // Apply filters
    if (filters.category) {
      templates = templates.filter(t => t.category === filters.category);
    }

    if (filters.enabled !== undefined) {
      templates = templates.filter(t => t.enabled === filters.enabled);
    }

    return templates;
  }

  /**
   * Get configuration history
   * @param {string} configId - Configuration ID
   * @returns {Array} Array of history entries
   */
  getConfigurationHistory(configId) {
    const history = this.history.get(configId);
    return history ? history.entries : [];
  }

  /**
   * Validate configuration
   * @param {string} templateId - Template ID
   * @param {object} config - Configuration data
   * @returns {object} Validation result
   */
  validateConfiguration(templateId, config) {
    try {
      if (!this.config.validationEnabled) {
        return { valid: true };
      }

      const template = this.templates.get(templateId);
      
      if (!template || !template.schema) {
        return { valid: true }; // No schema to validate against
      }

      // Validate against schema
      const schema = template.schema;
      const errors = [];

      // Check required fields
      for (const [field, rules] of Object.entries(schema)) {
        if (rules.required && config[field] === undefined) {
          errors.push(`${field} is required`);
        }

        // Type validation
        if (config[field] !== undefined && rules.type) {
          if (rules.type === 'string' && typeof config[field] !== 'string') {
            errors.push(`${field} must be a string`);
          } else if (rules.type === 'number' && typeof config[field] !== 'number') {
            errors.push(`${field} must be a number`);
          } else if (rules.type === 'boolean' && typeof config[field] !== 'boolean') {
            errors.push(`${field} must be a boolean`);
          } else if (rules.type === 'array' && !Array.isArray(config[field])) {
            errors.push(`${field} must be an array`);
          } else if (rules.type === 'object' && typeof config[field] !== 'object') {
            errors.push(`${field} must be an object`);
          }
        }

        // Enum validation
        if (config[field] !== undefined && rules.enum && !rules.enum.includes(config[field])) {
          errors.push(`${field} must be one of: ${rules.enum.join(', ')}`);
        }
      }

      return {
        valid: errors.length === 0,
        errors
      };

    } catch (error) {
      logger.error('Error validating configuration:', error);
      return { valid: false, errors: ['Validation failed'] };
    }
  }

  /**
   * Encrypt sensitive fields
   * @param {object} template - Template configuration
   * @param {object} config - Configuration data
   * @returns {object} Configuration with encrypted fields
   */
  encryptSensitiveFields(template, config) {
    try {
      if (!this.config.encryptionEnabled) {
        return config;
      }

      const encryptedConfig = { ...config };

      // Encrypt fields marked as sensitive
      for (const [field, rules] of Object.entries(template.schema || {})) {
        if (rules.encrypted && config[field]) {
          encryptedConfig[field] = this.encryptValue(config[field]);
        }
      }

      return encryptedConfig;

    } catch (error) {
      logger.error('Error encrypting sensitive fields:', error);
      return config;
    }
  }

  /**
   * Decrypt sensitive fields
   * @param {object} template - Template configuration
   * @param {object} config - Configuration data
   * @returns {object} Configuration with decrypted fields
   */
  decryptSensitiveFields(template, config) {
    try {
      if (!this.config.encryptionEnabled) {
        return config;
      }

      const decryptedConfig = { ...config };

      // Decrypt fields marked as sensitive
      for (const [field, rules] of Object.entries(template.schema || {})) {
        if (rules.encrypted && config[field]) {
          decryptedConfig[field] = this.decryptValue(config[field]);
        }
      }

      return decryptedConfig;

    } catch (error) {
      logger.error('Error decrypting sensitive fields:', error);
      return config;
    }
  }

  /**
   * Encrypt value
   * @param {any} value - Value to encrypt
   * @returns {string} Encrypted value
   */
  encryptValue(value) {
    // This would encrypt the value
    // In a real implementation, this would use proper encryption
    return `encrypted:${value}`;
  }

  /**
   * Decrypt value
   * @param {string} encryptedValue - Encrypted value
   * @returns {any} Decrypted value
   */
  decryptValue(encryptedValue) {
    // This would decrypt the value
    // In a real implementation, this would use proper decryption
    if (typeof encryptedValue === 'string' && encryptedValue.startsWith('encrypted:')) {
      return encryptedValue.substring(10); // Remove 'encrypted:' prefix
    }
    return encryptedValue;
  }

  /**
   * Add to history
   * @param {string} configId - Configuration ID
   * @param {string} action - Action type
   * @param {object} oldConfig - Old configuration
   * @param {object} newConfig - New configuration
   */
  async addToHistory(configId, action, oldConfig, newConfig) {
    try {
      const history = this.history.get(configId) || {
        entries: []
      };

      const entry = {
        action,
        timestamp: Date.now,
        userId: 'system', // In a real implementation, this would be the actual user
        oldConfig: oldConfig ? JSON.parse(JSON.stringify(oldConfig)) : null,
        newConfig: newConfig ? JSON.parse(JSON.stringify(newConfig)) : null
      };

      history.entries.unshift(entry);

      // Limit history entries
      if (history.entries.length > this.config.maxHistoryEntries) {
        history.entries = history.entries.slice(0, this.config.maxHistoryEntries);
      }

      this.history.set(configId, history);
      await this.saveHistory(configId, history);

    } catch (error) {
      logger.error('Error adding to history:', error);
    }
  }

  /**
   * Save configuration to database
   */
  async saveConfiguration(configId, config) {
    try {
      const jsonStore = getService('jsonStore');
      const configurations = await jsonStore.read('configuration_manager_configs', {});
      
      if (config) {
        configurations[configId] = config;
      } else {
        delete configurations[configId];
      }
      
      await jsonStore.write('configuration_manager_configs', configurations);
    } catch (error) {
      logger.error('Error saving configuration:', error);
    }
  }

  /**
   * Save history to database
   */
  async saveHistory(configId, history) {
    try {
      const jsonStore = getService('jsonStore');
      const allHistory = await jsonStore.read('configuration_history', {});
      
      if (history) {
        allHistory[configId] = history;
      } else {
        delete allHistory[configId];
      }
      
      await jsonStore.write('configuration_history', allHistory);
    } catch (error) {
      logger.error('Error saving history:', error);
    }
  }

  /**
   * Get configuration manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalConfigurations: this.configurations.size,
      totalEnvironments: this.environments.size,
      totalTemplates: this.templates.size,
      totalHistoryEntries: Array.from(this.history.values()).reduce((sum, h) => sum + h.entries.length, 0),
      enabledEnvironments: Array.from(this.environments.values()).filter(e => e.enabled).length,
      enabledTemplates: Array.from(this.templates.values()).filter(t => t.enabled).length,
      config: this.config
    };
  }
}

module.exports = { ConfigurationManager };
