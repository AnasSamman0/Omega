/**
 * =============================================================================
 *  Theme Manager
 *  Theme management, switching, and customization
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ThemeManager {
  constructor() {
    this.themes = new Map(); // themeId -> theme configuration
    this.activeThemes = new Map(); // userId -> active theme
    this.themeCache = new Map(); // cacheId -> cached CSS
    this.config = {
      enabled: true,
      defaultTheme: 'light',
      cacheEnabled: true,
      cacheTimeout: 300000, // 5 minutes
      autoSwitchEnabled: true,
      transitionDuration: 300
    };
  }

  /**
   * Initialize theme manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load themes
      await this.loadThemes();
      
      // Load active themes
      await this.loadActiveThemes();
      
      // Setup theme switching
      this.setupThemeSwitching();
      
      // Setup auto theme switching
      this.setupAutoThemeSwitching();
      
      logger.info('Theme manager initialized');
    } catch (error) {
      logger.error('Failed to initialize theme manager:', error);
      throw error;
    }
  }

  /**
   * Load theme configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('theme_manager_config', {
        enabled: true,
        defaultTheme: 'light',
        cacheEnabled: true,
        cacheTimeout: 300000,
        autoSwitchEnabled: true,
        transitionDuration: 300,
        features: {
          switching: true,
          autoSwitching: true,
          caching: true,
          transitions: true,
          customCSS: true
        },
        themes: {
          light: true,
          dark: true,
          auto: true,
          custom: true
        },
        transitions: {
          enabled: true,
          duration: 300,
          easing: 'ease-in-out'
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Theme manager configuration loaded');
    } catch (error) {
      logger.error('Error loading theme manager configuration:', error);
    }
  }

  /**
   * Load themes
   */
  async loadThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const themes = await jsonStore.read('theme_manager_themes', {});
      
      for (const [themeId, themeData] of Object.entries(themes)) {
        this.themes.set(themeId, themeData);
      }
      
      logger.debug(`Loaded ${this.themes.size} themes`);
    } catch (error) {
      logger.error('Error loading themes:', error);
    }
  }

  /**
   * Load active themes
   */
  async loadActiveThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const activeThemes = await jsonStore.read('active_themes', {});
      
      for (const [userId, themeId] of Object.entries(activeThemes)) {
        this.activeThemes.set(userId, themeId);
      }
      
      logger.debug(`Loaded ${this.activeThemes.size} active themes`);
    } catch (error) {
      logger.error('Error loading active themes:', error);
    }
  }

  /**
   * Setup theme switching
   */
  setupThemeSwitching() {
    // This would setup theme switching logic
    // In a real implementation, this would handle DOM manipulation
  }

  /**
   * Setup auto theme switching
   */
  setupAutoThemeSwitching() {
    if (!this.config.autoSwitchEnabled) {
      return;
    }

    // Listen for system theme changes
    if ('matchMedia' in window) {
      const darkModeQuery = window.matchMedia('(prefers-color-scheme: dark)');
      
      darkModeQuery.addEventListener('change', (e) => {
        this.handleSystemThemeChange(e.matches);
      });
    }

    // Check initial system theme
    if ('matchMedia' in window) {
      const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
      this.handleSystemThemeChange(prefersDark);
    }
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
   * Switch theme
   * @param {string} userId - User ID
   * @param {string} themeId - Theme ID
   * @returns {object} Switch result
   */
  async switchTheme(userId, themeId) {
    try {
      const theme = this.themes.get(themeId);
      
      if (!theme) {
        return { success: false, error: 'Theme not found' };
      }

      if (!theme.enabled) {
        return { success: false, error: 'Theme not enabled' };
      }

      // Handle auto theme switching
      if (theme.autoSwitch) {
        const systemPrefersDark = this.getSystemThemePreference();
        const actualThemeId = systemPrefersDark ? theme.darkTheme : theme.lightTheme;
        const actualTheme = this.themes.get(actualThemeId);
        
        if (!actualTheme) {
          return { success: false, error: 'Auto theme target not found' };
        }

        this.activeThemes.set(userId, actualThemeId);
        await this.applyTheme(userId, actualTheme);
        
        return { success: true, themeId: actualThemeId, autoSwitched: true };
      }

      // Apply theme
      this.activeThemes.set(userId, themeId);
      await this.applyTheme(userId, theme);

      logger.info(`Switched theme for user ${userId} to ${themeId}`);
      return { success: true, themeId };

    } catch (error) {
      logger.error('Error switching theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Apply theme
   * @param {string} userId - User ID
   * @param {object} theme - Theme configuration
   */
  async applyTheme(userId, theme) {
    try {
      // Generate theme CSS
      const css = this.generateThemeCSS(theme);
      
      // Apply CSS to DOM
      this.applyThemeCSS(css, theme.id);
      
      // Apply custom JavaScript if present
      if (theme.customJS) {
        this.applyThemeJS(theme.customJS, theme.id);
      }

      // Save active theme
      await this.saveActiveTheme(userId, theme.id);

      // Clear cache for this theme
      this.clearThemeCache(theme.id);

    } catch (error) {
      logger.error('Error applying theme:', error);
    }
  }

  /**
   * Generate theme CSS
   * @param {object} theme - Theme configuration
   * @returns {string} Generated CSS
   */
  generateThemeCSS(theme) {
    try {
      // Check cache first
      if (this.config.cacheEnabled) {
        const cacheKey = this.generateCacheKey(theme);
        const cached = this.themeCache.get(cacheKey);
        
        if (cached && (Date.now() - cached.timestamp) < this.config.cacheTimeout) {
          return cached.css;
        }
      }

      let css = `/* Theme: ${theme.displayName} */\n`;
      css += `[data-theme="${theme.id}"] {\n`;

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

      // Add theme-specific styles
      css += this.generateThemeSpecificStyles(theme);

      // Add custom CSS
      if (theme.customCSS) {
        css += `/* Custom CSS */\n`;
        css += theme.customCSS;
        css += `\n\n`;
      }

      // Add transition styles
      if (this.config.transitions.enabled) {
        css += this.generateTransitionStyles();
      }

      // Cache CSS
      if (this.config.cacheEnabled) {
        const cacheKey = this.generateCacheKey(theme);
        this.themeCache.set(cacheKey, {
          css,
          timestamp: Date.now
        });
      }

      return css;

    } catch (error) {
      logger.error('Error generating theme CSS:', error);
      return '';
    }
  }

  /**
   * Generate theme-specific styles
   * @param {object} theme - Theme configuration
   * @returns {string} Theme-specific CSS
   */
  generateThemeSpecificStyles(theme) {
    let css = `/* Theme-specific styles */\n`;
    
    // Generate color utility classes
    if (theme.colors) {
      css += `[data-theme="${theme.id}"] .text-primary { color: var(--color-primary); }\n`;
      css += `[data-theme="${theme.id}"] .text-secondary { color: var(--color-secondary); }\n`;
      css += `[data-theme="${theme.id}"] .text-success { color: var(--color-success); }\n`;
      css += `[data-theme="${theme.id}"] .text-danger { color: var(--color-danger); }\n`;
      css += `[data-theme="${theme.id}"] .text-warning { color: var(--color-warning); }\n`;
      css += `[data-theme="${theme.id}"] .text-info { color: var(--color-info); }\n`;
      css += `[data-theme="${theme.id}"] .bg-primary { background-color: var(--color-primary); }\n`;
      css += `[data-theme="${theme.id}"] .bg-secondary { background-color: var(--color-secondary); }\n`;
      css += `[data-theme="${theme.id}"] .bg-success { background-color: var(--color-success); }\n`;
      css += `[data-theme="${theme.id}"] .bg-danger { background-color: var(--color-danger); }\n`;
      css += `[data-theme="${theme.id}"] .bg-warning { background-color: var(--color-warning); }\n`;
      css += `[data-theme="${theme.id}"] .bg-info { background-color: var(--color-info); }\n`;
    }

    // Generate background styles
    if (theme.colors.background) {
      css += `[data-theme="${theme.id}"] body { background-color: var(--color-background); }\n`;
    }

    if (theme.colors.surface) {
      css += `[data-theme="${theme.id}"] .card, [data-theme="${theme.id}"] .surface { background-color: var(--color-surface); }\n`;
    }

    // Generate text styles
    if (theme.colors.text) {
      css += `[data-theme="${theme.id}"] body, [data-theme="${theme.id}"] .text-default { color: var(--color-text); }\n`;
    }

    if (theme.colors.textSecondary) {
      css += `[data-theme="${theme.id}"] .text-muted, [data-theme="${theme.id}"] .text-secondary { color: var(--color-text-secondary); }\n`;
    }

    // Generate border styles
    if (theme.colors.border) {
      css += `[data-theme="${theme.id}"] .border { border-color: var(--color-border); }\n`;
    }

    css += `\n`;
    return css;
  }

  /**
   * Generate transition styles
   * @returns {string} Transition CSS
   */
  generateTransitionStyles() {
    return `/* Theme transitions */\n[data-theme] {\n  transition: background-color ${this.config.transitionDuration}ms ${this.config.transitions.easing},\n              color ${this.config.transitionDuration}ms ${this.config.transitions.easing},\n              border-color ${this.config.transitionDuration}ms ${this.config.transitions.easing},\n              box-shadow ${this.config.transitionDuration}ms ${this.config.transitions.easing};\n}\n\n`;
  }

  /**
   * Apply theme CSS to DOM
   * @param {string} css - CSS to apply
   * @param {string} themeId - Theme ID
   */
  applyThemeCSS(css, themeId) {
    try {
      // Remove existing theme styles
      this.removeThemeStyles();

      // Create style element
      const styleElement = document.createElement('style');
      styleElement.id = `theme-${themeId}`;
      styleElement.textContent = css;
      
      // Add to head
      document.head.appendChild(styleElement);

      // Set theme attribute on body
      document.body.setAttribute('data-theme', themeId);

    } catch (error) {
      logger.error('Error applying theme CSS:', error);
    }
  }

  /**
   * Apply theme JavaScript
   * @param {string} js - JavaScript to apply
   * @param {string} themeId - Theme ID
   */
  applyThemeJS(js, themeId) {
    try {
      // Remove existing theme scripts
      this.removeThemeScripts();

      // Create script element
      const scriptElement = document.createElement('script');
      scriptElement.id = `theme-script-${themeId}`;
      scriptElement.textContent = js;
      
      // Add to head
      document.head.appendChild(scriptElement);

    } catch (error) {
      logger.error('Error applying theme JavaScript:', error);
    }
  }

  /**
   * Remove theme styles
   */
  removeThemeStyles() {
    try {
      const existingStyles = document.querySelectorAll('style[id^="theme-"]');
      existingStyles.forEach(style => style.remove());
    } catch (error) {
      logger.error('Error removing theme styles:', error);
    }
  }

  /**
   * Remove theme scripts
   */
  removeThemeScripts() {
    try {
      const existingScripts = document.querySelectorAll('script[id^="theme-script-"]');
      existingScripts.forEach(script => script.remove());
    } catch (error) {
      logger.error('Error removing theme scripts:', error);
    }
  }

  /**
   * Handle system theme change
   * @param {boolean} prefersDark - Whether system prefers dark theme
   */
  handleSystemThemeChange(prefersDark) {
    try {
      // Find users with auto theme enabled
      for (const [userId, themeId] of this.activeThemes.entries()) {
        const theme = this.themes.get(themeId);
        
        if (theme && theme.autoSwitch) {
          const targetThemeId = prefersDark ? theme.darkTheme : theme.lightTheme;
          const targetTheme = this.themes.get(targetThemeId);
          
          if (targetTheme) {
            this.applyTheme(userId, targetTheme);
            logger.debug(`Auto-switched user ${userId} to ${targetThemeId} based on system preference`);
          }
        }
      }

    } catch (error) {
      logger.error('Error handling system theme change:', error);
    }
  }

  /**
   * Get system theme preference
   * @returns {boolean} Whether system prefers dark theme
   */
  getSystemThemePreference() {
    try {
      if ('matchMedia' in window) {
        return window.matchMedia('(prefers-color-scheme: dark)').matches;
      }
      return false;
    } catch (error) {
      logger.error('Error getting system theme preference:', error);
      return false;
    }
  }

  /**
   * Get user's active theme
   * @param {string} userId - User ID
   * @returns {object|null} Active theme
   */
  getUserTheme(userId) {
    const themeId = this.activeThemes.get(userId);
    return themeId ? this.themes.get(themeId) : null;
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
   * Create custom theme
   * @param {string} themeId - Theme ID
   * @param {object} themeData - Theme data
   * @returns {object} Creation result
   */
  async createCustomTheme(themeId, themeData) {
    try {
      const theme = {
        ...themeData,
        type: 'custom',
        enabled: true,
        created: Date.now,
        updated: Date.now
      };

      this.registerTheme(themeId, theme);
      await this.saveTheme(themeId, theme);

      logger.info(`Created custom theme: ${themeId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error creating custom theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Update theme
   * @param {string} themeId - Theme ID
   * @param {object} updates - Theme updates
   * @returns {object} Update result
   */
  async updateTheme(themeId, updates) {
    try {
      const theme = this.themes.get(themeId);
      
      if (!theme) {
        return { success: false, error: 'Theme not found' };
      }

      const updatedTheme = {
        ...theme,
        ...updates,
        updated: Date.now
      };

      this.themes.set(themeId, updatedTheme);
      await this.saveTheme(themeId, updatedTheme);

      // Clear cache for updated theme
      this.clearThemeCache(themeId);

      // Reapply theme for active users
      for (const [userId, activeThemeId] of this.activeThemes.entries()) {
        if (activeThemeId === themeId) {
          await this.applyTheme(userId, updatedTheme);
        }
      }

      logger.info(`Updated theme: ${themeId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error updating theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Delete theme
   * @param {string} themeId - Theme ID
   * @returns {object} Delete result
   */
  async deleteTheme(themeId) {
    try {
      const theme = this.themes.get(themeId);
      
      if (!theme) {
        return { success: false, error: 'Theme not found' };
      }

      if (theme.type === 'builtin') {
        return { success: false, error: 'Cannot delete builtin theme' };
      }

      // Remove theme
      this.themes.delete(themeId);
      await this.saveTheme(themeId, null);

      // Clear cache
      this.clearThemeCache(themeId);

      // Reset users using this theme to default
      for (const [userId, activeThemeId] of this.activeThemes.entries()) {
        if (activeThemeId === themeId) {
          await this.switchTheme(userId, this.config.defaultTheme);
        }
      }

      logger.info(`Deleted theme: ${themeId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error deleting theme:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Generate cache key
   * @param {object} theme - Theme configuration
   * @returns {string} Cache key
   */
  generateCacheKey(theme) {
    const themeData = JSON.stringify({
      colors: theme.colors,
      fonts: theme.fonts,
      spacing: theme.spacing,
      borderRadius: theme.borderRadius,
      shadows: theme.shadows,
      customCSS: theme.customCSS
    });
    
    return `theme_${theme.id}_${this.hashString(themeData)}`;
  }

  /**
   * Hash string
   * @param {string} str - String to hash
   * @returns {string} Hash
   */
  hashString(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
      const char = str.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash = hash & hash; // Convert to 32-bit integer
    }
    return hash.toString(36);
  }

  /**
   * Clear theme cache
   * @param {string} themeId - Theme ID
   */
  clearThemeCache(themeId) {
    const keysToDelete = [];
    
    for (const [key, cached] of this.themeCache.entries()) {
      if (key.startsWith(`theme_${themeId}_`)) {
        keysToDelete.push(key);
      }
    }
    
    keysToDelete.forEach(key => this.themeCache.delete(key));
  }

  /**
   * Save theme to database
   */
  async saveTheme(themeId, theme) {
    try {
      const jsonStore = getService('jsonStore');
      const themes = await jsonStore.read('theme_manager_themes', {});
      
      if (theme) {
        themes[themeId] = theme;
      } else {
        delete themes[themeId];
      }
      
      await jsonStore.write('theme_manager_themes', themes);
    } catch (error) {
      logger.error('Error saving theme:', error);
    }
  }

  /**
   * Save active theme to database
   */
  async saveActiveTheme(userId, themeId) {
    try {
      const jsonStore = getService('jsonStore');
      const activeThemes = await jsonStore.read('active_themes', {});
      
      activeThemes[userId] = themeId;
      
      await jsonStore.write('active_themes', activeThemes);
    } catch (error) {
      logger.error('Error saving active theme:', error);
    }
  }

  /**
   * Get theme manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalThemes: this.themes.size,
      enabledThemes: Array.from(this.themes.values()).filter(t => t.enabled).length,
      builtinThemes: Array.from(this.themes.values()).filter(t => t.type === 'builtin').length,
      customThemes: Array.from(this.themes.values()).filter(t => t.type === 'custom').length,
      activeThemes: this.activeThemes.size,
      cachedThemes: this.themeCache.size,
      config: this.config
    };
  }
}

module.exports = { ThemeManager };
