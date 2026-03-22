/**
 * =============================================================================
 *  Prefix Command Router
 *  Handles traditional prefix-based commands with modern routing
 * =============================================================================
 */

"use strict";

const { getService } = require('../services');
const { logger } = require('../../shared/logger');
const { ERROR_MESSAGES } = require('../../shared/constants');

class PrefixCommandRouter {
  constructor() {
    this.commands = new Map();
    this.aliases = new Map();
    this.middlewares = [];
    this.defaultPrefix = '-';
    this.caseSensitive = false;
  }

  /**
   * Register a command
   * @param {string} name - Command name
   * @param {object} options - Command options
   */
  register(name, options = {}) {
    const command = {
      name: name.toLowerCase(),
      description: options.description || 'No description provided',
      usage: options.usage || name,
      category: options.category || 'General',
      permissions: options.permissions || [],
      aliases: options.aliases || [],
      cooldown: options.cooldown || 0,
      execute: options.execute,
      ...options
    };

    this.commands.set(command.name, command);

    // Register aliases
    for (const alias of command.aliases) {
      this.aliases.set(alias.toLowerCase(), command.name);
    }

    logger.debug(`Registered prefix command: ${command.name}`);
  }

  /**
   * Register a middleware
   * @param {Function} middleware - Middleware function
   */
  use(middleware) {
    this.middlewares.push(middleware);
    logger.debug('Registered prefix command middleware');
  }

  /**
   * Handle prefix command
   * @param {Message} message - Discord message
   */
  async handle(message) {
    try {
      const prefix = this.getPrefix(message);
      const content = message.content.trim();

      if (!content.startsWith(prefix)) return;

      const args = content.slice(prefix.length).trim().split(/ +/);
      const commandName = args.shift().toLowerCase();

      const command = this.getCommand(commandName);
      if (!command) return;

      // Check permissions
      if (!await this.checkPermissions(message, command)) {
        await this.sendError(message, ERROR_MESSAGES.PERMISSION_DENIED);
        return;
      }

      // Check cooldown
      if (!await this.checkCooldown(message, command)) {
        return;
      }

      // Execute middlewares
      for (const middleware of this.middlewares) {
        const result = await middleware(message, command, args);
        if (result === false) return; // Middleware blocked execution
      }

      // Execute command
      await command.execute(message, args);

      logger.debug(`Prefix command executed: ${command.name} by ${message.author.tag}`);

    } catch (error) {
      logger.error('Error handling prefix command:', error);
      await this.sendError(message, ERROR_MESSAGES.UNKNOWN_ERROR);
    }
  }

  /**
   * Get command by name or alias
   * @param {string} name - Command name or alias
   * @returns {object|null} Command object
   */
  getCommand(name) {
    const normalizedName = this.caseSensitive ? name : name.toLowerCase();
    
    // Check direct command name
    let command = this.commands.get(normalizedName);
    
    // Check aliases
    if (!command) {
      const aliasName = this.aliases.get(normalizedName);
      if (aliasName) {
        command = this.commands.get(aliasName);
      }
    }
    
    return command || null;
  }

  /**
   * Get prefix for message
   * @param {Message} message - Discord message
   * @returns {string} Command prefix
   */
  async getPrefix(message) {
    try {
      // Get guild-specific prefix from database
      const jsonStore = getService('jsonStore');
      const guildConfig = await jsonStore.read(`guild_${message.guild.id}_config`, {});
      
      return guildConfig.prefix || this.defaultPrefix;
    } catch (error) {
      logger.error('Error getting guild prefix:', error);
      return this.defaultPrefix;
    }
  }

  /**
   * Check user permissions for command
   * @param {Message} message - Discord message
   * @param {object} command - Command object
   * @returns {boolean} True if has permission
   */
  async checkPermissions(message, command) {
    if (!command.permissions || command.permissions.length === 0) {
      return true;
    }

    const permissionService = getService('permissionService');
    
    // Check if user is moderator (for admin commands)
    if (command.permissions.includes('MODERATOR')) {
      return await permissionService.isModerator(message.member, message.guild);
    }

    // Check specific Discord permissions
    for (const permission of command.permissions) {
      if (!message.member.permissions.has(permission)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Check command cooldown
   * @param {Message} message - Discord message
   * @param {object} command - Command object
   * @returns {boolean} True if not on cooldown
   */
  async checkCooldown(message, command) {
    if (command.cooldown <= 0) return true;

    const rateLimitService = getService('rateLimitService');
    const cooldownKey = `prefix_${command.name}`;
    
    const result = rateLimitService.checkLimit(
      message.author.id,
      cooldownKey,
      {
        windowMs: command.cooldown,
        maxRequests: 1
      }
    );

    if (!result.allowed) {
      const timeLeft = Math.ceil(result.retryAfter);
      await this.sendError(message, `Please wait ${timeLeft} more second(s) before using this command again.`);
      return false;
    }

    return true;
  }

  /**
   * Send error message
   * @param {Message} message - Discord message
   * @param {string} error - Error message
   */
  async sendError(message, error) {
    try {
      await message.reply({
        content: `❌ ${error}`,
        allowedMentions: { repliedUser: false }
      });
    } catch (replyError) {
      try {
        await message.channel.send(`❌ ${error}`);
      } catch (sendError) {
        logger.error('Failed to send error message:', sendError);
      }
    }
  }

  /**
   * Send help message
   * @param {Message} message - Discord message
   * @param {string} commandName - Specific command name (optional)
   */
  async sendHelp(message, commandName = null) {
    try {
      if (commandName) {
        // Send help for specific command
        const command = this.getCommand(commandName);
        if (!command) {
          await this.sendError(message, `Command \`${commandName}\` not found.`);
          return;
        }

        const helpEmbed = {
          title: `Command: ${command.name}`,
          description: command.description,
          fields: [
            {
              name: 'Usage',
              value: `\`${command.usage}\``,
              inline: false
            },
            {
              name: 'Category',
              value: command.category,
              inline: true
            },
            {
              name: 'Aliases',
              value: command.aliases.length > 0 ? command.aliases.join(', ') : 'None',
              inline: true
            },
            {
              name: 'Cooldown',
              value: command.cooldown > 0 ? `${command.cooldown / 1000}s` : 'None',
              inline: true
            }
          ],
          color: 0x5865F2
        };

        await message.reply({ embeds: [helpEmbed] });

      } else {
        // Send help for all commands
        const categories = {};
        
        for (const command of this.commands.values()) {
          if (!categories[command.category]) {
            categories[command.category] = [];
          }
          categories[command.category].push(`\`${command.name}\` - ${command.description}`);
        }

        const helpEmbed = {
          title: 'Command List',
          description: `Prefix: \`${await this.getPrefix(message)}\`\n\nUse \`${await this.getPrefix(message)}help <command>\` for detailed information.`,
          color: 0x5865F2,
          fields: Object.entries(categories).map(([category, commands]) => ({
            name: category,
            value: commands.join('\n'),
            inline: false
          }))
        };

        await message.reply({ embeds: [helpEmbed] });
      }

    } catch (error) {
      logger.error('Error sending help message:', error);
      await this.sendError(message, ERROR_MESSAGES.UNKNOWN_ERROR);
    }
  }

  /**
   * Get all commands
   * @returns {Array} Array of commands
   */
  getAllCommands() {
    return Array.from(this.commands.values());
  }

  /**
   * Get commands by category
   * @param {string} category - Category name
   * @returns {Array} Array of commands
   */
  getCommandsByCategory(category) {
    return Array.from(this.commands.values()).filter(cmd => cmd.category === category);
  }

  /**
   * Set default prefix
   * @param {string} prefix - Default prefix
   */
  setDefaultPrefix(prefix) {
    this.defaultPrefix = prefix;
    logger.info(`Default prefix set to: ${prefix}`);
  }

  /**
   * Set case sensitivity
   * @param {boolean} caseSensitive - Case sensitive setting
   */
  setCaseSensitive(caseSensitive) {
    this.caseSensitive = caseSensitive;
    logger.info(`Case sensitivity set to: ${caseSensitive}`);
  }

  /**
   * Get router statistics
   * @returns {object} Statistics
   */
  getStats() {
    return {
      commands: this.commands.size,
      aliases: this.aliases.size,
      middlewares: this.middlewares.length,
      defaultPrefix: this.defaultPrefix,
      caseSensitive: this.caseSensitive
    };
  }
}

// Singleton instance
const prefixCommandRouter = new PrefixCommandRouter();

module.exports = { PrefixCommandRouter, prefixCommandRouter };
