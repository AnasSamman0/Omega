/**
 * =============================================================================
 *  Configuration Manager
 *  Server-specific configuration management and settings
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ConfigManager {
  constructor() {
    this.configurations = new Map(); // serverId -> server configuration
    this.templates = new Map(); // templateId -> configuration template
    this.presets = new Map(); // presetId -> configuration preset
    this.backups = new Map(); // serverId -> configuration backups
    this.config = {
      enabled: true,
      autoBackup: true,
      backupInterval: 86400000, // 24 hours
      maxBackups: 10,
      validationEnabled: true,
      encryptionEnabled: false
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
      
      // Load templates
      await this.loadTemplates();
      
      // Load presets
      await this.loadPresets();
      
      // Load backups
      await this.loadBackups();
      
      // Setup default templates
      this.setupDefaultTemplates();
      
      // Setup default presets
      this.setupDefaultPresets();
      
      // Setup backup intervals
      this.setupBackupIntervals();
      
      logger.info('Configuration manager initialized');
    } catch (error) {
      logger.error('Failed to initialize configuration manager:', error);
      throw error;
    }
  }

  /**
   * Load configuration manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('config_manager_config', {
        enabled: true,
        autoBackup: true,
        backupInterval: 86400000,
        maxBackups: 10,
        validationEnabled: true,
        encryptionEnabled: false,
        features: {
          templates: true,
          presets: true,
          backups: true,
          validation: true,
          encryption: true,
          sync: true
        },
        categories: {
          general: true,
          moderation: true,
          games: true,
          economy: true,
          roles: true,
          permissions: true,
          automation: true,
          customization: true
        },
        validation: {
          strict: true,
          schemas: true,
          types: true,
          required: true,
          ranges: true
        },
        backup: {
          automatic: true,
          manual: true,
          scheduled: true,
          encryption: true,
          compression: true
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
      const configurations = await jsonStore.read('server_configurations', {});
      
      for (const [serverId, configData] of Object.entries(configurations)) {
        this.configurations.set(serverId, configData);
      }
      
      logger.debug(`Loaded configurations for ${this.configurations.size} servers`);
    } catch (error) {
      logger.error('Error loading configurations:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('config_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} configuration templates`);
    } catch (error) {
      logger.error('Error loading templates:', error);
    }
  }

  /**
   * Load presets
   */
  async loadPresets() {
    try {
      const jsonStore = getService('jsonStore');
      const presets = await jsonStore.read('config_presets', {});
      
      for (const [presetId, presetData] of Object.entries(presets)) {
        this.presets.set(presetId, presetData);
      }
      
      logger.debug(`Loaded ${this.presets.size} configuration presets`);
    } catch (error) {
      logger.error('Error loading presets:', error);
    }
  }

  /**
   * Load backups
   */
  async loadBackups() {
    try {
      const jsonStore = getService('jsonStore');
      const backups = await jsonStore.read('config_backups', {});
      
      for (const [serverId, backupData] of Object.entries(backups)) {
        this.backups.set(serverId, backupData);
      }
      
      logger.debug(`Loaded backups for ${this.backups.size} servers`);
    } catch (error) {
      logger.error('Error loading backups:', error);
    }
  }

  /**
   * Setup default templates
   */
  setupDefaultTemplates() {
    // General configuration template
    this.addTemplate('general', {
      name: 'General Configuration',
      description: 'Basic server settings and preferences',
      category: 'general',
      fields: {
        prefix: {
          type: 'string',
          default: '!',
          description: 'Bot command prefix',
          validation: {
            minLength: 1,
            maxLength: 10,
            pattern: /^[a-zA-Z0-9!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]*$/
          }
        },
        language: {
          type: 'select',
          default: 'en',
          options: ['en', 'es', 'fr', 'de', 'pt', 'ar'],
          description: 'Server language'
        },
        timezone: {
          type: 'select',
          default: 'UTC',
          options: ['UTC', 'EST', 'PST', 'CET', 'JST', 'AEST'],
          description: 'Server timezone'
        },
        welcomeMessage: {
          type: 'text',
          default: 'Welcome to the server!',
          description: 'Welcome message for new members',
          validation: {
            maxLength: 500
          }
        },
        farewellMessage: {
          type: 'text',
          default: 'Goodbye! We\'ll miss you!',
          description: 'Farewell message for leaving members',
          validation: {
            maxLength: 500
          }
        }
      },
      created: Date.now,
      active: true
    });

    // Moderation configuration template
    this.addTemplate('moderation', {
      name: 'Moderation Configuration',
      description: 'Moderation settings and rules',
      category: 'moderation',
      fields: {
        autoMod: {
          type: 'boolean',
          default: true,
          description: 'Enable automatic moderation'
        },
        logChannel: {
          type: 'channel',
          default: null,
          description: 'Channel for moderation logs'
        },
        warnThreshold: {
          type: 'number',
          default: 3,
          description: 'Warnings before automatic action',
          validation: {
            min: 1,
            max: 10
          }
        },
        muteDuration: {
          type: 'number',
          default: 3600000,
          description: 'Default mute duration (ms)',
          validation: {
            min: 60000,
            max: 86400000
          }
        },
        kickThreshold: {
          type: 'number',
          default: 5,
          description: 'Warnings before kick',
          validation: {
            min: 1,
            max: 20
          }
        },
        banThreshold: {
          type: 'number',
          default: 10,
          description: 'Warnings before ban',
          validation: {
            min: 1,
            max: 50
          }
        }
      },
      created: Date.now,
      active: true
    });

    // Games configuration template
    this.addTemplate('games', {
      name: 'Games Configuration',
      description: 'Game settings and preferences',
      category: 'games',
      fields: {
        enableGames: {
          type: 'boolean',
          default: true,
          description: 'Enable mini-games'
        },
        gameChannel: {
          type: 'channel',
          default: null,
          description: 'Channel for game activities'
        },
        maxGamesPerUser: {
          type: 'number',
          default: 3,
          description: 'Maximum concurrent games per user',
          validation: {
            min: 1,
            max: 10
          }
        },
        gameTimeout: {
          type: 'number',
          default: 300000,
          description: 'Game timeout duration (ms)',
          validation: {
            min: 60000,
            max: 1800000
          }
        },
        rewardMultiplier: {
          type: 'number',
          default: 1.0,
          description: 'Game reward multiplier',
          validation: {
            min: 0.5,
            max: 5.0
          }
        }
      },
      created: Date.now,
      active: true
    });

    // Economy configuration template
    this.addTemplate('economy', {
      name: 'Economy Configuration',
      description: 'Economy system settings',
      category: 'economy',
      fields: {
        enableEconomy: {
          type: 'boolean',
          default: true,
          description: 'Enable economy system'
        },
        startingBalance: {
          type: 'number',
          default: 100,
          description: 'Starting balance for new users',
          validation: {
            min: 0,
            max: 10000
          }
        },
        dailyBonus: {
          type: 'number',
          default: 50,
          description: 'Daily bonus amount',
          validation: {
            min: 0,
            max: 1000
          }
        },
        maxBalance: {
          type: 'number',
          default: 1000000,
          description: 'Maximum balance per user',
          validation: {
            min: 1000,
            max: 10000000
          }
        },
        transactionFee: {
          type: 'number',
          default: 0.02,
          description: 'Transaction fee rate',
          validation: {
            min: 0,
            max: 0.1
          }
        }
      },
      created: Date.now,
      active: true
    });

    logger.debug('Setup default configuration templates');
  }

  /**
   * Setup default presets
   */
  setupDefaultPresets() {
    // New server preset
    this.addPreset('new_server', {
      name: 'New Server Setup',
      description: 'Recommended configuration for new servers',
      category: 'setup',
      configurations: {
        general: {
          prefix: '!',
          language: 'en',
          timezone: 'UTC',
          welcomeMessage: 'Welcome to our server! Feel free to introduce yourself.',
          farewellMessage: 'Thanks for being part of our community!'
        },
        moderation: {
          autoMod: true,
          warnThreshold: 3,
          muteDuration: 3600000,
          kickThreshold: 5,
          banThreshold: 10
        },
        games: {
          enableGames: true,
          maxGamesPerUser: 3,
          gameTimeout: 300000,
          rewardMultiplier: 1.0
        },
        economy: {
          enableEconomy: true,
          startingBalance: 100,
          dailyBonus: 50,
          maxBalance: 1000000,
          transactionFee: 0.02
        }
      },
      created: Date.now,
      active: true
    });

    // Gaming server preset
    this.addPreset('gaming_server', {
      name: 'Gaming Server',
      description: 'Optimized for gaming communities',
      category: 'gaming',
      configurations: {
        general: {
          prefix: '!',
          language: 'en',
          welcomeMessage: 'Welcome gamer! Ready to play?',
          farewellMessage: 'GG! Hope to see you again soon!'
        },
        games: {
          enableGames: true,
          maxGamesPerUser: 5,
          gameTimeout: 600000,
          rewardMultiplier: 1.5
        },
        economy: {
          enableEconomy: true,
          startingBalance: 200,
          dailyBonus: 100,
          rewardMultiplier: 1.2
        }
      },
      created: Date.now,
      active: true
    });

    // Community server preset
    this.addPreset('community_server', {
      name: 'Community Server',
      description: 'Optimized for community engagement',
      category: 'community',
      configurations: {
        general: {
          prefix: '!',
          language: 'en',
          welcomeMessage: 'Welcome to our community! We\'re glad to have you here!',
          farewellMessage: 'Thank you for being part of our community!'
        },
        moderation: {
          autoMod: true,
          warnThreshold: 2,
          muteDuration: 1800000
        },
        economy: {
          enableEconomy: true,
          startingBalance: 150,
          dailyBonus: 75
        }
      },
      created: Date.now,
      active: true
    });

    logger.debug('Setup default configuration presets');
  }

  /**
   * Setup backup intervals
   */
  setupBackupIntervals() {
    if (!this.config.autoBackup) return;

    // Automatic backups
    setInterval(() => {
      this.createAutomaticBackups();
    }, this.config.backupInterval);

    // Clean up old backups
    setInterval(() => {
      this.cleanupOldBackups();
    }, 86400000); // Every day
  }

  /**
   * Add configuration template
   * @param {string} templateId - Template ID
   * @param {object} template - Template data
   */
  addTemplate(templateId, template) {
    try {
      const templateData = {
        id: templateId,
        name: template.name,
        description: template.description,
        category: template.category,
        fields: template.fields || {},
        created: template.created || Date.now,
        active: template.active !== false
      };

      this.templates.set(templateId, templateData);
      logger.info(`Added configuration template: ${templateId}`);

    } catch (error) {
      logger.error('Error adding configuration template:', error);
    }
  }

  /**
   * Add configuration preset
   * @param {string} presetId - Preset ID
   * @param {object} preset - Preset data
   */
  addPreset(presetId, preset) {
    try {
      const presetData = {
        id: presetId,
        name: preset.name,
        description: preset.description,
        category: preset.category,
        configurations: preset.configurations || {},
        created: preset.created || Date.now,
        active: preset.active !== false
      };

      this.presets.set(presetId, presetData);
      logger.info(`Added configuration preset: ${presetId}`);

    } catch (error) {
      logger.error('Error adding configuration preset:', error);
    }
  }

  /**
   * Create server configuration
   * @param {string} serverId - Server ID
   * @param {object} initialConfig - Initial configuration
   * @returns {object} Creation result
   */
  async createServerConfiguration(serverId, initialConfig = {}) {
    try {
      const configuration = {
        serverId,
        created: Date.now,
        updated: Date.now,
        version: '1.0.0',
        categories: {
          general: {},
          moderation: {},
          games: {},
          economy: {},
          roles: {},
          permissions: {},
          automation: {},
          customization: {}
        },
        metadata: {
          createdBy: initialConfig.createdBy || 'system',
          template: initialConfig.template || null,
          preset: initialConfig.preset || null,
          lastBackup: null,
          backupCount: 0
        }
      };

      // Apply preset if specified
      if (initialConfig.preset) {
        const preset = this.presets.get(initialConfig.preset);
        if (preset) {
          Object.assign(configuration.categories, preset.configurations);
        }
      }

      // Apply template if specified
      if (initialConfig.template) {
        const template = this.templates.get(initialConfig.template);
        if (template) {
          for (const [category, fields] of Object.entries(template.fields)) {
            if (!configuration.categories[category]) {
              configuration.categories[category] = {};
            }
            
            for (const [field, fieldConfig] of Object.entries(fields)) {
              configuration.categories[category][field] = fieldConfig.default;
            }
          }
        }
      }

      // Apply initial configuration overrides
      if (initialConfig.config) {
        this.applyConfigurationOverrides(configuration, initialConfig.config);
      }

      // Validate configuration
      if (this.config.validationEnabled) {
        const validation = this.validateConfiguration(configuration);
        if (!validation.valid) {
          return { success: false, error: validation.errors };
        }
      }

      this.configurations.set(serverId, configuration);
      await this.saveConfiguration(serverId, configuration);

      logger.info(`Created configuration for server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error creating server configuration:', error);
      return { success: false, error: 'Failed to create configuration' };
    }
  }

  /**
   * Update server configuration
   * @param {string} serverId - Server ID
   * @param {object} updates - Configuration updates
   * @returns {object} Update result
   */
  async updateServerConfiguration(serverId, updates) {
    try {
      const configuration = this.configurations.get(serverId);
      if (!configuration) {
        return { success: false, error: 'Configuration not found' };
      }

      // Create backup before update
      if (this.config.autoBackup) {
        await this.createBackup(serverId, 'pre_update');
      }

      // Apply updates
      this.applyConfigurationOverrides(configuration, updates);
      configuration.updated = Date.now;

      // Validate configuration
      if (this.config.validationEnabled) {
        const validation = this.validateConfiguration(configuration);
        if (!validation.valid) {
          return { success: false, error: validation.errors };
        }
      }

      this.configurations.set(serverId, configuration);
      await this.saveConfiguration(serverId, configuration);

      logger.info(`Updated configuration for server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error updating server configuration:', error);
      return { success: false, error: 'Failed to update configuration' };
    }
  }

  /**
   * Apply configuration overrides
   * @param {object} configuration - Configuration object
   * @param {object} overrides - Override configuration
   */
  applyConfigurationOverrides(configuration, overrides) {
    try {
      for (const [category, categoryConfig] of Object.entries(overrides)) {
        if (!configuration.categories[category]) {
          configuration.categories[category] = {};
        }
        
        for (const [field, value] of Object.entries(categoryConfig)) {
          configuration.categories[category][field] = value;
        }
      }

    } catch (error) {
      logger.error('Error applying configuration overrides:', error);
    }
  }

  /**
   * Validate configuration
   * @param {object} configuration - Configuration object
   * @returns {object} Validation result
   */
  validateConfiguration(configuration) {
    try {
      const errors = [];

      for (const [category, fields] of Object.entries(configuration.categories)) {
        const template = this.templates.get(category);
        if (!template) continue;

        for (const [field, value] of Object.entries(fields)) {
          const fieldConfig = template.fields[field];
          if (!fieldConfig) continue;

          // Type validation
          if (fieldConfig.type) {
            const typeError = this.validateFieldType(field, value, fieldConfig);
            if (typeError) {
              errors.push(`${category}.${field}: ${typeError}`);
            }
          }

          // Range validation
          if (fieldConfig.validation) {
            const rangeError = this.validateFieldRange(field, value, fieldConfig.validation);
            if (rangeError) {
              errors.push(`${category}.${field}: ${rangeError}`);
            }
          }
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
   * Validate field type
   * @param {string} field - Field name
   * @param {any} value - Field value
   * @param {object} fieldConfig - Field configuration
   * @returns {string|null} Error message or null
   */
  validateFieldType(field, value, fieldConfig) {
    try {
      switch (fieldConfig.type) {
        case 'string':
          if (typeof value !== 'string') return 'Must be a string';
          break;
        case 'number':
          if (typeof value !== 'number' || isNaN(value)) return 'Must be a number';
          break;
        case 'boolean':
          if (typeof value !== 'boolean') return 'Must be a boolean';
          break;
        case 'select':
          if (!fieldConfig.options.includes(value)) return `Must be one of: ${fieldConfig.options.join(', ')}`;
          break;
        case 'channel':
          if (typeof value !== 'string' && value !== null) return 'Must be a channel ID or null';
          break;
        case 'text':
          if (typeof value !== 'string') return 'Must be text';
          break;
      }

      return null;

    } catch (error) {
      logger.error('Error validating field type:', error);
      return 'Type validation failed';
    }
  }

  /**
   * Validate field range
   * @param {string} field - Field name
   * @param {any} value - Field value
   * @param {object} validation - Validation rules
   * @returns {string|null} Error message or null
   */
  validateFieldRange(field, value, validation) {
    try {
      if (validation.minLength && typeof value === 'string' && value.length < validation.minLength) {
        return `Must be at least ${validation.minLength} characters`;
      }

      if (validation.maxLength && typeof value === 'string' && value.length > validation.maxLength) {
        return `Must be at most ${validation.maxLength} characters`;
      }

      if (validation.min && typeof value === 'number' && value < validation.min) {
        return `Must be at least ${validation.min}`;
      }

      if (validation.max && typeof value === 'number' && value > validation.max) {
        return `Must be at most ${validation.max}`;
      }

      if (validation.pattern && typeof value === 'string' && !validation.pattern.test(value)) {
        return 'Invalid format';
      }

      return null;

    } catch (error) {
      logger.error('Error validating field range:', error);
      return 'Range validation failed';
    }
  }

  /**
   * Get server configuration
   * @param {string} serverId - Server ID
   * @param {string} category - Category (optional)
   * @returns {object} Configuration data
   */
  getServerConfiguration(serverId, category = null) {
    const configuration = this.configurations.get(serverId);
    if (!configuration) return null;

    if (category) {
      return configuration.categories[category] || null;
    }

    return configuration;
  }

  /**
   * Get configuration value
   * @param {string} serverId - Server ID
   * @param {string} category - Configuration category
   * @param {string} field - Field name
   * @param {any} defaultValue - Default value
   * @returns {any} Configuration value
   */
  getConfigurationValue(serverId, category, field, defaultValue = null) {
    const configuration = this.getServerConfiguration(serverId, category);
    if (!configuration) return defaultValue;

    return configuration[field] !== undefined ? configuration[field] : defaultValue;
  }

  /**
   * Apply preset to server
   * @param {string} serverId - Server ID
   * @param {string} presetId - Preset ID
   * @returns {object} Application result
   */
  async applyPreset(serverId, presetId) {
    try {
      const preset = this.presets.get(presetId);
      if (!preset) {
        return { success: false, error: 'Preset not found' };
      }

      const configuration = this.configurations.get(serverId);
      if (!configuration) {
        return { success: false, error: 'Configuration not found' };
      }

      // Create backup before applying preset
      if (this.config.autoBackup) {
        await this.createBackup(serverId, 'pre_preset');
      }

      // Apply preset configurations
      this.applyConfigurationOverrides(configuration, preset.configurations);
      configuration.updated = Date.now;
      configuration.metadata.preset = presetId;

      // Validate configuration
      if (this.config.validationEnabled) {
        const validation = this.validateConfiguration(configuration);
        if (!validation.valid) {
          return { success: false, error: validation.errors };
        }
      }

      this.configurations.set(serverId, configuration);
      await this.saveConfiguration(serverId, configuration);

      logger.info(`Applied preset ${presetId} to server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error applying preset:', error);
      return { success: false, error: 'Failed to apply preset' };
    }
  }

  /**
   * Create backup
   * @param {string} serverId - Server ID
   * @param {string} reason - Backup reason
   * @returns {object} Backup result
   */
  async createBackup(serverId, reason = 'manual') {
    try {
      const configuration = this.configurations.get(serverId);
      if (!configuration) {
        return { success: false, error: 'Configuration not found' };
      }

      const serverBackups = this.backups.get(serverId) || {
        serverId,
        backups: []
      };

      const backup = {
        id: `backup_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        configuration: JSON.parse(JSON.stringify(configuration)),
        reason,
        timestamp: Date.now,
        size: JSON.stringify(configuration).length
      };

      serverBackups.backups.push(backup);

      // Limit backups
      if (serverBackups.backups.length > this.config.maxBackups) {
        serverBackups.backups = serverBackups.backups.slice(-this.config.maxBackups);
      }

      this.backups.set(serverId, serverBackups);
      await this.saveBackups(serverId, serverBackups);

      configuration.metadata.lastBackup = Date.now;
      configuration.metadata.backupCount++;
      await this.saveConfiguration(serverId, configuration);

      logger.info(`Created backup ${backup.id} for server ${serverId} (${reason})`);
      return { success: true, backupId: backup.id };

    } catch (error) {
      logger.error('Error creating backup:', error);
      return { success: false, error: 'Failed to create backup' };
    }
  }

  /**
   * Restore backup
   * @param {string} serverId - Server ID
   * @param {string} backupId - Backup ID
   * @returns {object} Restore result
   */
  async restoreBackup(serverId, backupId) {
    try {
      const serverBackups = this.backups.get(serverId);
      if (!serverBackups) {
        return { success: false, error: 'No backups found for server' };
      }

      const backup = serverBackups.backups.find(b => b.id === backupId);
      if (!backup) {
        return { success: false, error: 'Backup not found' };
      }

      // Create backup before restore
      if (this.config.autoBackup) {
        await this.createBackup(serverId, 'pre_restore');
      }

      // Restore configuration
      const restoredConfiguration = JSON.parse(JSON.stringify(backup.configuration));
      restoredConfiguration.updated = Date.now;

      this.configurations.set(serverId, restoredConfiguration);
      await this.saveConfiguration(serverId, restoredConfiguration);

      logger.info(`Restored backup ${backupId} for server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error restoring backup:', error);
      return { success: false, error: 'Failed to restore backup' };
    }
  }

  /**
   * Create automatic backups
   */
  async createAutomaticBackups() {
    try {
      for (const [serverId, configuration] of this.configurations.entries()) {
        const lastBackup = configuration.metadata.lastBackup || 0;
        const timeSinceBackup = Date.now - lastBackup;

        // Create backup if it's been more than the backup interval
        if (timeSinceBackup >= this.config.backupInterval) {
          await this.createBackup(serverId, 'automatic');
        }
      }

    } catch (error) {
      logger.error('Error creating automatic backups:', error);
    }
  }

  /**
   * Clean up old backups
   */
  async cleanupOldBackups() {
    try {
      const cutoffTime = Date.now - (30 * 24 * 60 * 60 * 1000); // 30 days
      let cleaned = 0;

      for (const [serverId, serverBackups] of this.backups.entries()) {
        const originalLength = serverBackups.backups.length;
        serverBackups.backups = serverBackups.backups.filter(backup => backup.timestamp > cutoffTime);
        cleaned += originalLength - serverBackups.backups.length;

        if (serverBackups.backups.length !== originalLength) {
          await this.saveBackups(serverId, serverBackups);
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} old configuration backups`);
      }

    } catch (error) {
      logger.error('Error cleaning up old backups:', error);
    }
  }

  /**
   * Get templates
   * @param {string} category - Template category (optional)
   * @returns {Array} Templates
   */
  getTemplates(category = null) {
    let templates = Array.from(this.templates.values());
    
    if (category) {
      templates = templates.filter(t => t.category === category);
    }

    return templates;
  }

  /**
   * Get presets
   * @param {string} category - Preset category (optional)
   * @returns {Array} Presets
   */
  getPresets(category = null) {
    let presets = Array.from(this.presets.values());
    
    if (category) {
      presets = presets.filter(p => p.category === category);
    }

    return presets;
  }

  /**
   * Get server backups
   * @param {string} serverId - Server ID
   * @returns {Array} Server backups
   */
  getServerBackups(serverId) {
    const serverBackups = this.backups.get(serverId);
    return serverBackups ? serverBackups.backups : [];
  }

  /**
   * Save configuration
   */
  async saveConfiguration(serverId, configuration) {
    try {
      const jsonStore = getService('jsonStore');
      const configurations = await jsonStore.read('server_configurations', {});
      
      configurations[serverId] = configuration;
      await jsonStore.write('server_configurations', configurations);
    } catch (error) {
      logger.error('Error saving configuration:', error);
    }
  }

  /**
   * Save backups
   */
  async saveBackups(serverId, backups) {
    try {
      const jsonStore = getService('jsonStore');
      const allBackups = await jsonStore.read('config_backups', {});
      
      allBackups[serverId] = backups;
      await jsonStore.write('config_backups', allBackups);
    } catch (error) {
      logger.error('Error saving backups:', error);
    }
  }

  /**
   * Get configuration manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalBackups = Array.from(this.backups.values())
      .reduce((sum, serverBackups) => sum + serverBackups.backups.length, 0);

    return {
      totalConfigurations: this.configurations.size,
      totalTemplates: this.templates.size,
      totalPresets: this.presets.size,
      totalBackups,
      averageBackupsPerServer: this.configurations.size > 0 ? 
        totalBackups / this.configurations.size : 0,
      config: this.config
    };
  }
}

module.exports = { ConfigManager };
