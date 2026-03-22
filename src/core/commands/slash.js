/**
 * =============================================================================
 *  Slash Command System
 *  Handles slash command registration, building, and execution
 * =============================================================================
 */

"use strict";

const { 
  REST, 
  Routes, 
  SlashCommandBuilder, 
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  PermissionsBitField
} = require('discord.js');
const { getService } = require('../services');
const { logger } = require('../../shared/logger');
const { ERROR_MESSAGES } = require('../../shared/constants');

class SlashCommandSystem {
  constructor() {
    this.commands = new Map();
    this.contextMenus = new Map();
    this.middlewares = [];
    this.cooldowns = new Map();
    this.developmentMode = process.env.NODE_ENV === 'development';
  }

  /**
   * Register a slash command
   * @param {object} command - Command object
   */
  register(command) {
    if (!command.data || !command.execute) {
      throw new Error('Command must have data and execute properties');
    }

    this.commands.set(command.data.name, command);
    logger.debug(`Registered slash command: ${command.data.name}`);
  }

  /**
   * Register a context menu command
   * @param {object} command - Context menu command object
   */
  registerContextMenu(command) {
    if (!command.data || !command.execute) {
      throw new Error('Context menu command must have data and execute properties');
    }

    this.contextMenus.set(command.data.name, command);
    logger.debug(`Registered context menu command: ${command.data.name}`);
  }

  /**
   * Register a middleware
   * @param {Function} middleware - Middleware function
   */
  use(middleware) {
    this.middlewares.push(middleware);
    logger.debug('Registered slash command middleware');
  }

  /**
   * Build all commands for registration
   * @returns {Array} Array of command builders
   */
  buildCommands() {
    const commands = [];

    // Build slash commands
    for (const command of this.commands.values()) {
      commands.push(command.data.toJSON());
    }

    // Build context menu commands
    for (const contextMenu of this.contextMenus.values()) {
      commands.push(contextMenu.data.toJSON());
    }

    return commands;
  }

  /**
   * Register commands with Discord API
   * @param {Client} client - Discord client
   * @param {string} guildId - Guild ID (optional, for guild-specific commands)
   */
  async registerCommands(client, guildId = null) {
    try {
      const rest = new REST({ version: '10' }).setToken(process.env.BOT_TOKEN);
      const commands = this.buildCommands();

      let route;
      let logMessage;

      if (guildId) {
        // Guild-specific commands (faster updates for development)
        route = Routes.applicationGuildCommands(client.user.id, guildId);
        logMessage = `Registered ${commands.length} guild commands for guild ${guildId}`;
      } else {
        // Global commands
        route = Routes.applicationCommands(client.user.id);
        logMessage = `Registered ${commands.length} global commands`;
      }

      await rest.put(route, { body: commands });
      logger.info(logMessage);

    } catch (error) {
      logger.error('Error registering slash commands:', error);
      throw error;
    }
  }

  /**
   * Handle slash command interaction
   * @param {ChatInputCommandInteraction} interaction - Command interaction
   */
  async handleSlashCommand(interaction) {
    try {
      const command = this.commands.get(interaction.commandName);
      if (!command) {
        await interaction.reply({
          content: ERROR_MESSAGES.NOT_FOUND,
          ephemeral: true
        });
        return;
      }

      // Check permissions
      if (!await this.checkPermissions(interaction, command)) {
        await interaction.reply({
          content: ERROR_MESSAGES.PERMISSION_DENIED,
          ephemeral: true
        });
        return;
      }

      // Check cooldown
      if (!await this.checkCooldown(interaction, command)) {
        return;
      }

      // Execute middlewares
      for (const middleware of this.middlewares) {
        const result = await middleware(interaction, command);
        if (result === false) return; // Middleware blocked execution
      }

      // Execute command
      await command.execute(interaction);

      logger.debug(`Slash command executed: ${command.data.name} by ${interaction.user.tag}`);

    } catch (error) {
      logger.error('Error handling slash command:', error);
      await this.handleCommandError(interaction, error);
    }
  }

  /**
   * Handle context menu interaction
   * @param {ContextMenuCommandInteraction} interaction - Context menu interaction
   */
  async handleContextMenu(interaction) {
    try {
      const command = this.contextMenus.get(interaction.commandName);
      if (!command) {
        await interaction.reply({
          content: ERROR_MESSAGES.NOT_FOUND,
          ephemeral: true
        });
        return;
      }

      // Check permissions
      if (!await this.checkPermissions(interaction, command)) {
        await interaction.reply({
          content: ERROR_MESSAGES.PERMISSION_DENIED,
          ephemeral: true
        });
        return;
      }

      // Execute command
      await command.execute(interaction);

      logger.debug(`Context menu executed: ${command.data.name} by ${interaction.user.tag}`);

    } catch (error) {
      logger.error('Error handling context menu:', error);
      await this.handleCommandError(interaction, error);
    }
  }

  /**
   * Check user permissions for command
   * @param {CommandInteraction} interaction - Command interaction
   * @param {object} command - Command object
   * @returns {boolean} True if has permission
   */
  async checkPermissions(interaction, command) {
    if (!command.permissions || command.permissions.length === 0) {
      return true;
    }

    const permissionService = getService('permissionService');
    
    // Check if user is moderator (for admin commands)
    if (command.permissions.includes('MODERATOR')) {
      return await permissionService.isModerator(interaction.member, interaction.guild);
    }

    // Check specific Discord permissions
    for (const permission of command.permissions) {
      if (!interaction.member.permissions.has(permission)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Check command cooldown
   * @param {CommandInteraction} interaction - Command interaction
   * @param {object} command - Command object
   * @returns {boolean} True if not on cooldown
   */
  async checkCooldown(interaction, command) {
    if (!command.cooldown || command.cooldown <= 0) return true;

    const cooldownKey = `${interaction.user.id}_${command.data.name}`;
    const now = Date.now();
    const cooldownEnd = this.cooldowns.get(cooldownKey);

    if (cooldownEnd && now < cooldownEnd) {
      const timeLeft = Math.ceil((cooldownEnd - now) / 1000);
      await interaction.reply({
        content: `Please wait ${timeLeft} more second(s) before using this command again.`,
        ephemeral: true
      });
      return false;
    }

    // Set cooldown
    this.cooldowns.set(cooldownKey, now + command.cooldown);

    // Auto-cleanup cooldown after it expires
    setTimeout(() => {
      this.cooldowns.delete(cooldownKey);
    }, command.cooldown);

    return true;
  }

  /**
   * Handle command error
   * @param {CommandInteraction} interaction - Command interaction
   * @param {Error} error - Error object
   */
  async handleCommandError(interaction, error) {
    const errorMessage = ERROR_MESSAGES.UNKNOWN_ERROR;

    if (interaction.replied) {
      await interaction.followUp({
        content: `❌ ${errorMessage}`,
        ephemeral: true
      });
    } else {
      await interaction.reply({
        content: `❌ ${errorMessage}`,
        ephemeral: true
      });
    }
  }

  /**
   * Create a simple slash command builder
   * @param {string} name - Command name
   * @param {string} description - Command description
   * @returns {SlashCommandBuilder} Command builder
   */
  createSlashCommand(name, description) {
    return new SlashCommandBuilder()
      .setName(name)
      .setDescription(description);
  }

  /**
   * Create a user context menu command
   * @param {string} name - Command name
   * @returns {ContextMenuCommandBuilder} Context menu builder
   */
  createUserContextMenu(name) {
    return new ContextMenuCommandBuilder()
      .setName(name)
      .setType(ApplicationCommandType.User);
  }

  /**
   * Create a message context menu command
   * @param {string} name - Command name
   * @returns {ContextMenuCommandBuilder} Context menu builder
   */
  createMessageContextMenu(name) {
    return new ContextMenuCommandBuilder()
      .setName(name)
      .setType(ApplicationCommandType.Message);
  }

  /**
   * Get all commands
   * @returns {Array} Array of commands
   */
  getAllCommands() {
    return Array.from(this.commands.values());
  }

  /**
   * Get all context menus
   * @returns {Array} Array of context menus
   */
  getAllContextMenus() {
    return Array.from(this.contextMenus.values());
  }

  /**
   * Get command by name
   * @param {string} name - Command name
   * @returns {object|null} Command object
   */
  getCommand(name) {
    return this.commands.get(name) || null;
  }

  /**
   * Get context menu by name
   * @param {string} name - Context menu name
   * @returns {object|null} Context menu object
   */
  getContextMenu(name) {
    return this.contextMenus.get(name) || null;
  }

  /**
   * Clear all commands
   */
  clear() {
    this.commands.clear();
    this.contextMenus.clear();
    this.cooldowns.clear();
    logger.info('Cleared all slash commands');
  }

  /**
   * Get system statistics
   * @returns {object} Statistics
   */
  getStats() {
    return {
      slashCommands: this.commands.size,
      contextMenus: this.contextMenus.size,
      middlewares: this.middlewares.length,
      activeCooldowns: this.cooldowns.size,
      developmentMode: this.developmentMode
    };
  }
}

// Singleton instance
const slashCommandSystem = new SlashCommandSystem();

module.exports = { SlashCommandSystem, slashCommandSystem };
