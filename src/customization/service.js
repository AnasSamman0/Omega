/**
 * =============================================================================
 *  Customization Service
 *  Main customization management and coordination
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class CustomizationService {
  constructor() {
    this.themes = new Map(); // themeId -> theme configuration
    this.branding = new Map(); // brandingId -> branding configuration
    this.preferences = new Map(); // userId -> user preferences
    this.configurations = new Map(); // configId -> configuration data
    this.config = {
      enabled: true,
      defaultTheme: 'light',
      allowCustomThemes: true,
      allowCustomBranding: true,
      maxCustomThemes: 10,
      maxCustomBranding: 5,
      cacheEnabled: true,
      cacheTimeout: 300000 // 5 minutes
    };
  }

  /**
   * Initialize customization service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load themes
      await this.loadThemes();
      
      // Load branding
      await this.loadBranding();
      
      // Load preferences
      await this.loadPreferences();
      
      // Load configurations
      await this.loadConfigurations();
      
      // Setup default themes
      this.setupDefaultThemes();
      
      // Setup default branding
      this.setupDefaultBranding();
      
      // Setup event handlers
      this.setupEventHandlers();
      
      logger.info('Customization service initialized');
    } catch (error) {
      logger.error('Failed to initialize customization service:', error);
      throw error;
    }
  }

  /**
   * Load customization configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('customization_service_config', {
        enabled: true,
        defaultTheme: 'light',
        allowCustomThemes: true,
        allowCustomBranding: true,
        maxCustomThemes: 10,
        maxCustomBranding: 5,
        cacheEnabled: true,
        cacheTimeout: 300000,
        features: {
          themes: true,
          branding: true,
          preferences: true,
          configurations: true,
          customCSS: true,
          customJS: false
        },
        themes: {
          light: true,
          dark: true,
          auto: true,
          custom: true
        },
        branding: {
          logos: true,
          colors: true,
          fonts: true,
          custom: true
        },
        restrictions: {
          customCSS: true,
          customJS: false,
          fileUploads: true,
          maxFileSize: 5242880 // 5MB
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Customization service configuration loaded');
    } catch (error) {
      logger.error('Error loading customization service configuration:', error);
    }
  }

  /**
   * Load themes
   */
  async loadThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const themes = await jsonStore.read('customization_themes', {});
      
      for (const [themeId, themeData] of Object.entries(themes)) {
        this.themes.set(themeId, themeData);
      }
      
      logger.debug(`Loaded ${this.themes.size} themes`);
    } catch (error) {
      logger.error('Error loading themes:', error);
    }
  }

  /**
   * Load branding
   */
  async loadBranding() {
    try {
      const jsonStore = getService('jsonStore');
      const branding = await jsonStore.read('customization_branding', {});
      
      for (const [brandingId, brandingData] of Object.entries(branding)) {
        this.branding.set(brandingId, brandingData);
      }
      
      logger.debug(`Loaded ${this.branding.size} branding configurations`);
    } catch (error) {
      logger.error('Error loading branding:', error);
    }
  }

  /**
   * Load preferences
   */
  async loadPreferences() {
    try {
      const jsonStore = getService('jsonStore');
      const preferences = await jsonStore.read('customization_preferences', {});
      
      for (const [userId, preferenceData] of Object.entries(preferences)) {
        this.preferences.set(userId, preferenceData);
      }
      
      logger.debug(`Loaded ${this.preferences.size} user preferences`);
    } catch (error) {
      logger.error('Error loading preferences:', error);
    }
  }

  /**
   * Load configurations
   */
  async loadConfigurations() {
    try {
      const jsonStore = getService('jsonStore');
      const configurations = await jsonStore.read('customization_configurations', {});
      
      for (const [configId, configData] of Object.entries(configurations)) {
        this.configurations.set(configId, configData);
      }
      
      logger.debug(`Loaded ${this.configurations.size} configurations`);
    } catch (error) {
      logger.error('Error loading configurations:', error);
    }
  }

  /**
   * Setup default themes
   */
  setupDefaultThemes() {
    // Light theme
    this.registerTheme('light', {
      name: 'Light',
      displayName: 'Light Theme',
      description: 'Clean and bright light theme',
      type: 'builtin',
      enabled: true,
      colors: {
        primary: '#007bff',
        secondary: '#6c757d',
        success: '#28a745',
        danger: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8',
        background: '#ffffff',
        surface: '#f8f9fa',
        text: '#212529',
        textSecondary: '#6c757d',
        border: '#dee2e6'
      },
      fonts: {
        primary: 'Inter, system-ui, sans-serif',
        monospace: 'Fira Code, Monaco, monospace'
      },
      spacing: {
        xs: '0.25rem',
        sm: '0.5rem',
        md: '1rem',
        lg: '1.5rem',
        xl: '2rem'
      },
      borderRadius: {
        sm: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '1rem'
      },
      shadows: {
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.1)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.1)'
      }
    });

    // Dark theme
    this.registerTheme('dark', {
      name: 'Dark',
      displayName: 'Dark Theme',
      description: 'Dark theme for low-light environments',
      type: 'builtin',
      enabled: true,
      colors: {
        primary: '#0d6efd',
        secondary: '#6c757d',
        success: '#198754',
        danger: '#dc3545',
        warning: '#ffc107',
        info: '#0dcaf0',
        background: '#1a1a1a',
        surface: '#2d2d2d',
        text: '#ffffff',
        textSecondary: '#adb5bd',
        border: '#495057'
      },
      fonts: {
        primary: 'Inter, system-ui, sans-serif',
        monospace: 'Fira Code, Monaco, monospace'
      },
      spacing: {
        xs: '0.25rem',
        sm: '0.5rem',
        md: '1rem',
        lg: '1.5rem',
        xl: '2rem'
      },
      borderRadius: {
        sm: '0.25rem',
        md: '0.375rem',
        lg: '0.5rem',
        xl: '1rem'
      },
      shadows: {
        sm: '0 1px 2px 0 rgba(0, 0, 0, 0.3)',
        md: '0 4px 6px -1px rgba(0, 0, 0, 0.4)',
        lg: '0 10px 15px -3px rgba(0, 0, 0, 0.5)'
      }
    });

    // Auto theme
    this.registerTheme('auto', {
      name: 'Auto',
      displayName: 'Auto Theme',
      description: 'Automatically switches between light and dark based on system preference',
      type: 'builtin',
      enabled: true,
      autoSwitch: true,
      lightTheme: 'light',
      darkTheme: 'dark'
    });

    logger.debug('Setup default themes');
  }

  /**
   * Setup default branding
   */
  setupDefaultBranding() {
    // Default branding
    this.registerBranding('default', {
      name: 'Default',
      displayName: 'Default Branding',
      description: 'Default branding configuration',
      type: 'builtin',
      enabled: true,
      logo: {
        primary: '/assets/logo.png',
        secondary: '/assets/logo-secondary.png',
        favicon: '/assets/favicon.ico'
      },
      colors: {
        primary: '#007bff',
        secondary: '#6c757d',
        accent: '#17a2b8'
      },
      fonts: {
        heading: 'Inter, system-ui, sans-serif',
        body: 'Inter, system-ui, sans-serif',
        mono: 'Fira Code, Monaco, monospace'
      },
      metadata: {
        title: 'Discord Bot Dashboard',
        description: 'Manage your Discord bot with ease',
        author: 'Discord Bot Team',
        keywords: 'discord, bot, dashboard, management'
      }
    });

    logger.debug('Setup default branding');
  }

  /**
   * Setup event handlers
   */
  setupEventHandlers() {
    // This would setup event handlers for customization changes
    // In a real implementation, this would handle theme changes, etc.
  }

  /**
   * Register theme
   * @param {string} themeId - Theme ID
   * @param {object} theme - Theme configuration
   */
  registerTheme(themeId, theme) {
    try {
      const themeData = {
        id: themeId,
        name: theme.name,
        displayName: theme.displayName,
        description: theme.description,
        type: theme.type || 'custom',
        enabled: theme.enabled !== false,
        colors: theme.colors || {},
        fonts: theme.fonts || {},
        spacing: theme.spacing || {},
        borderRadius: theme.borderRadius || {},
        shadows: theme.shadows || {},
        customCSS: theme.customCSS || '',
        customJS: theme.customJS || '',
        autoSwitch: theme.autoSwitch || false,
        lightTheme: theme.lightTheme,
        darkTheme: theme.darkTheme,
        created: Date.now,
        updated: Date.now
      };

      this.themes.set(themeId, themeData);
      logger.info(`Registered theme: ${themeId}`);

    } catch (error) {
      logger.error('Error registering theme:', error);
    }
  }

  /**
   * Register branding
   * @param {string} brandingId - Branding ID
   * @param {object} branding - Branding configuration
   */
  registerBranding(brandingId, branding) {
    try {
      const brandingData = {
        id: brandingId,
        name: branding.name,
        displayName: branding.displayName,
        description: branding.description,
        type: branding.type || 'custom',
        enabled: branding.enabled !== false,
        logo: branding.logo || {},
        colors: branding.colors || {},
        fonts: branding.fonts || {},
        metadata: branding.metadata || {},
        created: Date.now,
        updated: Date.now
      };

      this.branding.set(brandingId, brandingData);
      logger.info(`Registered branding: ${brandingId}`);

    } catch (error) {
      logger.error('Error registering branding:', error);
    }
  }

  /**
   * Set user preference
   * @param {string} userId - User ID
   * @param {object} preferences - User preferences
   * @returns {object} Set result
   */
  async setUserPreference(userId, preferences) {
    try {
      const currentPreferences = this.preferences.get(userId) || {};
      
      const updatedPreferences = {
        ...currentPreferences,
        ...preferences,
        userId,
        updatedAt: Date.now
      };

      this.preferences.set(userId, updatedPreferences);
      await this.savePreferences(userId, updatedPreferences);

      logger.info(`Set preferences for user: ${userId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error setting user preference:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get user preference
   * @param {string} userId - User ID
   * @returns {object|null} User preferences
   */
  getUserPreference(userId) {
    return this.preferences.get(userId) || null;
  }

  /**
   * Get theme
   * @param {string} themeId - Theme ID
   * @returns {object|null} Theme configuration
   */
  getTheme(themeId) {
    return this.themes.get(themeId) || null;
  }

  /**
   * Get all themes
   * @param {object} filters - Theme filters
   * @returns {Array} Array of themes
   */
  getAllThemes(filters = {}) {
    let themes = Array.from(this.themes.values());

    // Apply filters
    if (filters.type) {
      themes = themes.filter(t => t.type === filters.type);
    }

    if (filters.enabled !== undefined) {
      themes = themes.filter(t => t.enabled === filters.enabled);
    }

    return themes;
  }

  /**
   * Get branding
   * @param {string} brandingId - Branding ID
   * @returns {object|null} Branding configuration
   */
  getBranding(brandingId) {
    return this.branding.get(brandingId) || null;
  }

  /**
   * Get all branding
   * @param {object} filters - Branding filters
   * @returns {Array} Array of branding configurations
   */
  getAllBranding(filters = {}) {
    let branding = Array.from(this.branding.values());

    // Apply filters
    if (filters.type) {
      branding = branding.filter(b => b.type === filters.type);
    }

    if (filters.enabled !== undefined) {
      branding = branding.filter(b => b.enabled === filters.enabled);
    }

    return branding;
  }

  /**
   * Get configuration
   * @param {string} configId - Configuration ID
   * @returns {object|null} Configuration data
   */
  getConfiguration(configId) {
    return this.configurations.get(configId) || null;
  }

  /**
   * Set configuration
   * @param {string} configId - Configuration ID
   * @param {object} config - Configuration data
   * @returns {object} Set result
   */
  async setConfiguration(configId, config) {
    try {
      const configData = {
        id: configId,
        ...config,
        updatedAt: Date.now
      };

      this.configurations.set(configId, configData);
      await this.saveConfiguration(configId, configData);

      logger.info(`Set configuration: ${configId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error setting configuration:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Generate theme CSS
   * @param {string} themeId - Theme ID
   * @returns {string} Generated CSS
   */
  generateThemeCSS(themeId) {
    try {
      const theme = this.getTheme(themeId);
      
      if (!theme) {
        return '';
      }

      let css = `/* Theme: ${theme.displayName} */\n`;
      css += `:root {\n`;

      // Add CSS variables for colors
      if (theme.colors) {
        css += `  /* Colors */\n`;
        for (const [key, value] of Object.entries(theme.colors)) {
          const cssVar = `--color-${key.replace(/([A-Z])/g, '-$1').toLowerCase()}`;
          css += `  ${cssVar}: ${value};\n`;
        }
        css += `\n`;
      }

      // Add CSS variables for fonts
      if (theme.fonts) {
        css += `  /* Fonts */\n`;
        for (const [key, value] of Object.entries(theme.fonts)) {
          const cssVar = `--font-${key}`;
          css += `  ${cssVar}: ${value};\n`;
        }
        css += `\n`;
      }

      // Add CSS variables for spacing
      if (theme.spacing) {
        css += `  /* Spacing */\n`;
        for (const [key, value] of Object.entries(theme.spacing)) {
          const cssVar = `--spacing-${key}`;
          css += `  ${cssVar}: ${value};\n`;
        }
        css += `\n`;
      }

      // Add CSS variables for border radius
      if (theme.borderRadius) {
        css += `  /* Border Radius */\n`;
        for (const [key, value] of Object.entries(theme.borderRadius)) {
          const cssVar = `--radius-${key}`;
          css += `  ${cssVar}: ${value};\n`;
        }
        css += `\n`;
      }

      // Add CSS variables for shadows
      if (theme.shadows) {
        css += `  /* Shadows */\n`;
        for (const [key, value] of Object.entries(theme.shadows)) {
          const cssVar = `--shadow-${key}`;
          css += `  ${cssVar}: ${value};\n`;
        }
        css += `\n`;
      }

      css += `}\n\n`;

      // Add custom CSS
      if (theme.customCSS) {
        css += `/* Custom CSS */\n`;
        css += theme.customCSS;
        css += `\n\n`;
      }

      return css;

    } catch (error) {
      logger.error('Error generating theme CSS:', error);
      return '';
    }
  }

  /**
   * Generate branding HTML
   * @param {string} brandingId - Branding ID
   * @returns {object} Generated HTML elements
   */
  generateBrandingHTML(brandingId) {
    try {
      const branding = this.getBranding(brandingId);
      
      if (!branding) {
        return {};
      }

      const html = {
        title: branding.metadata?.title || 'Discord Bot Dashboard',
        description: branding.metadata?.description || 'Manage your Discord bot with ease',
        favicon: branding.logo?.favicon || '/assets/favicon.ico',
        logo: branding.logo?.primary || '/assets/logo.png',
        logoSecondary: branding.logo?.secondary || '/assets/logo-secondary.png'
      };

      return html;

    } catch (error) {
      logger.error('Error generating branding HTML:', error);
      return {};
    }
  }

  /**
   * Apply theme to user
   * @param {string} userId - User ID
   * @param {string} themeId - Theme ID
   * @returns {object} Apply result
   */
  async applyThemeToUser(userId, themeId) {
    try {
      const theme = this.getTheme(themeId);
      
      if (!theme) {
        return { success: false, error: 'Theme not found' };
      }

      if (!theme.enabled) {
        return { success: false, error: 'Theme not enabled' };
      }

      // Update user preference
      await this.setUserPreference(userId, {
        theme: themeId,
        themeUpdatedAt: Date.now
      });

      logger.info(`Applied theme ${themeId} to user ${userId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error applying theme to user:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Apply branding to server
   * @param {string} serverId - Server ID
   * @param {string} brandingId - Branding ID
   * @returns {object} Apply result
   */
  async applyBrandingToServer(serverId, brandingId) {
    try {
      const branding = this.getBranding(brandingId);
      
      if (!branding) {
        return { success: false, error: 'Branding not found' };
      }

      if (!branding.enabled) {
        return { success: false, error: 'Branding not enabled' };
      }

      // Update server configuration
      await this.setConfiguration(`server_${serverId}`, {
        brandingId,
        brandingUpdatedAt: Date.now
      });

      logger.info(`Applied branding ${brandingId} to server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error applying branding to server:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create custom theme
   * @param {string} themeId - Theme ID
   * @param {object} themeData - Theme data
   * @returns {object} Creation result
   */
  async createCustomTheme(themeId, themeData) {
    try {
      if (!this.config.allowCustomThemes) {
        return { success: false, error: 'Custom themes not allowed' };
      }

      const customThemes = Array.from(this.themes.values())
        .filter(t => t.type === 'custom');

      if (customThemes.length >= this.config.maxCustomThemes) {
        return { success: false, error: 'Maximum custom themes reached' };
      }

      // Register custom theme
      this.registerTheme(themeId, {
        ...themeData,
        type: 'custom',
        enabled: true
      });

      await this.saveTheme(themeId, this.getTheme(themeId));

      logger.info(`Created custom theme: ${themeId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error creating custom theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create custom branding
   * @param {string} brandingId - Branding ID
   * @param {object} brandingData - Branding data
   * @returns {object} Creation result
   */
  async createCustomBranding(brandingId, brandingData) {
    try {
      if (!this.config.allowCustomBranding) {
        return { success: false, error: 'Custom branding not allowed' };
      }

      const customBranding = Array.from(this.branding.values())
        .filter(b => b.type === 'custom');

      if (customBranding.length >= this.config.maxCustomBranding) {
        return { success: false, error: 'Maximum custom branding reached' };
      }

      // Register custom branding
      this.registerBranding(brandingId, {
        ...brandingData,
        type: 'custom',
        enabled: true
      });

      await this.saveBranding(brandingId, this.getBranding(brandingId));

      logger.info(`Created custom branding: ${brandingId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error creating custom branding:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Save theme to database
   */
  async saveTheme(themeId, theme) {
    try {
      const jsonStore = getService('jsonStore');
      const themes = await jsonStore.read('customization_themes', {});
      
      if (theme) {
        themes[themeId] = theme;
      } else {
        delete themes[themeId];
      }
      
      await jsonStore.write('customization_themes', themes);
    } catch (error) {
      logger.error('Error saving theme:', error);
    }
  }

  /**
   * Save branding to database
   */
  async saveBranding(brandingId, branding) {
    try {
      const jsonStore = getService('jsonStore');
      const brandingConfigs = await jsonStore.read('customization_branding', {});
      
      if (branding) {
        brandingConfigs[brandingId] = branding;
      } else {
        delete brandingConfigs[brandingId];
      }
      
      await jsonStore.write('customization_branding', brandingConfigs);
    } catch (error) {
      logger.error('Error saving branding:', error);
    }
  }

  /**
   * Save preferences to database
   */
  async savePreferences(userId, preferences) {
    try {
      const jsonStore = getService('jsonStore');
      const allPreferences = await jsonStore.read('customization_preferences', {});
      
      if (preferences) {
        allPreferences[userId] = preferences;
      } else {
        delete allPreferences[userId];
      }
      
      await jsonStore.write('customization_preferences', allPreferences);
    } catch (error) {
      logger.error('Error saving preferences:', error);
    }
  }

  /**
   * Save configuration to database
   */
  async saveConfiguration(configId, config) {
    try {
      const jsonStore = getService('jsonStore');
      const configurations = await jsonStore.read('customization_configurations', {});
      
      if (config) {
        configurations[configId] = config;
      } else {
        delete configurations[configId];
      }
      
      await jsonStore.write('customization_configurations', configurations);
    } catch (error) {
      logger.error('Error saving configuration:', error);
    }
  }

  /**
   * Get customization service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalThemes: this.themes.size,
      enabledThemes: Array.from(this.themes.values()).filter(t => t.enabled).length,
      customThemes: Array.from(this.themes.values()).filter(t => t.type === 'custom').length,
      totalBranding: this.branding.size,
      enabledBranding: Array.from(this.branding.values()).filter(b => b.enabled).length,
      customBranding: Array.from(this.branding.values()).filter(b => b.type === 'custom').length,
      totalPreferences: this.preferences.size,
      totalConfigurations: this.configurations.size,
      config: this.config
    };
  }
}

module.exports = { CustomizationService };
