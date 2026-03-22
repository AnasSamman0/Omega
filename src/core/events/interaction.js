/**
 * =============================================================================
 *  Interaction Event Handler
 *  Handles slash commands, buttons, modals, and select menus
 * =============================================================================
 */

"use strict";

const { Events, InteractionType } = require('discord.js');
const { getService } = require('../services');
const { logger } = require('../../shared/logger');

class InteractionEventHandler {
  constructor() {
    this.slashCommandHandlers = new Map();
    this.buttonHandlers = new Map();
    this.modalHandlers = new Map();
    this.selectMenuHandlers = new Map();
    this.contextMenuHandlers = new Map();
  }

  /**
   * Register a slash command handler
   * @param {string} commandName - Command name
   * @param {Function} handler - Handler function
   */
  registerSlashCommand(commandName, handler) {
    this.slashCommandHandlers.set(commandName, handler);
    logger.debug(`Registered slash command handler: ${commandName}`);
  }

  /**
   * Register a button handler
   * @param {string} customId - Button custom ID
   * @param {Function} handler - Handler function
   */
  registerButtonHandler(customId, handler) {
    this.buttonHandlers.set(customId, handler);
    logger.debug(`Registered button handler: ${customId}`);
  }

  /**
   * Register a modal handler
   * @param {string} customId - Modal custom ID
   * @param {Function} handler - Handler function
   */
  registerModalHandler(customId, handler) {
    this.modalHandlers.set(customId, handler);
    logger.debug(`Registered modal handler: ${customId}`);
  }

  /**
   * Register a select menu handler
   * @param {string} customId - Select menu custom ID
   * @param {Function} handler - Handler function
   */
  registerSelectMenuHandler(customId, handler) {
    this.selectMenuHandlers.set(customId, handler);
    logger.debug(`Registered select menu handler: ${customId}`);
  }

  /**
   * Register a context menu handler
   * @param {string} commandName - Command name
   * @param {Function} handler - Handler function
   */
  registerContextMenuHandler(commandName, handler) {
    this.contextMenuHandlers.set(commandName, handler);
    logger.debug(`Registered context menu handler: ${commandName}`);
  }

  /**
   * Handle interaction create event
   * @param {Interaction} interaction - Discord interaction
   */
  async handle(interaction) {
    try {
      // Rate limiting check
      const rateLimitService = getService('rateLimitService');
      const rateLimitResult = rateLimitService.checkLimit(
        interaction.user.id,
        'interactions'
      );

      if (!rateLimitResult.allowed) {
        await this.handleRateLimit(interaction, rateLimitResult);
        return;
      }

      // Route interaction based on type
      switch (interaction.type) {
        case InteractionType.ApplicationCommand:
          await this.handleApplicationCommand(interaction);
          break;

        case InteractionType.MessageComponent:
          await this.handleMessageComponent(interaction);
          break;

        case InteractionType.ApplicationCommandAutocomplete:
          await this.handleAutocomplete(interaction);
          break;

        case InteractionType.ModalSubmit:
          await this.handleModalSubmit(interaction);
          break;

        default:
          logger.warn(`Unknown interaction type: ${interaction.type}`);
      }

    } catch (error) {
      logger.error('Error handling interaction:', error);
      await this.handleInteractionError(interaction, error);
    }
  }

  /**
   * Handle application command (slash command or context menu)
   * @param {CommandInteraction} interaction - Command interaction
   */
  async handleApplicationCommand(interaction) {
    if (interaction.isChatInputCommand()) {
      await this.handleSlashCommand(interaction);
    } else if (interaction.isContextMenuCommand()) {
      await this.handleContextMenu(interaction);
    }
  }

  /**
   * Handle slash command
   * @param {ChatInputCommandInteraction} interaction - Slash command interaction
   */
  async handleSlashCommand(interaction) {
    const commandName = interaction.commandName;
    const handler = this.slashCommandHandlers.get(commandName);

    if (!handler) {
      await interaction.reply({
        content: 'This command is not available.',
        ephemeral: true
      });
      return;
    }

    // Check permissions
    if (!await this.checkPermissions(interaction, handler)) {
      await interaction.reply({
        content: 'You do not have permission to use this command.',
        ephemeral: true
      });
      return;
    }

    await handler(interaction);
    logger.debug(`Slash command executed: ${commandName} by ${interaction.user.tag}`);
  }

  /**
   * Handle context menu command
   * @param {ContextMenuCommandInteraction} interaction - Context menu interaction
   */
  async handleContextMenu(interaction) {
    const commandName = interaction.commandName;
    const handler = this.contextMenuHandlers.get(commandName);

    if (!handler) {
      await interaction.reply({
        content: 'This context menu is not available.',
        ephemeral: true
      });
      return;
    }

    await handler(interaction);
    logger.debug(`Context menu executed: ${commandName} by ${interaction.user.tag}`);
  }

  /**
   * Handle message component (button, select menu)
   * @param {MessageComponentInteraction} interaction - Message component interaction
   */
  async handleMessageComponent(interaction) {
    if (interaction.isButton()) {
      await this.handleButton(interaction);
    } else if (interaction.isStringSelectMenu()) {
      await this.handleSelectMenu(interaction);
    }
  }

  /**
   * Handle button interaction
   * @param {ButtonInteraction} interaction - Button interaction
   */
  async handleButton(interaction) {
    const customId = interaction.customId;
    const handler = this.buttonHandlers.get(customId);

    if (!handler) {
      await interaction.reply({
        content: 'This button is not available.',
        ephemeral: true
      });
      return;
    }

    await handler(interaction);
    logger.debug(`Button clicked: ${customId} by ${interaction.user.tag}`);
  }

  /**
   * Handle select menu interaction
   * @param {StringSelectMenuInteraction} interaction - Select menu interaction
   */
  async handleSelectMenu(interaction) {
    const customId = interaction.customId;
    const handler = this.selectMenuHandlers.get(customId);

    if (!handler) {
      await interaction.reply({
        content: 'This select menu is not available.',
        ephemeral: true
      });
      return;
    }

    await handler(interaction);
    logger.debug(`Select menu used: ${customId} by ${interaction.user.tag}`);
  }

  /**
   * Handle modal submit
   * @param {ModalSubmitInteraction} interaction - Modal submit interaction
   */
  async handleModalSubmit(interaction) {
    const customId = interaction.customId;
    const handler = this.modalHandlers.get(customId);

    if (!handler) {
      await interaction.reply({
        content: 'This modal is not available.',
        ephemeral: true
      });
      return;
    }

    await handler(interaction);
    logger.debug(`Modal submitted: ${customId} by ${interaction.user.tag}`);
  }

  /**
   * Handle autocomplete
   * @param {AutocompleteInteraction} interaction - Autocomplete interaction
   */
  async handleAutocomplete(interaction) {
    // Placeholder for autocomplete handling
    await interaction.respond([]);
  }

  /**
   * Check user permissions for command
   * @param {CommandInteraction} interaction - Command interaction
   * @param {Function} handler - Command handler
   * @returns {boolean} True if has permission
   */
  async checkPermissions(interaction, handler) {
    // Check if handler has permission requirements
    if (handler.requiredPermissions) {
      const permissionService = getService('permissionService');
      return await permissionService.isModerator(interaction.member, interaction.guild);
    }

    return true;
  }

  /**
   * Handle rate limit response
   * @param {Interaction} interaction - Discord interaction
   * @param {object} rateLimitResult - Rate limit result
   */
  async handleRateLimit(interaction, rateLimitResult) {
    const message = `You are being rate limited. Please try again in ${rateLimitResult.retryAfter} seconds.`;
    
    if (interaction.isRepliable()) {
      await interaction.reply({
        content: message,
        ephemeral: true
      });
    } else if (interaction.isModalSubmit()) {
      await interaction.followUp({
        content: message,
        ephemeral: true
      });
    }
  }

  /**
   * Handle interaction error
   * @param {Interaction} interaction - Discord interaction
   * @param {Error} error - Error object
   */
  async handleInteractionError(interaction, error) {
    const message = 'An error occurred while processing this interaction.';
    
    if (interaction.isRepliable() && !interaction.replied) {
      await interaction.reply({
        content: message,
        ephemeral: true
      });
    } else if (interaction.isRepliable() && interaction.replied) {
      await interaction.followUp({
        content: message,
        ephemeral: true
      });
    }
  }

  /**
   * Get handler statistics
   * @returns {object} Statistics
   */
  getStats() {
    return {
      slashCommands: this.slashCommandHandlers.size,
      buttons: this.buttonHandlers.size,
      modals: this.modalHandlers.size,
      selectMenus: this.selectMenuHandlers.size,
      contextMenus: this.contextMenuHandlers.size
    };
  }
}

// Singleton instance
const interactionEventHandler = new InteractionEventHandler();

module.exports = { InteractionEventHandler, interactionEventHandler };
