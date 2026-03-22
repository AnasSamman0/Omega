/**
 * =============================================================================
 *  Bot Core Initialization
 *  Handles Discord bot initialization and core setup
 * =============================================================================
 */

"use strict";

const { Client, GatewayIntentBits, Partials, Events } = require('discord.js');
const { registerServices, initializeServices, getService } = require('./services');
const { logger } = require('../shared/logger');
const { BOT_STATUS, ACTIVITY_TYPES } = require('../shared/constants');

class Bot {
  constructor() {
    this.client = null;
    this.initialized = false;
    this.startTime = null;
  }

  /**
   * Initialize the bot
   * @param {string} token - Discord bot token
   * @param {object} options - Bot options
   */
  async initialize(token, options = {}) {
    if (this.initialized) {
      logger.warn('Bot already initialized');
      return;
    }

    try {
      // Register and initialize services
      registerServices();
      await initializeServices();

      // Create Discord client
      this.client = new Client({
        intents: this.getIntents(options.intents),
        partials: this.getPartials(options.partials),
        ...options.clientOptions
      });

      // Set up event handlers
      this.setupEventHandlers();

      // Login to Discord
      await this.client.login(token);

      this.initialized = true;
      this.startTime = Date.now();

      logger.info(`Bot initialized successfully: ${this.client.user.tag}`);

    } catch (error) {
      logger.error('Failed to initialize bot:', error);
      throw error;
    }
  }

  /**
   * Get Discord gateway intents
   * @param {Array} customIntents - Custom intents
   * @returns {Array} Gateway intents
   */
  getIntents(customIntents = []) {
    const defaultIntents = [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildPresences,
      GatewayIntentBits.GuildInvites,
      GatewayIntentBits.GuildBans,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.GuildModeration,
    ];

    return customIntents.length > 0 ? customIntents : defaultIntents;
  }

  /**
   * Get Discord partials
   * @param {Array} customPartials - Custom partials
   * @returns {Array} Partials
   */
  getPartials(customPartials = []) {
    const defaultPartials = [
      Partials.Channel,
      Partials.Message,
      Partials.GuildMember,
      Partials.User,
      Partials.Reaction
    ];

    return customPartials.length > 0 ? customPartials : defaultPartials;
  }

  /**
   * Set up Discord event handlers
   */
  setupEventHandlers() {
    // Ready event
    this.client.once(Events.ClientReady, () => {
      this.onReady();
    });

    // Message events
    this.client.on(Events.MessageCreate, (message) => {
      this.onMessage(message);
    });

    // Voice state events
    this.client.on(Events.VoiceStateUpdate, (oldState, newState) => {
      this.onVoiceStateUpdate(oldState, newState);
    });

    // Interaction events
    this.client.on(Events.InteractionCreate, (interaction) => {
      this.onInteraction(interaction);
    });

    // Guild events
    this.client.on(Events.GuildMemberAdd, (member) => {
      this.onGuildMemberAdd(member);
    });

    this.client.on(Events.GuildMemberRemove, (member) => {
      this.onGuildMemberRemove(member);
    });

    // Error events
    this.client.on(Events.Error, (error) => {
      logger.error('Discord client error:', error);
    });

    this.client.on(Events.ShardDisconnect, () => {
      logger.warn('Discord shard disconnected');
    });

    this.client.on(Events.ShardReconnecting, () => {
      logger.info('Discord shard reconnecting');
    });

    this.client.on(Events.ShardResume, (replayedEvents) => {
      logger.info(`Discord shard resumed, replayed ${replayedEvents} events`);
    });

    // Process events
    process.on('unhandledRejection', (error) => {
      logger.error('Unhandled promise rejection:', error);
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught exception:', error);
      this.shutdown();
    });

    process.on('SIGINT', () => {
      logger.info('Received SIGINT, shutting down gracefully');
      this.shutdown();
    });

    process.on('SIGTERM', () => {
      logger.info('Received SIGTERM, shutting down gracefully');
      this.shutdown();
    });
  }

  /**
   * Handle bot ready event
   */
  async onReady() {
    const guildCount = this.client.guilds.cache.size;
    const userCount = this.client.users.cache.size;
    const channelCount = this.client.channels.cache.size;

    logger.info(`Bot is online in ${guildCount} servers`);
    logger.info(`Serving ${userCount} users across ${channelCount} channels`);

    // Set bot activity
    await this.setActivity();

    // Log startup statistics
    logger.info('Bot startup statistics:', {
      guilds: guildCount,
      users: userCount,
      channels: channelCount,
      uptime: 0,
      memory: process.memoryUsage()
    });

    // Emit ready event for other modules
    this.client.emit('botReady');
  }

  /**
   * Handle message events
   * @param {Message} message - Discord message
   */
  async onMessage(message) {
    try {
      // Ignore bot messages
      if (message.author.bot) return;

      // Get relevant services
      const activityTracker = getService('activityTracker');
      const voiceTracker = getService('voiceTracker');

      // Track message activity
      if (activityTracker) {
        await activityTracker.trackMessage(
          message.author.id,
          message.channel.id,
          message.guild.id,
          {
            content: message.content,
            attachments: message.attachments.size,
            embeds: message.embeds.length
          }
        );
      }

      // Handle legacy systems (if needed)
      await this.handleLegacyMessage(message);

    } catch (error) {
      logger.error('Error handling message:', error);
    }
  }

  /**
   * Handle voice state updates
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async onVoiceStateUpdate(oldState, newState) {
    try {
      const voiceTracker = getService('voiceTracker');
      if (voiceTracker) {
        await voiceTracker.handleVoiceStateUpdate(oldState, newState, newState.member);
      }

      // Handle legacy systems (if needed)
      await this.handleLegacyVoiceState(oldState, newState);

    } catch (error) {
      logger.error('Error handling voice state update:', error);
    }
  }

  /**
   * Handle interaction events
   * @param {Interaction} interaction - Discord interaction
   */
  async onInteraction(interaction) {
    try {
      // Handle slash commands
      if (interaction.isChatInputCommand()) {
        await this.handleSlashCommand(interaction);
      }

      // Handle button interactions
      if (interaction.isButton()) {
        await this.handleButtonInteraction(interaction);
      }

      // Handle select menu interactions
      if (interaction.isStringSelectMenu()) {
        await this.handleSelectMenuInteraction(interaction);
      }

      // Handle modal submissions
      if (interaction.isModalSubmit()) {
        await this.handleModalSubmit(interaction);
      }

    } catch (error) {
      logger.error('Error handling interaction:', error);
    }
  }

  /**
   * Handle guild member add
   * @param {GuildMember} member - Guild member
   */
  async onGuildMemberAdd(member) {
    try {
      // Track member join activity
      const activityTracker = getService('activityTracker');
      if (activityTracker) {
        await activityTracker.trackActivity(member.id, member.guild.id, 'join', {
          timestamp: Date.now(),
          type: 'guild_join'
        });
      }

      // Handle legacy welcome system
      const welcome = require('../../systems/welcome');
      if (welcome && typeof welcome.handleMemberJoin === 'function') {
        await welcome.handleMemberJoin(member);
      }

    } catch (error) {
      logger.error('Error handling guild member add:', error);
    }
  }

  /**
   * Handle guild member remove
   * @param {GuildMember} member - Guild member
   */
  async onGuildMemberRemove(member) {
    try {
      // Track member leave activity
      const activityTracker = getService('activityTracker');
      if (activityTracker) {
        await activityTracker.trackActivity(member.id, member.guild.id, 'leave', {
          timestamp: Date.now(),
          type: 'guild_leave'
        });
      }

    } catch (error) {
      logger.error('Error handling guild member remove:', error);
    }
  }

  /**
   * Handle slash commands
   * @param {CommandInteraction} interaction - Command interaction
   */
  async handleSlashCommand(interaction) {
    try {
      // Handle legacy slash system
      const slash = require('../../systems/slash');
      if (slash && typeof slash.handleSlashCommand === 'function') {
        await slash.handleSlashCommand(interaction);
      }

    } catch (error) {
      logger.error('Error handling slash command:', error);
      
      if (!interaction.replied) {
        await interaction.reply({
          content: 'An error occurred while executing this command.',
          ephemeral: true
        });
      }
    }
  }

  /**
   * Handle button interactions
   * @param {ButtonInteraction} interaction - Button interaction
   */
  async handleButtonInteraction(interaction) {
    try {
      // Handle legacy button systems
      const slash = require('../../systems/slash');
      if (slash && typeof slash.handleButtonInteraction === 'function') {
        await slash.handleButtonInteraction(interaction);
      }

    } catch (error) {
      logger.error('Error handling button interaction:', error);
    }
  }

  /**
   * Handle select menu interactions
   * @param {SelectMenuInteraction} interaction - Select menu interaction
   */
  async handleSelectMenuInteraction(interaction) {
    try {
      // Handle legacy select menu systems
      const slash = require('../../systems/slash');
      if (slash && typeof slash.handleSelectMenuInteraction === 'function') {
        await slash.handleSelectMenuInteraction(interaction);
      }

    } catch (error) {
      logger.error('Error handling select menu interaction:', error);
    }
  }

  /**
   * Handle modal submissions
   * @param {ModalSubmitInteraction} interaction - Modal submission
   */
  async handleModalSubmit(interaction) {
    try {
      // Handle legacy modal systems
      const slash = require('../../systems/slash');
      if (slash && typeof slash.handleModalSubmit === 'function') {
        await slash.handleModalSubmit(interaction);
      }

    } catch (error) {
      logger.error('Error handling modal submit:', error);
    }
  }

  /**
   * Handle legacy message systems
   * @param {Message} message - Discord message
   */
  async handleLegacyMessage(message) {
    try {
      // Import legacy systems only when needed
      const moderation = require('../../systems/moderation');
      const levels = require('../../systems/levels');
      const fun = require('../../systems/fun');
      const info = require('../../systems/info');

      // Handle moderation
      if (moderation && typeof moderation.handleMessage === 'function') {
        await moderation.handleMessage(message);
      }

      // Handle levels
      if (levels && typeof levels.handleMessage === 'function') {
        await levels.handleMessage(message);
      }

      // Handle fun commands
      if (fun && typeof fun.handleMessage === 'function') {
        await fun.handleMessage(message);
      }

      // Handle info commands
      if (info && typeof info.handleMessage === 'function') {
        await info.handleMessage(message);
      }

    } catch (error) {
      logger.error('Error handling legacy message:', error);
    }
  }

  /**
   * Handle legacy voice state systems
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async handleLegacyVoiceState(oldState, newState) {
    try {
      // Import legacy voice systems only when needed
      const levels = require('../../systems/levels');
      
      // Handle voice XP
      if (levels && typeof levels.handleVoiceState === 'function') {
        await levels.handleVoiceState(oldState, newState);
      }

    } catch (error) {
      logger.error('Error handling legacy voice state:', error);
    }
  }

  /**
   * Set bot activity/status
   * @param {object} activity - Activity options
   */
  async setActivity(activity = null) {
    if (!this.client || !this.client.user) return;

    const defaultActivity = {
      type: ACTIVITY_TYPES.WATCHING,
      name: `${this.client.guilds.cache.size} servers`,
      status: BOT_STATUS.ONLINE
    };

    const activityConfig = activity || defaultActivity;

    try {
      await this.client.user.setActivity(activityConfig.name, {
        type: activityConfig.type.toLowerCase()
      });

      await this.client.user.setStatus(activityConfig.status);

      logger.debug(`Bot activity set: ${activityConfig.type} ${activityConfig.name}`);
    } catch (error) {
      logger.error('Failed to set bot activity:', error);
    }
  }

  /**
   * Get bot statistics
   * @returns {object} Bot statistics
   */
  getStats() {
    if (!this.client) return null;

    const memory = process.memoryUsage();
    const uptime = this.startTime ? Date.now() - this.startTime : 0;

    return {
      user: {
        id: this.client.user.id,
        tag: this.client.user.tag,
        username: this.client.user.username,
        discriminator: this.client.user.discriminator
      },
      guilds: {
        count: this.client.guilds.cache.size,
        totalMembers: this.client.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0)
      },
      users: {
        count: this.client.users.cache.size
      },
      channels: {
        count: this.client.channels.cache.size
      },
      uptime: uptime,
      memory: {
        used: memory.heapUsed,
        total: memory.heapTotal,
        external: memory.external,
        rss: memory.rss
      },
      nodeVersion: process.version,
      discordVersion: require('discord.js').version
    };
  }

  /**
   * Get Discord client instance
   * @returns {Client} Discord client
   */
  getClient() {
    return this.client;
  }

  /**
   * Check if bot is initialized
   * @returns {boolean} True if initialized
   */
  isInitialized() {
    return this.initialized;
  }

  /**
   * Graceful shutdown
   */
  async shutdown() {
    if (!this.initialized) return;

    logger.info('Starting graceful shutdown...');

    try {
      // Destroy services
      const cache = getService('cache');
      if (cache && typeof cache.destroy === 'function') {
        cache.destroy();
      }

      const rateLimitService = getService('rateLimitService');
      if (rateLimitService && typeof rateLimitService.destroy === 'function') {
        rateLimitService.destroy();
      }

      // Destroy Discord client
      if (this.client) {
        this.client.destroy();
      }

      this.initialized = false;
      logger.info('Bot shutdown completed');

      // Exit process
      process.exit(0);

    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  }

  /**
   * Restart the bot
   */
  async restart() {
    logger.info('Restarting bot...');
    await this.shutdown();
  }
}

// Singleton bot instance
const bot = new Bot();

module.exports = { Bot, bot };
