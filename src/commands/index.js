/**
 * =============================================================================
 *  Command System
 *  Main command system coordinator and service registration
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { CommandService } = require('./service');
const { SlashCommandService } = require('./slash');
const { PrefixCommandService } = require('./prefix');
const { CommandMiddlewareService } = require('./middleware');
const { CommandPermissionService } = require('./permissions');
const { PremiumCommands } = require('./premium');
const { LevelCommands } = require('./levels');
const { logger } = require('../shared/logger');

/**
 * Initialize command system
 */
async function initializeCommandSystem() {
  try {
    // Register command services
    container.singleton('commandService', () => new CommandService());
    container.singleton('slashCommandService', () => new SlashCommandService());
    container.singleton('prefixCommandService', () => new PrefixCommandService());
    container.singleton('commandMiddlewareService', () => new CommandMiddlewareService());
    container.singleton('commandPermissionService', () => new CommandPermissionService());
    container.singleton('premiumCommands', () => new PremiumCommands());
    container.singleton('levelCommands', () => new LevelCommands());

    logger.info('Command system initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize command system:', error);
    throw error;
  }
}

/**
 * Get command service
 * @returns {CommandService} Command service
 */
function getCommandService() {
  return container.resolve('commandService');
}

/**
 * Get slash command service
 * @returns {SlashCommandService} Slash command service
 */
function getSlashCommandService() {
  return container.resolve('slashCommandService');
}

/**
 * Get prefix command service
 * @returns {PrefixCommandService} Prefix command service
 */
function getPrefixCommandService() {
  return container.resolve('prefixCommandService');
}

/**
 * Get command middleware service
 * @returns {CommandMiddlewareService} Middleware service
 */
function getCommandMiddlewareService() {
  return container.resolve('commandMiddlewareService');
}

/**
 * Get command permission service
 * @returns {CommandPermissionService} Permission service
 */
function getCommandPermissionService() {
  return container.resolve('commandPermissionService');
}

/**
 * Get premium commands
 * @returns {PremiumCommands} Premium commands
 */
function getPremiumCommands() {
  return container.resolve('premiumCommands');
}

/**
 * Get level commands
 * @returns {LevelCommands} Level commands
 */
function getLevelCommands() {
  return container.resolve('levelCommands');
}

module.exports = {
  initializeCommandSystem,
  getCommandService,
  getSlashCommandService,
  getPrefixCommandService,
  getCommandMiddlewareService,
  getCommandPermissionService,
  getPremiumCommands,
  getLevelCommands
};
