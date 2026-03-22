/**
 * =============================================================================
 *  Prefix Command Service
 *  Traditional prefix command handling and routing
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed } = require('../shared/utils');

class PrefixCommandService {
  constructor() {
    this.prefixes = new Map(); // guildId -> prefix
    this.globalPrefix = '!';
    this.commandPatterns = new Map(); // commandName -> regex pattern
    this.mentionPrefix = true;
    this.config = {
      enabled: true,
      caseSensitive: false,
      deleteCommandMessages: false,
      replyToMentions: true,
      allowDMs: true,
      defaultPrefix: '!',
      mentionPrefix: true,
      customPrefixes: true,
      prefixCache: true
    };
  }

  /**
   * Initialize prefix command service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load prefixes
      await this.loadPrefixes();
      
      // Build command patterns
      this.buildCommandPatterns();
      
      logger.info('Prefix command service initialized');
    } catch (error) {
      logger.error('Failed to initialize prefix command service:', error);
      throw error;
    }
  }

  /**
   * Load prefix command configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('prefix_command_config', {
        enabled: true,
        caseSensitive: false,
        deleteCommandMessages: false,
        replyToMentions: true,
        allowDMs: true,
        defaultPrefix: '!',
        mentionPrefix: true,
        customPrefixes: true,
        prefixCache: true,
        allowedPrefixes: ['!', '-', '?', '.', '$', '#', '@'],
        maxPrefixLength: 5,
        minPrefixLength: 1
      });

      this.config = { ...this.config, ...config };
      this.globalPrefix = this.config.defaultPrefix;
      this.mentionPrefix = this.config.mentionPrefix;
      
      logger.debug('Prefix command configuration loaded');
    } catch (error) {
      logger.error('Error loading prefix command configuration:', error);
    }
  }

  /**
   * Load guild prefixes
   */
  async loadPrefixes() {
    try {
      const jsonStore = getService('jsonStore');
      const prefixes = await jsonStore.read('guild_prefixes', {});
      
      for (const [guildId, prefix] of Object.entries(prefixes)) {
        this.prefixes.set(guildId, prefix);
      }
      
      logger.debug(`Loaded prefixes for ${this.prefixes.size} guilds`);
    } catch (error) {
      logger.error('Error loading prefixes:', error);
    }
  }

  /**
   * Build command patterns for efficient matching
   */
  buildCommandPatterns() {
    try {
      const commandService = getService('commandService');
      const commands = commandService.getAllCommands();

      for (const command of commands) {
        // Build regex pattern for command name and aliases
        const names = [command.name, ...command.aliases];
        const pattern = this.buildCommandPattern(names);
        this.commandPatterns.set(command.name, pattern);
      }

      logger.debug(`Built patterns for ${this.commandPatterns.size} commands`);

    } catch (error) {
      logger.error('Error building command patterns:', error);
    }
  }

  /**
   * Build command pattern regex
   * @param {Array} names - Array of command names and aliases
   * @returns {RegExp} Command pattern
   */
  buildCommandPattern(names) {
    const escapedNames = names.map(name => {
      // Escape special regex characters
      return name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    });

    const pattern = `^(${escapedNames.join('|')})(?:\\s+(.*))?$`;
    const flags = this.config.caseSensitive ? '' : 'i';
    
    return new RegExp(pattern, flags);
  }

  /**
   * Get prefix for guild
   * @param {Guild} guild - Discord guild
   * @returns {string} Guild prefix
   */
  getGuildPrefix(guild) {
    if (!guild) {
      return this.globalPrefix;
    }

    return this.prefixes.get(guild.id) || this.globalPrefix;
  }

  /**
   * Set guild prefix
   * @param {string} guildId - Guild ID
   * @param {string} prefix - New prefix
   * @returns {object} Set result
   */
  async setGuildPrefix(guildId, prefix) {
    try {
      // Validate prefix
      if (!this.validatePrefix(prefix)) {
        return { success: false, reason: 'invalid_prefix' };
      }

      // Check if prefix is already in use
      if (this.prefixes.get(guildId) === prefix) {
        return { success: false, reason: 'same_prefix' };
      }

      // Set prefix
      this.prefixes.set(guildId, prefix);
      
      // Save to database
      await this.savePrefixes();

      logger.info(`Set prefix for guild ${guildId} to "${prefix}"`);

      return { success: true, prefix };

    } catch (error) {
      logger.error('Error setting guild prefix:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Reset guild prefix
   * @param {string} guildId - Guild ID
   * @returns {object} Reset result
   */
  async resetGuildPrefix(guildId) {
    try {
      this.prefixes.delete(guildId);
      
      // Save to database
      await this.savePrefixes();

      logger.info(`Reset prefix for guild ${guildId} to default`);

      return { success: true, prefix: this.globalPrefix };

    } catch (error) {
      logger.error('Error resetting guild prefix:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Validate prefix
   * @param {string} prefix - Prefix to validate
   * @returns {boolean} True if valid
   */
  validatePrefix(prefix) {
    if (!prefix || typeof prefix !== 'string') {
      return false;
    }

    if (prefix.length < this.config.minPrefixLength || prefix.length > this.config.maxPrefixLength) {
      return false;
    }

    if (!this.config.allowedPrefixes.includes(prefix)) {
      return false;
    }

    return true;
  }

  /**
   * Check if message is a command
   * @param {Message} message - Discord message
   * @returns {object|null} Command info or null
   */
  isCommand(message) {
    try {
      if (!this.config.enabled) {
        return null;
      }

      // Check DM permissions
      if (!message.guild && !this.config.allowDMs) {
        return null;
      }

      // Check bot messages
      if (message.author.bot) {
        return null;
      }

      const content = message.content.trim();
      if (!content) {
        return null;
      }

      const guildPrefix = this.getGuildPrefix(message.guild);
      
      // Check prefix match
      let commandContent = null;
      let usedPrefix = null;

      // Check guild prefix
      if (content.startsWith(guildPrefix)) {
        commandContent = content.slice(guildPrefix.length).trim();
        usedPrefix = guildPrefix;
      }
      // Check mention prefix
      else if (this.mentionPrefix && message.mentions.has(message.client.user)) {
        const mentionPattern = new RegExp(`^<@!?${message.client.user.id}>\\s+(.+)$`);
        const match = content.match(mentionPattern);
        
        if (match) {
          commandContent = match[1].trim();
          usedPrefix = `<@${message.client.user.id}>`;
        }
      }

      if (!commandContent) {
        return null;
      }

      // Extract command name
      const commandMatch = commandContent.match(/^(\S+)/);
      if (!commandMatch) {
        return null;
      }

      const commandName = commandMatch[1];
      const args = commandContent.slice(commandName.length).trim();

      return {
        commandName,
        args,
        prefix: usedPrefix,
        fullCommand: commandContent
      };

    } catch (error) {
      logger.error('Error checking if message is command:', error);
      return null;
    }
  }

  /**
   * Handle prefix command
   * @param {Message} message - Discord message
   * @returns {object} Handling result
   */
  async handlePrefixCommand(message) {
    try {
      const commandInfo = this.isCommand(message);
      if (!commandInfo) {
        return { success: false, reason: 'not_command' };
      }

      // Create command context
      const context = {
        commandName: commandInfo.commandName,
        message,
        author: message.author,
        member: message.member,
        guild: message.guild,
        channel: message.channel,
        args: this.parseArgs(commandInfo.args),
        prefix: commandInfo.prefix,
        isPrefix: true
      };

      // Execute command
      const commandService = getService('commandService');
      const result = await commandService.executeCommand(context);

      // Handle command message deletion
      if (this.config.deleteCommandMessages && result.success) {
        try {
          await message.delete();
        } catch (deleteError) {
          logger.debug('Could not delete command message:', deleteError.message);
        }
      }

      return result;

    } catch (error) {
      logger.error('Error handling prefix command:', error);
      
      try {
        await message.reply({
          content: 'An error occurred while executing this command.',
          ephemeral: true
        });
      } catch (replyError) {
        logger.error('Error sending error reply:', replyError);
      }

      return { success: false, reason: 'execution_error', error: error.message };
    }
  }

  /**
   * Parse command arguments
   * @param {string} argsString - Arguments string
   * @returns {Array} Array of arguments
   */
  parseArgs(argsString) {
    if (!argsString) {
      return [];
    }

    const args = [];
    let current = '';
    let inQuotes = false;
    let escapeNext = false;

    for (let i = 0; i < argsString.length; i++) {
      const char = argsString[i];

      if (escapeNext) {
        current += char;
        escapeNext = false;
        continue;
      }

      if (char === '\\') {
        escapeNext = true;
        continue;
      }

      if (char === '"' || char === "'") {
        if (inQuotes) {
          args.push(current);
          current = '';
          inQuotes = false;
        } else {
          inQuotes = true;
        }
        continue;
      }

      if (char === ' ' && !inQuotes) {
        if (current) {
          args.push(current);
          current = '';
        }
        continue;
      }

      current += char;
    }

    if (current) {
      args.push(current);
    }

    return args;
  }

  /**
   * Get all guild prefixes
   * @returns {object} Guild prefixes
   */
  getAllPrefixes() {
    const prefixes = { default: this.globalPrefix };
    
    for (const [guildId, prefix] of this.prefixes.entries()) {
      prefixes[guildId] = prefix;
    }

    return prefixes;
  }

  /**
   * Get guild prefix usage statistics
   * @returns {object} Prefix statistics
   */
  getPrefixStatistics() {
    const prefixCounts = {};
    
    for (const prefix of this.prefixes.values()) {
      prefixCounts[prefix] = (prefixCounts[prefix] || 0) + 1;
    }

    return {
      totalGuilds: this.prefixes.size,
      defaultPrefix: this.globalPrefix,
      prefixCounts,
      mostUsedPrefix: Object.entries(prefixCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([prefix, count]) => ({ prefix, count }))
    };
  }

  /**
   * Create prefix help embed
   * @param {Guild} guild - Discord guild
   * @returns {EmbedBuilder} Discord embed
   */
  createPrefixHelpEmbed(guild) {
    const prefix = this.getGuildPrefix(guild);
    
    const fields = [
      {
        name: '🔧 Current Prefix',
        value: `\`${prefix}\``,
        inline: true
      },
      {
        name: '💬 Mention Support',
        value: this.mentionPrefix ? 'Enabled' : 'Disabled',
        inline: true
      },
      {
        name: '📝 Example Usage',
        value: `\`${prefix}help\` or \`<@${guild.client.user.id}> help\``,
        inline: false
      }
    ];

    if (guild && this.prefixes.has(guild.id)) {
      fields.push({
        name: '🔄 Reset Prefix',
        value: `Use \`${prefix}prefix reset\` to reset to default`,
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title: '📖 Prefix Commands Help',
      description: 'Learn how to use prefix commands in this server.',
      fields,
      timestamp: true
    });
  }

  /**
   * Save prefixes to database
   */
  async savePrefixes() {
    try {
      const jsonStore = getService('jsonStore');
      const prefixesData = {};
      
      for (const [guildId, prefix] of this.prefixes.entries()) {
        prefixesData[guildId] = prefix;
      }
      
      await jsonStore.write('guild_prefixes', prefixesData);
    } catch (error) {
      logger.error('Error saving prefixes:', error);
    }
  }

  /**
   * Update command patterns (call when commands are registered/unregistered)
   */
  updateCommandPatterns() {
    this.buildCommandPatterns();
  }

  /**
   * Get prefix command service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalPrefixes: this.prefixes.size,
      globalPrefix: this.globalPrefix,
      commandPatterns: this.commandPatterns.size,
      mentionPrefix: this.mentionPrefix,
      config: this.config
    };
  }
}

module.exports = { PrefixCommandService };
