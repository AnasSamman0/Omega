/**
 * =============================================================================
 *  Advanced Server Management System Index
 *  Dynamic roles, permissions, auto-setup, and server automation
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { ServerManager } = require('./server');
const { RoleManager } = require('./roles');
const { PermissionManager } = require('./permissions');
const { AutomationManager } = require('./automation');
const { ConfigManager } = require('./config');
const { SetupManager } = require('./setup');
const { logger } = require('../shared/logger');

/**
 * Initialize advanced server management system
 */
async function initializeManagement() {
  try {
    // Register management services
    container.singleton('serverManager', () => new ServerManager());
    container.singleton('roleManager', () => new RoleManager());
    container.singleton('permissionManager', () => new PermissionManager());
    container.singleton('automationManager', () => new AutomationManager());
    container.singleton('configManager', () => new ConfigManager());
    container.singleton('setupManager', () => new SetupManager());

    logger.info('Advanced server management system initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize advanced server management system:', error);
    throw error;
  }
}

/**
 * Get server manager service
 * @returns {ServerManager} Server manager service
 */
function getServerManager() {
  return container.resolve('serverManager');
}

/**
 * Get role manager service
 * @returns {RoleManager} Role manager service
 */
function getRoleManager() {
  return container.resolve('roleManager');
}

/**
 * Get permission manager service
 * @returns {PermissionManager} Permission manager service
 */
function getPermissionManager() {
  return container.resolve('permissionManager');
}

/**
 * Get automation manager service
 * @returns {AutomationManager} Automation manager service
 */
function getAutomationManager() {
  return container.resolve('automationManager');
}

/**
 * Get config manager service
 * @returns {ConfigManager} Config manager service
 */
function getConfigManager() {
  return container.resolve('configManager');
}

/**
 * Get setup manager service
 * @returns {SetupManager} Setup manager service
 */
function getSetupManager() {
  return container.resolve('setupManager');
}

module.exports = {
  initializeManagement,
  getServerManager,
  getRoleManager,
  getPermissionManager,
  getAutomationManager,
  getConfigManager,
  getSetupManager
};
