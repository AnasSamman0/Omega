/**
 * =============================================================================
 *  Preference Manager
 *  User preferences, settings, and customization options
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class PreferenceManager {
  constructor() {
    this.preferences = new Map(); // userId -> user preferences
    this.globalPreferences = new Map(); // key -> global preference
    this.schemas = new Map(); // schemaId -> preference schema
    this.config = {
      enabled: true,
      defaultPreferences: {},
      allowCustomPreferences: true,
      maxPreferences: 100,
      cacheEnabled: true,
      cacheTimeout: 300000 // 5 minutes
    };
  }

  /**
   * Initialize preference manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load preferences
      await this.loadPreferences();
      
      // Load global preferences
      await this.loadGlobalPreferences();
      
      // Load schemas
      await this.loadSchemas();
      
      // Setup default preferences
      this.setupDefaultPreferences();
      
      // Setup preference schemas
      this.setupPreferenceSchemas();
      
      // Setup preference validation
      this.setupPreferenceValidation();
      
      logger.info('Preference manager initialized');
    } catch (error) {
      logger.error('Failed to initialize preference manager:', error);
      throw error;
    }
  }

  /**
   * Load preference configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('preference_manager_config', {
        enabled: true,
        defaultPreferences: {},
        allowCustomPreferences: true,
        maxPreferences: 100,
        cacheEnabled: true,
        cacheTimeout: 300000,
        features: {
          themes: true,
          notifications: true,
          privacy: true,
          accessibility: true,
          language: true,
          timezone: true,
          custom: true
        },
        categories: {
          appearance: true,
          behavior: true,
          privacy: true,
          notifications: true,
          accessibility: true,
          advanced: true
        },
        validation: {
          strict: true,
          schemas: true,
          types: true,
          ranges: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Preference manager configuration loaded');
    } catch (error) {
      logger.error('Error loading preference manager configuration:', error);
    }
  }

  /**
   * Load preferences
   */
  async loadPreferences() {
    try {
      const jsonStore = getService('jsonStore');
      const preferences = await jsonStore.read('preference_manager_preferences', {});
      
      for (const [userId, preferenceData] of Object.entries(preferences)) {
        this.preferences.set(userId, preferenceData);
      }
      
      logger.debug(`Loaded ${this.preferences.size} user preferences`);
    } catch (error) {
      logger.error('Error loading preferences:', error);
    }
  }

  /**
   * Load global preferences
   */
  async loadGlobalPreferences() {
    try {
      const jsonStore = getService('jsonStore');
      const globalPreferences = await jsonStore.read('global_preferences', {});
      
      for (const [key, preferenceData] of Object.entries(globalPreferences)) {
        this.globalPreferences.set(key, preferenceData);
      }
      
      logger.debug(`Loaded ${this.globalPreferences.size} global preferences`);
    } catch (error) {
      logger.error('Error loading global preferences:', error);
    }
  }

  /**
   * Load schemas
   */
  async loadSchemas() {
    try {
      const jsonStore = getService('jsonStore');
      const schemas = await jsonStore.read('preference_schemas', {});
      
      for (const [schemaId, schemaData] of Object.entries(schemas)) {
        this.schemas.set(schemaId, schemaData);
      }
      
      logger.debug(`Loaded ${this.schemas.size} preference schemas`);
    } catch (error) {
      logger.error('Error loading preference schemas:', error);
    }
  }

  /**
   * Setup default preferences
   */
  setupDefaultPreferences() {
    this.config.defaultPreferences = {
      // Appearance
      theme: 'light',
      language: 'en',
      timezone: 'UTC',
      dateFormat: 'MM/DD/YYYY',
      timeFormat: '12h',
      
      // Behavior
      autoSave: true,
      autoRefresh: false,
      refreshInterval: 30000,
      compactMode: false,
      
      // Notifications
      emailNotifications: true,
      pushNotifications: true,
      inAppNotifications: true,
      notificationSound: true,
      
      // Privacy
      shareAnalytics: true,
      shareCrashReports: true,
      showOnlineStatus: true,
      showActivityStatus: true,
      
      // Accessibility
      highContrast: false,
      largeText: false,
      reduceMotion: false,
      screenReader: false,
      
      // Advanced
      debugMode: false,
      betaFeatures: false,
      experimentalFeatures: false,
      developerMode: false
    };

    logger.debug('Setup default preferences');
  }

  /**
   * Setup preference schemas
   */
  setupPreferenceSchemas() {
    // Theme schema
    this.registerSchema('theme', {
      type: 'string',
      enum: ['light', 'dark', 'auto'],
      default: 'light',
      description: 'Theme preference'
    });

    // Language schema
    this.registerSchema('language', {
      type: 'string',
      pattern: '^[a-z]{2}(-[A-Z]{2})?$',
      default: 'en',
      description: 'Language preference (ISO 639-1 format)'
    });

    // Timezone schema
    this.registerSchema('timezone', {
      type: 'string',
      pattern: '^[A-Za-z_]+/[A-Za-z_]+$',
      default: 'UTC',
      description: 'Timezone preference (IANA format)'
    });

    // Auto save schema
    this.registerSchema('autoSave', {
      type: 'boolean',
      default: true,
      description: 'Auto save preference'
    });

    // Refresh interval schema
    this.registerSchema('refreshInterval', {
      type: 'number',
      minimum: 5000,
      maximum: 300000,
      default: 30000,
      description: 'Auto refresh interval in milliseconds'
    });

    // Email notifications schema
    this.registerSchema('emailNotifications', {
      type: 'boolean',
      default: true,
      description: 'Email notifications preference'
    });

    logger.debug('Setup preference schemas');
  }

  /**
   * Setup preference validation
   */
  setupPreferenceValidation() {
    // This would setup preference validation logic
    // In a real implementation, this would validate preferences against schemas
  }

  /**
   * Register schema
   * @param {string} schemaId - Schema ID
   * @param {object} schema - Schema definition
   */
  registerSchema(schemaId, schema) {
    try {
      const schemaData = {
        id: schemaId,
        type: schema.type,
        enum: schema.enum,
        pattern: schema.pattern,
        minimum: schema.minimum,
        maximum: schema.maximum,
        default: schema.default,
        description: schema.description,
        required: schema.required || false,
        created: Date.now
      };

      this.schemas.set(schemaId, schemaData);
      logger.info(`Registered preference schema: ${schemaId}`);

    } catch (error) {
      logger.error('Error registering preference schema:', error);
    }
  }

  /**
   * Set user preference
   * @param {string} userId - User ID
   * @param {string} key - Preference key
   * @param {any} value - Preference value
   * @returns {object} Set result
   */
  async setUserPreference(userId, key, value) {
    try {
      // Validate preference
      const validation = this.validatePreference(key, value);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Get current preferences
      const currentPreferences = this.preferences.get(userId) || {};
      
      // Update preference
      const updatedPreferences = {
        ...currentPreferences,
        [key]: value,
        updatedAt: Date.now
      };

      this.preferences.set(userId, updatedPreferences);
      await this.savePreferences(userId, updatedPreferences);

      logger.debug(`Set preference ${key} for user ${userId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error setting user preference:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Set multiple user preferences
   * @param {string} userId - User ID
   * @param {object} preferences - Preferences object
   * @returns {object} Set result
   */
  async setUserPreferences(userId, preferences) {
    try {
      const currentPreferences = this.preferences.get(userId) || {};
      
      // Validate all preferences
      for (const [key, value] of Object.entries(preferences)) {
        const validation = this.validatePreference(key, value);
        if (!validation.valid) {
          return { success: false, error: `Invalid preference ${key}: ${validation.error}` };
        }
      }

      // Update preferences
      const updatedPreferences = {
        ...currentPreferences,
        ...preferences,
        updatedAt: Date.now
      };

      this.preferences.set(userId, updatedPreferences);
      await this.savePreferences(userId, updatedPreferences);

      logger.info(`Set multiple preferences for user ${userId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error setting user preferences:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get user preference
   * @param {string} userId - User ID
   * @param {string} key - Preference key
   * @param {any} defaultValue - Default value if not found
   * @returns {any} Preference value
   */
  getUserPreference(userId, key, defaultValue = null) {
    try {
      const preferences = this.preferences.get(userId);
      
      if (preferences && preferences[key] !== undefined) {
        return preferences[key];
      }

      // Return default preference
      return this.config.defaultPreferences[key] || defaultValue;

    } catch (error) {
      logger.error('Error getting user preference:', error);
      return defaultValue;
    }
  }

  /**
   * Get all user preferences
   * @param {string} userId - User ID
   * @returns {object} User preferences
   */
  getAllUserPreferences(userId) {
    try {
      const userPreferences = this.preferences.get(userId) || {};
      
      // Merge with default preferences
      return {
        ...this.config.defaultPreferences,
        ...userPreferences
      };

    } catch (error) {
      logger.error('Error getting all user preferences:', error);
      return this.config.defaultPreferences;
    }
  }

  /**
   * Reset user preferences
   * @param {string} userId - User ID
   * @param {Array} keys - Keys to reset (optional, resets all if not provided)
   * @returns {object} Reset result
   */
  async resetUserPreferences(userId, keys = null) {
    try {
      if (keys) {
        // Reset specific keys
        const currentPreferences = this.preferences.get(userId) || {};
        
        for (const key of keys) {
          delete currentPreferences[key];
        }

        this.preferences.set(userId, currentPreferences);
        await this.savePreferences(userId, currentPreferences);

        logger.info(`Reset specific preferences for user ${userId}: ${keys.join(', ')}`);
      } else {
        // Reset all preferences
        this.preferences.delete(userId);
        await this.savePreferences(userId, null);

        logger.info(`Reset all preferences for user ${userId}`);
      }

      return { success: true };

    } catch (error) {
      logger.error('Error resetting user preferences:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Set global preference
   * @param {string} key - Preference key
   * @param {any} value - Preference value
   * @returns {object} Set result
   */
  async setGlobalPreference(key, value) {
    try {
      // Validate preference
      const validation = this.validatePreference(key, value);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      this.globalPreferences.set(key, {
        value,
        updatedAt: Date.now
      });

      await this.saveGlobalPreference(key, value);

      logger.debug(`Set global preference ${key}`);
      return { success: true };

    } catch (error) {
      logger.error('Error setting global preference:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get global preference
   * @param {string} key - Preference key
   * @param {any} defaultValue - Default value if not found
   * @returns {any} Preference value
   */
  getGlobalPreference(key, defaultValue = null) {
    try {
      const preference = this.globalPreferences.get(key);
      
      if (preference) {
        return preference.value;
      }

      return defaultValue;

    } catch (error) {
      logger.error('Error getting global preference:', error);
      return defaultValue;
    }
  }

  /**
   * Get all global preferences
   * @returns {object} Global preferences
   */
  getAllGlobalPreferences() {
    try {
      const preferences = {};
      
      for (const [key, preference] of this.globalPreferences.entries()) {
        preferences[key] = preference.value;
      }

      return preferences;

    } catch (error) {
      logger.error('Error getting all global preferences:', error);
      return {};
    }
  }

  /**
   * Validate preference
   * @param {string} key - Preference key
   * @param {any} value - Preference value
   * @returns {object} Validation result
   */
  validatePreference(key, value) {
    try {
      const schema = this.schemas.get(key);
      
      if (!schema) {
        // No schema defined, allow any value
        return { valid: true };
      }

      // Type validation
      if (schema.type && typeof value !== schema.type) {
        return { valid: false, error: `Expected type ${schema.type}, got ${typeof value}` };
      }

      // Enum validation
      if (schema.enum && !schema.enum.includes(value)) {
        return { valid: false, error: `Value must be one of: ${schema.enum.join(', ')}` };
      }

      // Pattern validation
      if (schema.pattern && typeof value === 'string') {
        const regex = new RegExp(schema.pattern);
        if (!regex.test(value)) {
          return { valid: false, error: `Value does not match pattern: ${schema.pattern}` };
        }
      }

      // Range validation
      if (typeof value === 'number') {
        if (schema.minimum !== undefined && value < schema.minimum) {
          return { valid: false, error: `Value must be at least ${schema.minimum}` };
        }
        if (schema.maximum !== undefined && value > schema.maximum) {
          return { valid: false, error: `Value must be at most ${schema.maximum}` };
        }
      }

      return { valid: true };

    } catch (error) {
      logger.error('Error validating preference:', error);
      return { valid: false, error: 'Validation failed' };
    }
  }

  /**
   * Get preference categories
   * @returns {object} Preference categories
   */
  getPreferenceCategories() {
    return {
      appearance: {
        name: 'Appearance',
        description: 'Visual preferences and themes',
        preferences: ['theme', 'language', 'timezone', 'dateFormat', 'timeFormat']
      },
      behavior: {
        name: 'Behavior',
        description: 'Application behavior settings',
        preferences: ['autoSave', 'autoRefresh', 'refreshInterval', 'compactMode']
      },
      notifications: {
        name: 'Notifications',
        description: 'Notification preferences',
        preferences: ['emailNotifications', 'pushNotifications', 'inAppNotifications', 'notificationSound']
      },
      privacy: {
        name: 'Privacy',
        description: 'Privacy and data sharing settings',
        preferences: ['shareAnalytics', 'shareCrashReports', 'showOnlineStatus', 'showActivityStatus']
      },
      accessibility: {
        name: 'Accessibility',
        description: 'Accessibility preferences',
        preferences: ['highContrast', 'largeText', 'reduceMotion', 'screenReader']
      },
      advanced: {
        name: 'Advanced',
        description: 'Advanced preferences and features',
        preferences: ['debugMode', 'betaFeatures', 'experimentalFeatures', 'developerMode']
      }
    };
  }

  /**
   * Get preference schema
   * @param {string} key - Preference key
   * @returns {object|null} Schema definition
   */
  getPreferenceSchema(key) {
    return this.schemas.get(key) || null;
  }

  /**
   * Get all preference schemas
   * @returns {object} All schemas
   */
  getAllPreferenceSchemas() {
    const schemas = {};
    
    for (const [key, schema] of this.schemas.entries()) {
      schemas[key] = schema;
    }

    return schemas;
  }

  /**
   * Export user preferences
   * @param {string} userId - User ID
   * @param {Array} keys - Keys to export (optional)
   * @returns {object} Export result
   */
  async exportUserPreferences(userId, keys = null) {
    try {
      const preferences = this.getAllUserPreferences(userId);
      
      let exportData;
      if (keys) {
        exportData = {};
        keys.forEach(key => {
          if (preferences[key] !== undefined) {
            exportData[key] = preferences[key];
          }
        });
      } else {
        exportData = preferences;
      }

      const exportResult = {
        userId,
        preferences: exportData,
        exportedAt: Date.now,
        version: '1.0'
      };

      logger.info(`Exported preferences for user ${userId}`);
      return { success: true, data: exportResult };

    } catch (error) {
      logger.error('Error exporting user preferences:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Import user preferences
   * @param {string} userId - User ID
   * @param {object} importData - Import data
   * @param {boolean} overwrite - Whether to overwrite existing preferences
   * @returns {object} Import result
   */
  async importUserPreferences(userId, importData, overwrite = false) {
    try {
      if (!importData.preferences) {
        return { success: false, error: 'No preferences data found' };
      }

      const preferencesToImport = importData.preferences;
      
      if (!overwrite) {
        // Only import preferences that don't exist
        const existingPreferences = this.getAllUserPreferences(userId);
        for (const [key, value] of Object.entries(preferencesToImport)) {
          if (existingPreferences[key] === undefined) {
            const result = await this.setUserPreference(userId, key, value);
            if (!result.success) {
              return result;
            }
          }
        }
      } else {
        // Import all preferences
        const result = await this.setUserPreferences(userId, preferencesToImport);
        if (!result.success) {
          return result;
        }
      }

      logger.info(`Imported preferences for user ${userId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error importing user preferences:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Save preferences to database
   */
  async savePreferences(userId, preferences) {
    try {
      const jsonStore = getService('jsonStore');
      const allPreferences = await jsonStore.read('preference_manager_preferences', {});
      
      if (preferences) {
        allPreferences[userId] = preferences;
      } else {
        delete allPreferences[userId];
      }
      
      await jsonStore.write('preference_manager_preferences', allPreferences);
    } catch (error) {
      logger.error('Error saving preferences:', error);
    }
  }

  /**
   * Save global preference to database
   */
  async saveGlobalPreference(key, value) {
    try {
      const jsonStore = getService('jsonStore');
      const globalPreferences = await jsonStore.read('global_preferences', {});
      
      if (value !== undefined) {
        globalPreferences[key] = {
          value,
          updatedAt: Date.now
        };
      } else {
        delete globalPreferences[key];
      }
      
      await jsonStore.write('global_preferences', globalPreferences);
    } catch (error) {
      logger.error('Error saving global preference:', error);
    }
  }

  /**
   * Get preference manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalUsers: this.preferences.size,
      totalGlobalPreferences: this.globalPreferences.size,
      totalSchemas: this.schemas.size,
      averagePreferencesPerUser: this.preferences.size > 0 ? 
        Array.from(this.preferences.values()).reduce((sum, prefs) => sum + Object.keys(prefs).length, 0) / this.preferences.size : 0,
      config: this.config
    };
  }
}

module.exports = { PreferenceManager };
