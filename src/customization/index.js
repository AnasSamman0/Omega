/**
 * =============================================================================
 *  Customization System
 *  Themes, branding, and user customization options
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { CustomizationService } = require('./service');
const { ThemeManager } = require('./themes');
const { BrandingManager } = require('./branding');
const { PreferenceManager } = require('./preferences');
const { ConfigurationManager } = require('./config');
const { CustomizationAPI } = require('./api');
const { logger } = require('../shared/logger');

/**
 * Initialize customization system
 */
async function initializeCustomization() {
  try {
    // Register customization services
    container.singleton('customizationService', () => new CustomizationService());
    container.singleton('themeManager', () => new ThemeManager());
    container.singleton('brandingManager', () => new BrandingManager());
    container.singleton('preferenceManager', () => new PreferenceManager());
    container.singleton('configurationManager', () => new ConfigurationManager());
    container.singleton('customizationAPI', () => new CustomizationAPI());

    logger.info('Customization system initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize customization system:', error);
    throw error;
  }
}

/**
 * Get customization service
 * @returns {CustomizationService} Customization service
 */
function getCustomizationService() {
  return container.resolve('customizationService');
}

/**
 * Get theme manager
 * @returns {ThemeManager} Theme manager
 */
function getThemeManager() {
  return container.resolve('themeManager');
}

/**
 * Get branding manager
 * @returns {BrandingManager} Branding manager
 */
function getBrandingManager() {
  return container.resolve('brandingManager');
}

/**
 * Get preference manager
 * @returns {PreferenceManager} Preference manager
 */
function getPreferenceManager() {
  return container.resolve('preferenceManager');
}

/**
 * Get configuration manager
 * @returns {ConfigurationManager} Configuration manager
 */
function getConfigurationManager() {
  return container.resolve('configurationManager');
}

/**
 * Get customization API
 * @returns {CustomizationAPI} Customization API
 */
function getCustomizationAPI() {
  return container.resolve('customizationAPI');
}

module.exports = {
  initializeCustomization,
  getCustomizationService,
  getThemeManager,
  getBrandingManager,
  getPreferenceManager,
  getConfigurationManager,
  getCustomizationAPI
};
