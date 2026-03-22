/**
 * =============================================================================
 *  Dashboard Themes
 *  Dashboard theme management and styling
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardThemes {
  constructor() {
    this.themes = new Map(); // themeId -> theme configuration
    this.userThemes = new Map(); // userId -> user theme preferences
    this.customThemes = new Map(); // themeId -> custom theme data
    this.config = {
      enabled: true,
      defaultTheme: 'light',
      autoSwitch: true,
      customThemes: true,
      maxCustomThemes: 10,
      cacheEnabled: true,
      cacheTimeout: 300000 // 5 minutes
    };
  }

  /**
   * Initialize dashboard themes
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load themes
      await this.loadThemes();
      
      // Load user theme preferences
      await this.loadUserThemes();
      
      // Load custom themes
      await this.loadCustomThemes();
      
      // Register default themes
      this.registerDefaultThemes();
      
      logger.info('Dashboard themes initialized');
    } catch (error) {
      logger.error('Failed to initialize dashboard themes:', error);
      throw error;
    }
  }

  /**
   * Load theme configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('dashboard_themes_config', {
        enabled: true,
        defaultTheme: 'light',
        autoSwitch: true,
        customThemes: true,
        maxCustomThemes: 10,
        cacheEnabled: true,
        cacheTimeout: 300000,
        features: {
          darkMode: true,
          autoSwitching: true,
          customThemes: true,
          themePresets: true,
          colorCustomization: true,
          fontCustomization: true
        },
        defaults: {
          fontFamily: 'Inter, system-ui, sans-serif',
          fontSize: '14px',
          borderRadius: '8px',
          boxShadow: '0 2px 8px rgba(0, 0, 0, 0.1)',
          transition: 'all 0.3s ease'
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard themes configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard themes configuration:', error);
    }
  }

  /**
   * Load themes
   */
  async loadThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const themes = await jsonStore.read('dashboard_themes', {});
      
      for (const [themeId, themeData] of Object.entries(themes)) {
        this.themes.set(themeId, themeData);
      }
      
      logger.debug(`Loaded ${this.themes.size} dashboard themes`);
    } catch (error) {
      logger.error('Error loading dashboard themes:', error);
    }
  }

  /**
   * Load user theme preferences
   */
  async loadUserThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const userThemes = await jsonStore.read('user_theme_preferences', {});
      
      for (const [userId, themeData] of Object.entries(userThemes)) {
        this.userThemes.set(userId, themeData);
      }
      
      logger.debug(`Loaded theme preferences for ${this.userThemes.size} users`);
    } catch (error) {
      logger.error('Error loading user theme preferences:', error);
    }
  }

  /**
   * Load custom themes
   */
  async loadCustomThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const customThemes = await jsonStore.read('custom_dashboard_themes', {});
      
      for (const [themeId, themeData] of Object.entries(customThemes)) {
        this.customThemes.set(themeId, themeData);
      }
      
      logger.debug(`Loaded ${this.customThemes.size} custom themes`);
    } catch (error) {
      logger.error('Error loading custom themes:', error);
    }
  }

  /**
   * Register default themes
   */
  registerDefaultThemes() {
    // Light theme
    this.registerTheme('light', {
      name: 'Light',
      description: 'Light theme with bright colors',
      type: 'default',
      darkMode: false,
      colors: {
        primary: '#007bff',
        secondary: '#6c757d',
        success: '#28a745',
        danger: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8',
        background: '#ffffff',
        surface: '#f8f9fa',
        card: '#ffffff',
        text: '#212529',
        textSecondary: '#6c757d',
        border: '#dee2e6',
        shadow: 'rgba(0, 0, 0, 0.1)',
        accent: '#6610f2'
      },
      typography: {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '14px',
        fontWeight: '400',
        lineHeight: '1.5',
        headingFontWeight: '600',
        headingFontFamily: 'Inter, system-ui, sans-serif'
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        xxl: '48px'
      },
      borderRadius: {
        sm: '4px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        full: '9999px'
      },
      shadows: {
        sm: '0 1px 2px rgba(0, 0, 0, 0.05)',
        md: '0 2px 4px rgba(0, 0, 0, 0.1)',
        lg: '0 4px 8px rgba(0, 0, 0, 0.15)',
        xl: '0 8px 16px rgba(0, 0, 0, 0.2)'
      },
      transitions: {
        fast: '150ms ease-in-out',
        normal: '300ms ease-in-out',
        slow: '500ms ease-in-out'
      },
      css: `
        :root {
          --primary: #007bff;
          --secondary: #6c757d;
          --success: #28a745;
          --danger: #dc3545;
          --warning: #ffc107;
          --info: #17a2b8;
          --background: #ffffff;
          --surface: #f8f9fa;
          --card: #ffffff;
          --text: #212529;
          --text-secondary: #6c757d;
          --border: #dee2e6;
          --shadow: rgba(0, 0, 0, 0.1);
          --accent: #6610f2;
        }
        
        body {
          background-color: var(--background);
          color: var(--text);
          font-family: var(--font-family);
          font-size: var(--font-size);
          line-height: var(--line-height);
        }
        
        .card {
          background-color: var(--card);
          border: 1px solid var(--border);
          border-radius: var(--border-radius-md);
          box-shadow: var(--shadow-md);
        }
        
        .btn-primary {
          background-color: var(--primary);
          border-color: var(--primary);
          color: white;
        }
        
        .btn-primary:hover {
          background-color: #0056b3;
          border-color: #0056b3;
        }
      `
    });

    // Dark theme
    this.registerTheme('dark', {
      name: 'Dark',
      description: 'Dark theme with dark colors',
      type: 'default',
      darkMode: true,
      colors: {
        primary: '#0d6efd',
        secondary: '#6c757d',
        success: '#198754',
        danger: '#dc3545',
        warning: '#ffc107',
        info: '#0dcaf0',
        background: '#121212',
        surface: '#1e1e1e',
        card: '#1f1f1f',
        text: '#ffffff',
        textSecondary: '#adb5bd',
        border: '#404040',
        shadow: 'rgba(0, 0, 0, 0.3)',
        accent: '#7c3aed'
      },
      typography: {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '14px',
        fontWeight: '400',
        lineHeight: '1.5',
        headingFontWeight: '600',
        headingFontFamily: 'Inter, system-ui, sans-serif'
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        xxl: '48px'
      },
      borderRadius: {
        sm: '4px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        full: '9999px'
      },
      shadows: {
        sm: '0 1px 2px rgba(0, 0, 0, 0.3)',
        md: '0 2px 4px rgba(0, 0, 0, 0.4)',
        lg: '0 4px 8px rgba(0, 0, 0, 0.5)',
        xl: '0 8px 16px rgba(0, 0, 0, 0.6)'
      },
      transitions: {
        fast: '150ms ease-in-out',
        normal: '300ms ease-in-out',
        slow: '500ms ease-in-out'
      },
      css: `
        :root {
          --primary: #0d6efd;
          --secondary: #6c757d;
          --success: #198754;
          --danger: #dc3545;
          --warning: #ffc107;
          --info: #0dcaf0;
          --background: #121212;
          --surface: #1e1e1e;
          --card: #1f1f1f;
          --text: #ffffff;
          --text-secondary: #adb5bd;
          --border: #404040;
          --shadow: rgba(0, 0, 0, 0.3);
          --accent: #7c3aed;
        }
        
        body {
          background-color: var(--background);
          color: var(--text);
          font-family: var(--font-family);
          font-size: var(--font-size);
          line-height: var(--line-height);
        }
        
        .card {
          background-color: var(--card);
          border: 1px solid var(--border);
          border-radius: var(--border-radius-md);
          box-shadow: var(--shadow-md);
        }
        
        .btn-primary {
          background-color: var(--primary);
          border-color: var(--primary);
          color: white;
        }
        
        .btn-primary:hover {
          background-color: #0b5ed7;
          border-color: #0b5ed7;
        }
      `
    });

    // Auto theme
    this.registerTheme('auto', {
      name: 'Auto',
      description: 'Automatically switches between light and dark themes',
      type: 'default',
      darkMode: false,
      autoSwitch: true,
      colors: {
        primary: '#007bff',
        secondary: '#6c757d',
        success: '#28a745',
        danger: '#dc3545',
        warning: '#ffc107',
        info: '#17a2b8',
        background: '#ffffff',
        surface: '#f8f9fa',
        card: '#ffffff',
        text: '#212529',
        textSecondary: '#6c757d',
        border: '#dee2e6',
        shadow: 'rgba(0, 0, 0, 0.1)',
        accent: '#6610f2'
      },
      typography: {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '14px',
        fontWeight: '400',
        lineHeight: '1.5',
        headingFontWeight: '600',
        headingFontFamily: 'Inter, system-ui, sans-serif'
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        xxl: '48px'
      },
      borderRadius: {
        sm: '4px',
        md: '8px',
        lg: '12px',
        xl: '16px',
        full: '9999px'
      },
      shadows: {
        sm: '0 1px 2px rgba(0, 0, 0, 0.05)',
        md: '0 2px 4px rgba(0, 0, 0, 0.1)',
        lg: '0 4px 8px rgba(0, 0, 0, 0.15)',
        xl: '0 8px 16px rgba(0, 0, 0, 0.2)'
      },
      transitions: {
        fast: '150ms ease-in-out',
        normal: '300ms ease-in-out',
        slow: '500ms ease-in-out'
      },
      css: `
        :root {
          --primary: #007bff;
          --secondary: #6c757d;
          --success: #28a745;
          --danger: #dc3545;
          --warning: #ffc107;
          --info: #17a2b8;
          --background: #ffffff;
          --surface: #f8f9fa;
          --card: #ffffff;
          --text: #212529;
          --text-secondary: #6c757d;
          --border: #dee2e6;
          --shadow: rgba(0, 0, 0, 0.1);
          --accent: #6610f2;
        }
        
        @media (prefers-color-scheme: dark) {
          :root {
            --primary: #0d6efd;
            --secondary: #6c757d;
            --success: #198754;
            --danger: #dc3545;
            --warning: #ffc107;
            --info: #0dcaf0;
            --background: #121212;
            --surface: #1e1e1e;
            --card: #1f1f1f;
            --text: #ffffff;
            --text-secondary: #adb5bd;
            --border: #404040;
            --shadow: rgba(0, 0, 0, 0.3);
            --accent: #7c3aed;
          }
        }
        
        body {
          background-color: var(--background);
          color: var(--text);
          font-family: var(--font-family);
          font-size: var(--font-size);
          line-height: var(--line-height);
          transition: background-color 0.3s ease, color 0.3s ease;
        }
        
        .card {
          background-color: var(--card);
          border: 1px solid var(--border);
          border-radius: var(--border-radius-md);
          box-shadow: var(--shadow-md);
          transition: background-color 0.3s ease, border-color 0.3s ease;
        }
        
        .btn-primary {
          background-color: var(--primary);
          border-color: var(--primary);
          color: white;
        }
        
        .btn-primary:hover {
          background-color: #0056b3;
          border-color: #0056b3;
        }
      `
    });

    // Premium theme
    this.registerTheme('premium', {
      name: 'Premium',
      description: 'Premium theme with enhanced styling',
      type: 'premium',
      darkMode: false,
      colors: {
        primary: '#6366f1',
        secondary: '#8b5cf6',
        success: '#10b981',
        danger: '#ef4444',
        warning: '#f59e0b',
        info: '#3b82f6',
        background: '#f9fafb',
        surface: '#ffffff',
        card: '#ffffff',
        text: '#1f2937',
        textSecondary: '#64748b',
        border: '#e5e7eb',
        shadow: 'rgba(99, 102, 241, 0.1)',
        accent: '#8b5cf6'
      },
      typography: {
        fontFamily: 'Inter, system-ui, sans-serif',
        fontSize: '14px',
        fontWeight: '400',
        lineHeight: '1.5',
        headingFontWeight: '700',
        headingFontFamily: 'Inter, system-ui, sans-serif'
      },
      spacing: {
        xs: '4px',
        sm: '8px',
        md: '16px',
        lg: '24px',
        xl: '32px',
        xxl: '48px'
      },
      borderRadius: {
        sm: '6px',
        md: '10px',
        lg: '14px',
        xl: '18px',
        full: '9999px'
      },
      shadows: {
        sm: '0 1px 3px rgba(99, 102, 241, 0.1)',
        md: '0 4px 6px rgba(99, 102, 241, 0.15)',
        lg: '0 8px 12px rgba(99, 102, 241, 0.2)',
        xl: '0 16px 24px rgba(99, 102, 241, 0.25)'
      },
      transitions: {
        fast: '150ms ease-in-out',
        normal: '300ms ease-in-out',
        slow: '500ms ease-in-out'
      },
      css: `
        :root {
          --primary: #6366f1;
          --secondary: #8b5cf6;
          --success: #10b981;
          --danger: #ef4444;
          --warning: #f59e0b;
          --info: #3b82f6;
          --background: #f9fafb;
          --surface: #ffffff;
          --card: #ffffff;
          --text: #1f2937;
          --text-secondary: #64748b;
          --border: #e5e7eb;
          --shadow: rgba(99, 102, 241, 0.1);
          --accent: #8b5cf6;
        }
        
        body {
          background-color: var(--background);
          color: var(--text);
          font-family: var(--font-family);
          font-size: var(--font-size);
          line-height: var(--line-height);
        }
        
        .card {
          background-color: var(--card);
          border: 1px solid var(--border);
          border-radius: var(--border-radius-md);
          box-shadow: var(--shadow-md);
        }
        
        .btn-primary {
          background: linear-gradient(135deg, var(--primary) 0%, var(--secondary) 100%);
          border: none;
          color: white;
          font-weight: 500;
        }
        
        .btn-primary:hover {
          transform: translateY(-2px);
          box-shadow: var(--shadow-lg);
        }
      `
    });

    logger.debug('Registered default themes');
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
        description: theme.description,
        type: theme.type || 'custom',
        darkMode: theme.darkMode || false,
        autoSwitch: theme.autoSwitch || false,
        colors: theme.colors || {},
        typography: theme.typography || {},
        spacing: theme.spacing || {},
        borderRadius: theme.borderRadius || {},
        shadows: theme.shadows || {},
        transitions: theme.transitions || {},
        css: theme.css || '',
        created: Date.now(),
        version: '1.0.0'
      };

      this.themes.set(themeId, themeData);
      logger.debug(`Registered theme: ${themeId}`);

    } catch (error) {
      logger.error('Error registering theme:', error);
    }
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

    if (filters.darkMode !== undefined) {
      themes = themes.filter(t => t.darkMode === filters.darkMode);
    }

    return themes;
  }

  /**
   * Get theme for user
   * @param {string} userId - User ID
   * @returns {object} User theme
   */
  getUserTheme(userId) {
    const userPreference = this.userThemes.get(userId);
    const themeId = userPreference?.theme || this.config.defaultTheme;
    
    let theme = this.getTheme(themeId);
    
    // Handle auto theme switching
    if (theme?.autoSwitch) {
      const hour = new Date().getHours();
      const isDarkMode = hour >= 18 || hour < 6;
      
      if (isDarkMode) {
        // Switch to dark variant
        theme = this.getTheme('dark');
      } else {
        theme = this.getTheme('light');
      }
    }

    return theme || this.getTheme(this.config.defaultTheme);
  }

  /**
   * Set user theme preference
   * @param {string} userId - User ID
   * @param {string} themeId - Theme ID
   * @returns {object} Set result
   */
  async setUserTheme(userId, themeId) {
    try {
      const theme = this.getTheme(themeId);
      
      if (!theme) {
        return { success: false, error: 'Theme not found' };
      }

      const userPreference = {
        userId,
        theme: themeId,
        updatedAt: Date.now,
        customizations: {}
      };

      this.userThemes.set(userId, userPreference);
      await this.saveUserTheme(userId, userPreference);

      logger.info(`Set theme for user ${userId}: ${themeId}`);

      return { success: true, theme };

    } catch (error) {
      logger.error('Error setting user theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create custom theme
   * @param {string} userId - User ID
   * @param {object} themeData - Custom theme data
   * @returns {object} Creation result
   */
  async createCustomTheme(userId, themeData) {
    try {
      if (!this.config.customThemes) {
        return { success: false, error: 'Custom themes are disabled' };
      }

      // Check user's custom theme limit
      const userCustomThemes = Array.from(this.customThemes.values())
        .filter(t => t.userId === userId);
      
      if (userCustomThemes.length >= this.config.maxCustomThemes) {
        return { success: false, error: 'Maximum custom themes limit reached' };
      }

      const themeId = this.generateThemeId();
      
      const customTheme = {
        id: themeId,
        userId,
        name: themeData.name,
        description: themeData.description,
        type: 'custom',
        darkMode: themeData.darkMode || false,
        colors: themeData.colors || {},
        typography: themeData.typography || {},
        spacing: themeData.spacing || {},
        borderRadius: themeData.borderRadius || {},
        shadows: themeData.shadows || {},
        transitions: themeData.transitions || {},
        css: themeData.css || '',
        created: Date.now(),
        version: '1.0.0'
      };

      this.customThemes.set(themeId, customTheme);
      await this.saveCustomTheme(themeId, customTheme);

      logger.info(`Created custom theme for user ${userId}: ${themeId}`);

      return { success: true, theme: customTheme };

    } catch (error) {
      logger.error('Error creating custom theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Update custom theme
   * @param {string} themeId - Theme ID
   * @param {object} updates - Theme updates
   * @returns {object} Update result
   */
  async updateCustomTheme(themeId, updates) {
    try {
      const customTheme = this.customThemes.get(themeId);
      
      if (!customTheme) {
        return { success: false, error: 'Custom theme not found' };
      }

      // Apply updates
      Object.assign(customTheme, updates);
      customTheme.updatedAt = Date.now();
      customTheme.version = this.incrementVersion(customTheme.version);

      this.customThemes.set(themeId, customTheme);
      await this.saveCustomTheme(themeId, customTheme);

      logger.info(`Updated custom theme: ${themeId}`);

      return { success: true, theme: customTheme };

    } catch (error) {
      logger.error('Error updating custom theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Delete custom theme
   * @param {string} themeId - Theme ID
   * @param {string} userId - User ID (for authorization)
   * @returns {object} Deletion result
   */
  async deleteCustomTheme(themeId, userId) {
    try {
      const customTheme = this.customThemes.get(themeId);
      
      if (!customTheme) {
        return { success: false, error: 'Custom theme not found' };
      }

      // Check ownership
      if (customTheme.userId !== userId) {
        return { success: false, error: 'Insufficient permissions' };
      }

      this.customThemes.delete(themeId);
      await this.saveCustomTheme(themeId, null);

      logger.info(`Deleted custom theme: ${themeId}`);

      return { success: true };

    } catch (error) {
      logger.error('Error deleting custom theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get user custom themes
   * @param {string} userId - User ID
   * @returns {Array} Array of custom themes
   */
  getUserCustomThemes(userId) {
    return Array.from(this.customThemes.values())
      .filter(theme => theme.userId === userId);
  }

  /**
   * Generate theme CSS
   * @param {string} themeId - Theme ID
   * @returns {string} CSS string
   */
  generateThemeCSS(themeId) {
    const theme = this.getTheme(themeId);
    
    if (!theme) {
      return '';
    }

    let css = theme.css || '';

    // Generate CSS variables
    css += '\n:root {\n';
    for (const [key, value] of Object.entries(theme.colors)) {
      css += `  --${key}: ${value};\n`;
    }
    
    for (const [key, value] of Object.entries(theme.typography)) {
      css += `  --${key}: ${value};\n`;
    }
    
    for (const [key, value] of Object.entries(theme.spacing)) {
      css += `  --${key}: ${value};\n`;
    }
    
    for (const [key, value] of Object.entries(theme.borderRadius)) {
      css += `  --border-radius-${key}: ${value};\n`;
    }
    
    for (const [key, value] of Object.entries(theme.shadows)) {
      css += `  --shadow-${key}: ${value};\n`;
    }
    
    for (const [key, value] of Object.entries(theme.transitions)) {
      css += `  --transition-${key}: ${value};\n`;
    }
    
    css += '}\n';

    // Generate body styles
    css += `
      body {
        background-color: var(--background);
        color: var(--text);
        font-family: var(--font-family);
        font-size: var(--font-size);
        line-height: var(--line-height);
        transition: background-color 0.3s ease, color 0.3s ease;
      }
    `;

    return css;
  }

  /**
   * Apply theme to page
   * @param {string} themeId - Theme ID
   */
  applyTheme(themeId) {
    const theme = this.getTheme(themeId);
    
    if (!theme) {
      return;
    }

    // Generate and inject CSS
    const css = this.generateThemeCSS(themeId);
    
    // Remove existing theme CSS
    const existingThemeCSS = document.getElementById('dashboard-theme-css');
    if (existingThemeCSS) {
      existingThemeCSS.remove();
    }

    // Add new theme CSS
    const styleElement = document.createElement('style');
    styleElement.id = 'dashboard-theme-css';
    styleElement.textContent = css;
    document.head.appendChild(styleElement);

    // Update body class
    document.body.className = theme.darkMode ? 'dark-theme' : 'light-theme';
  }

  /**
   * Generate theme ID
   * @returns {string} Theme ID
   */
  generateThemeId() {
    return `theme_${Date.now()}_${Math.random().toString(36).substr(2, 8)}`;
  }

  /**
   * Increment version
   * @param {string} version - Current version
   * @returns {string} New version
   */
  incrementVersion(version) {
    const parts = version.split('.');
    const patch = parseInt(parts[2] || '0') + 1;
    return `${parts[0]}.${parts[1]}.${patch}`;
  }

  /**
   * Save user theme preference
   */
  async saveUserTheme(userId, userTheme) {
    try {
      const jsonStore = getService('jsonStore');
      const userThemes = await jsonStore.read('user_theme_preferences', {});
      
      if (userTheme) {
        userThemes[userId] = userTheme;
      } else {
        delete userThemes[userId];
      }
      
      await jsonStore.write('user_theme_preferences', userThemes);
    } catch (error) {
      logger.error('Error saving user theme:', error);
    }
  }

  /**
   * Save custom theme
   */
  async saveCustomTheme(themeId, theme) {
    try {
      const jsonStore = getService('jsonStore');
      const customThemes = await jsonStore.read('custom_dashboard_themes', {});
      
      if (theme) {
        customThemes[themeId] = theme;
      } else {
        delete customThemes[themeId];
      }
      
      await jsonStore.write('custom_dashboard_themes', customThemes);
    } catch (error) {
      logger.error('Error saving custom theme:', error);
    }
  }

  /**
   * Get themes service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalThemes: this.themes.size,
      userThemes: this.userThemes.size,
      customThemes: this.customThemes.size,
      defaultThemes: Array.from(this.themes.values()).filter(t => t.type === 'default').length,
      config: this.config
    };
  }
}

module.exports = { DashboardThemes };
