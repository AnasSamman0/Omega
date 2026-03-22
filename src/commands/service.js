/**
 * =============================================================================
 *  Command Service
 *  Main command system coordinator and management
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed } = require('../shared/utils');

class CommandService {
  constructor() {
    this.commands = new Map(); // commandName -> command data
    this.commandAliases = new Map(); // alias -> commandName
    this.commandCooldowns = new Map(); // userId -> Set of command cooldowns
    this.commandStats = new Map(); // commandName -> usage statistics
    this.config = {
      enabled: true,
      defaultCooldown: 3000, // 3 seconds
      maxCooldowns: 100,
      trackStats: true,
      caseSensitive: false,
      allowDMs: true,
      deleteCommands: false
    };
  }

  /**
   * Initialize command service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load commands
      await this.loadCommands();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Command service initialized');
    } catch (error) {
      logger.error('Failed to initialize command service:', error);
      throw error;
    }
  }

  /**
   * Load command configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('command_config', {
        enabled: true,
        defaultCooldown: 3000,
        maxCooldowns: 100,
        trackStats: true,
        caseSensitive: false,
        allowDMs: true,
        deleteCommands: false,
        disabledCommands: [],
        restrictedCommands: {},
        globalPermissions: {
          adminOnly: false,
          modOnly: false,
          premiumOnly: false
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Command configuration loaded');
    } catch (error) {
      logger.error('Error loading command configuration:', error);
    }
  }

  /**
   * Load commands
   */
  async loadCommands() {
    try {
      // Load premium commands
      const premiumCommands = getService('premiumCommands');
      await premiumCommands.registerCommands(this);

      // Load level commands
      const levelCommands = getService('levelCommands');
      await levelCommands.registerCommands(this);

      logger.debug(`Loaded ${this.commands.size} commands`);
    } catch (error) {
      logger.error('Error loading commands:', error);
    }
  }

  /**
   * Register command
   * @param {object} command - Command configuration
   */
  registerCommand(command) {
    try {
      // Validate command
      if (!command.name || !command.execute) {
        throw new Error('Invalid command: missing name or execute function');
      }

      // Set default values
      const commandData = {
        name: command.name,
        description: command.description || 'No description provided',
        category: command.category || 'general',
        usage: command.usage || command.name,
        examples: command.examples || [],
        aliases: command.aliases || [],
        permissions: command.permissions || [],
        cooldown: command.cooldown || this.config.defaultCooldown,
        premium: command.premium || false,
        guildOnly: command.guildOnly || false,
        ownerOnly: command.ownerOnly || false,
        adminOnly: command.adminOnly || false,
        modOnly: command.modOnly || false,
        enabled: command.enabled !== false,
        execute: command.execute,
        slash: command.slash || null,
        middleware: command.middleware || []
      };

      // Register command
      this.commands.set(commandData.name.toLowerCase(), commandData);

      // Register aliases
      for (const alias of commandData.aliases) {
        this.commandAliases.set(alias.toLowerCase(), commandData.name.toLowerCase());
      }

      logger.debug(`Registered command: ${commandData.name}`);

    } catch (error) {
      logger.error('Error registering command:', error);
    }
  }

  /**
   * Unregister command
   * @param {string} commandName - Command name
   */
  unregisterCommand(commandName) {
    try {
      const command = this.commands.get(commandName.toLowerCase());
      if (!command) return;

      // Remove aliases
      for (const alias of command.aliases) {
        this.commandAliases.delete(alias.toLowerCase());
      }

      // Remove command
      this.commands.delete(commandName.toLowerCase());

      logger.debug(`Unregistered command: ${commandName}`);

    } catch (error) {
      logger.error('Error unregistering command:', error);
    }
  }

  /**
   * Get command
   * @param {string} commandName - Command name or alias
   * @returns {object|null} Command data
   */
  getCommand(commandName) {
    const name = this.config.caseSensitive ? commandName : commandName.toLowerCase();
    
    // Check direct command name
    let command = this.commands.get(name);
    
    // Check aliases
    if (!command) {
      const aliasCommand = this.commandAliases.get(name);
      if (aliasCommand) {
        command = this.commands.get(aliasCommand);
      }
    }

    return command || null;
  }

  /**
   * Execute command
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeCommand(context) {
    try {
      const { commandName, message, interaction, args } = context;
      
      // Get command
      const command = this.getCommand(commandName);
      if (!command) {
        return { success: false, reason: 'command_not_found' };
      }

      // Check if command is enabled
      if (!command.enabled || this.config.disabledCommands.includes(command.name)) {
        return { success: false, reason: 'command_disabled' };
      }

      // Check permissions
      const permissionResult = await this.checkPermissions(command, context);
      if (!permissionResult.allowed) {
        return { success: false, reason: 'permission_denied', message: permissionResult.message };
      }

      // Check cooldown
      const cooldownResult = this.checkCooldown(command, context);
      if (!cooldownResult.allowed) {
        return { success: false, reason: 'cooldown', message: cooldownResult.message };
      }

      // Apply middleware
      const middlewareResult = await this.applyMiddleware(command, context);
      if (!middlewareResult.continue) {
        return middlewareResult.result || { success: false, reason: 'middleware_blocked' };
      }

      // Execute command
      const result = await command.execute(context);

      // Update statistics
      if (this.config.trackStats) {
        this.updateCommandStats(command.name);
      }

      // Set cooldown
      if (command.cooldown > 0) {
        this.setCooldown(command, context);
      }

      return { success: true, result };

    } catch (error) {
      logger.error('Error executing command:', error);
      return { success: false, reason: 'execution_error', error: error.message };
    }
  }

  /**
   * Check command permissions
   * @param {object} command - Command data
   * @param {object} context - Command context
   * @returns {object} Permission check result
   */
  async checkPermissions(command, context) {
    try {
      const permissionService = getService('commandPermissionService');
      return await permissionService.checkPermissions(command, context);

    } catch (error) {
      logger.error('Error checking permissions:', error);
      return { allowed: false, message: 'Permission check failed' };
    }
  }

  /**
   * Check command cooldown
   * @param {object} command - Command data
   * @param {object} context - Command context
   * @returns {object} Cooldown check result
   */
  checkCooldown(command, context) {
    try {
      if (command.cooldown <= 0) {
        return { allowed: true };
      }

      const userId = context.user?.id || context.author?.id;
      if (!userId) {
        return { allowed: true };
      }

      const cooldownKey = `${userId}_${command.name}`;
      const cooldown = this.commandCooldowns.get(cooldownKey);

      if (cooldown && Date.now() < cooldown) {
        const remainingTime = Math.ceil((cooldown - Date.now()) / 1000);
        return {
          allowed: false,
          message: `Please wait ${remainingTime} more second(s) before using this command again.`
        };
      }

      return { allowed: true };

    } catch (error) {
      logger.error('Error checking cooldown:', error);
      return { allowed: true };
    }
  }

  /**
   * Set command cooldown
   * @param {object} command - Command data
   * @param {object} context - Command context
   */
  setCooldown(command, context) {
    try {
      const userId = context.user?.id || context.author?.id;
      if (!userId) return;

      const cooldownKey = `${userId}_${command.name}`;
      const cooldownEnd = Date.now() + command.cooldown;

      this.commandCooldowns.set(cooldownKey, cooldownEnd);

      // Clean up old cooldowns if too many
      if (this.commandCooldowns.size > this.config.maxCooldowns) {
        this.cleanupCooldowns();
      }

    } catch (error) {
      logger.error('Error setting cooldown:', error);
    }
  }

  /**
   * Apply command middleware
   * @param {object} command - Command data
   * @param {object} context - Command context
   * @returns {object} Middleware result
   */
  async applyMiddleware(command, context) {
    try {
      const middlewareService = getService('commandMiddlewareService');
      return await middlewareService.applyMiddleware(command, context);

    } catch (error) {
      logger.error('Error applying middleware:', error);
      return { continue: true };
    }
  }

  /**
   * Update command statistics
   * @param {string} commandName - Command name
   */
  updateCommandStats(commandName) {
    try {
      if (!this.commandStats.has(commandName)) {
        this.commandStats.set(commandName, {
          uses: 0,
          lastUsed: null
        });
      }

      const stats = this.commandStats.get(commandName);
      stats.uses++;
      stats.lastUsed = Date.now();

    } catch (error) {
      logger.error('Error updating command stats:', error);
    }
  }

  /**
   * Get all commands
   * @param {object} filters - Command filters
   * @returns {Array} Array of commands
   */
  getAllCommands(filters = {}) {
    let commands = Array.from(this.commands.values());

    // Apply filters
    if (filters.category) {
      commands = commands.filter(cmd => cmd.category === filters.category);
    }

    if (filters.premium !== undefined) {
      commands = commands.filter(cmd => cmd.premium === filters.premium);
    }

    if (filters.enabled !== undefined) {
      commands = commands.filter(cmd => cmd.enabled === filters.enabled);
    }

    // Sort by name
    commands.sort((a, b) => a.name.localeCompare(b.name));

    return commands;
  }

  /**
   * Get commands by category
   * @param {string} category - Command category
   * @returns {Array} Array of commands
   */
  getCommandsByCategory(category) {
    return this.getAllCommands({ category });
  }

  /**
   * Get premium commands
   * @returns {Array} Array of premium commands
   */
  getPremiumCommands() {
    return this.getAllCommands({ premium: true });
  }

  /**
   * Get command statistics
   * @returns {object} Command statistics
   */
  getCommandStatistics() {
    const totalUses = Array.from(this.commandStats.values())
      .reduce((sum, stats) => sum + stats.uses, 0);

    const mostUsed = Array.from(this.commandStats.entries())
      .sort((a, b) => b[1].uses - a[1].uses)
      .slice(0, 10)
      .map(([name, stats]) => ({ name, uses: stats.uses }));

    return {
      totalCommands: this.commands.size,
      totalAliases: this.commandAliases.size,
      totalUses,
      activeCooldowns: this.commandCooldowns.size,
      mostUsed
    };
  }

  /**
   * Create command help embed
   * @param {object} command - Command data
   * @returns {EmbedBuilder} Discord embed
   */
  createCommandHelpEmbed(command) {
    const fields = [
      {
        name: '📝 Description',
        value: command.description,
        inline: false
      },
      {
        name: '🔧 Usage',
        value: `\`${command.usage}\``,
        inline: true
      },
      {
        name: '📂 Category',
        value: command.category.charAt(0).toUpperCase() + command.category.slice(1),
        inline: true
      }
    ];

    if (command.aliases.length > 0) {
      fields.push({
        name: '🔀 Aliases',
        value: command.aliases.map(alias => `\`${alias}\``).join(', '),
        inline: true
      });
    }

    if (command.cooldown > 0) {
      fields.push({
        name: '⏱️ Cooldown',
        value: `${command.cooldown / 1000} seconds`,
        inline: true
      });
    }

    if (command.premium) {
      fields.push({
        name: '💎 Premium',
        value: 'Required',
        inline: true
      });
    }

    if (command.examples.length > 0) {
      fields.push({
        name: '💡 Examples',
        value: command.examples.map(example => `\`${example}\``).join('\n'),
        inline: false
      });
    }

    if (command.permissions.length > 0) {
      fields.push({
        name: '🔒 Required Permissions',
        value: command.permissions.join(', '),
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title: `📖 Command Help: ${command.name}`,
      fields,
      timestamp: true
    });
  }

  /**
   * Create command list embed
   * @param {Array} commands - Array of commands
   * @param {string} title - Embed title
   * @returns {EmbedBuilder} Discord embed
   */
  createCommandListEmbed(commands, title = 'Available Commands') {
    const commandsByCategory = {};
    
    for (const command of commands) {
      if (!commandsByCategory[command.category]) {
        commandsByCategory[command.category] = [];
      }
      commandsByCategory[command.category].push(command);
    }

    const fields = [];
    for (const [category, categoryCommands] of Object.entries(commandsByCategory)) {
      const commandList = categoryCommands
        .map(cmd => `\`${cmd.name}\``)
        .join(', ');
      
      fields.push({
        name: category.charAt(0).toUpperCase() + category.slice(1),
        value: commandList || 'No commands available',
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title,
      fields,
      timestamp: true
    });
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    // Clean up expired cooldowns every minute
    setInterval(() => {
      this.cleanupCooldowns();
    }, 60000);
  }

  /**
   * Clean up expired cooldowns
   */
  cleanupCooldowns() {
    try {
      const now = Date.now();
      const expiredKeys = [];

      for (const [key, cooldown] of this.commandCooldowns.entries()) {
        if (now >= cooldown) {
          expiredKeys.push(key);
        }
      }

      for (const key of expiredKeys) {
        this.commandCooldowns.delete(key);
      }

      if (expiredKeys.length > 0) {
        logger.debug(`Cleaned up ${expiredKeys.length} expired cooldowns`);
      }

    } catch (error) {
      logger.error('Error cleaning up cooldowns:', error);
    }
  }

  /**
   * Save command statistics to database
   */
  async saveCommandStats() {
    try {
      const jsonStore = getService('jsonStore');
      const statsData = {};
      
      for (const [commandName, stats] of this.commandStats.entries()) {
        statsData[commandName] = stats;
      }
      
      await jsonStore.write('command_stats', statsData);
    } catch (error) {
      logger.error('Error saving command stats:', error);
    }
  }

  /**
   * Load command statistics from database
   */
  async loadCommandStats() {
    try {
      const jsonStore = getService('jsonStore');
      const statsData = await jsonStore.read('command_stats', {});
      
      for (const [commandName, stats] of Object.entries(statsData)) {
        this.commandStats.set(commandName, stats);
      }
      
      logger.debug(`Loaded stats for ${this.commandStats.size} commands`);
    } catch (error) {
      logger.error('Error loading command stats:', error);
    }
  }

  /**
   * Get command service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalCommands: this.commands.size,
      totalAliases: this.commandAliases.size,
      activeCooldowns: this.commandCooldowns.size,
      commandStats: this.commandStats.size,
      config: this.config
    };
  }
}

module.exports = { CommandService };
