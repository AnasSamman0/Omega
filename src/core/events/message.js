/**
 * =============================================================================
 *  Message Event Handler
 *  Handles incoming messages, commands, and auto-moderation
 * =============================================================================
 */

"use strict";

const { Events } = require('discord.js');
const { getService } = require('../services');
const { logger } = require('../../shared/logger');
const { RATE_LIMITS } = require('../../shared/constants');

class MessageEventHandler {
  constructor() {
    this.commandHandlers = new Map();
    this.prefixHandlers = new Map();
    this.autoModerationEnabled = true;
  }

  /**
   * Register a command handler
   * @param {string} command - Command name
   * @param {Function} handler - Handler function
   */
  registerCommand(command, handler) {
    this.commandHandlers.set(command.toLowerCase(), handler);
    logger.debug(`Registered command handler: ${command}`);
  }

  /**
   * Register a prefix handler
   * @param {string} prefix - Command prefix
   * @param {Function} handler - Handler function
   */
  registerPrefixHandler(prefix, handler) {
    this.prefixHandlers.set(prefix, handler);
    logger.debug(`Registered prefix handler: ${prefix}`);
  }

  /**
   * Handle message create event
   * @param {Message} message - Discord message
   */
  async handle(message) {
    try {
      // Ignore bot messages and DMs
      if (message.author.bot || !message.guild) return;

      // Rate limiting check
      const rateLimitService = getService('rateLimitService');
      const rateLimitResult = rateLimitService.checkLimit(
        message.author.id,
        'messages',
        RATE_LIMITS.COMMANDS
      );

      if (!rateLimitResult.allowed) {
        logger.warn(`User ${message.author.tag} rate limited`, rateLimitResult);
        return;
      }

      // Process command
      await this.processCommand(message);

      // Handle auto-moderation
      if (this.autoModerationEnabled) {
        await this.handleAutoModeration(message);
      }

      // Handle message activity (for systems like tickets, levels, etc.)
      await this.handleMessageActivity(message);

    } catch (error) {
      logger.error('Error handling message event:', error);
    }
  }

  /**
   * Process command from message
   * @param {Message} message - Discord message
   */
  async processCommand(message) {
    const content = message.content.trim();
    if (!content) return;

    // Check for prefix commands
    for (const [prefix, handler] of this.prefixHandlers) {
      if (content.startsWith(prefix)) {
        await handler(message);
        return;
      }
    }

    // Check for direct command matches
    const commandName = content.split(' ')[0].toLowerCase();
    const handler = this.commandHandlers.get(commandName);
    
    if (handler) {
      await handler(message);
    }
  }

  /**
   * Handle auto-moderation
   * @param {Message} message - Discord message
   */
  async handleAutoModeration(message) {
    try {
      // Get moderation service (when implemented)
      // const moderationService = getService('moderationService');
      // await moderationService.analyzeMessage(message);
      
      // Placeholder for auto-moderation logic
      logger.debug(`Auto-moderation check for message: ${message.id}`);
    } catch (error) {
      logger.error('Auto-moderation error:', error);
    }
  }

  /**
   * Handle message activity for various systems
   * @param {Message} message - Discord message
   */
  async handleMessageActivity(message) {
    try {
      // Handle levels/XP
      // const levelsService = getService('levelsService');
      // await levelsService.handleMessage(message);

      // Handle ticket activity
      // const ticketsService = getService('ticketsService');
      // await ticketsService.handleMessageActivity(message);

      // Placeholder for message activity handling
      logger.debug(`Message activity handled: ${message.id}`);
    } catch (error) {
      logger.error('Message activity error:', error);
    }
  }

  /**
   * Enable/disable auto-moderation
   * @param {boolean} enabled - Enable state
   */
  setAutoModeration(enabled) {
    this.autoModerationEnabled = enabled;
    logger.info(`Auto-moderation ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get command handler statistics
   * @returns {object} Statistics
   */
  getStats() {
    return {
      registeredCommands: this.commandHandlers.size,
      registeredPrefixes: this.prefixHandlers.size,
      autoModerationEnabled: this.autoModerationEnabled
    };
  }
}

// Singleton instance
const messageEventHandler = new MessageEventHandler();

module.exports = { MessageEventHandler, messageEventHandler };
