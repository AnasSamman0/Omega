/**
 * =============================================================================
 *  Slash Command Service
 *  Discord slash command registration and handling
 * =============================================================================
 */

"use strict";

const { 
  SlashCommandBuilder, 
  ContextMenuCommandBuilder,
  ApplicationCommandType,
  REST,
  Routes
} = require('discord.js');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed } = require('../shared/utils');

class SlashCommandService {
  constructor() {
    this.slashCommands = new Map(); // commandName -> slash command data
    this.contextCommands = new Map(); // commandName -> context command data
    this.registeredCommands = new Map(); // guildId -> Set of registered command names
    this.config = {
      enabled: true,
      registerGlobally: true,
      registerOnGuilds: true,
      syncCommands: true,
      deleteUnknown: true,
      defaultPermissions: true,
      debugMode: false
    };
  }

  /**
   * Initialize slash command service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load slash commands
      await this.loadSlashCommands();
      
      // Register commands
      if (this.config.syncCommands) {
        await this.registerAllCommands();
      }
      
      logger.info('Slash command service initialized');
    } catch (error) {
      logger.error('Failed to initialize slash command service:', error);
      throw error;
    }
  }

  /**
   * Load slash command configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('slash_command_config', {
        enabled: true,
        registerGlobally: true,
        registerOnGuilds: true,
        syncCommands: true,
        deleteUnknown: true,
        defaultPermissions: true,
        debugMode: false,
        guildIds: [],
        globalCommands: [],
        disabledCommands: []
      });

      this.config = { ...this.config, ...config };
      logger.debug('Slash command configuration loaded');
    } catch (error) {
      logger.error('Error loading slash command configuration:', error);
    }
  }

  /**
   * Load slash commands
   */
  async loadSlashCommands() {
    try {
      const commandService = getService('commandService');
      const commands = commandService.getAllCommands();

      for (const command of commands) {
        if (command.slash) {
          await this.registerSlashCommand(command);
        }
      }

      logger.debug(`Loaded ${this.slashCommands.size} slash commands`);
    } catch (error) {
      logger.error('Error loading slash commands:', error);
    }
  }

  /**
   * Register slash command
   * @param {object} command - Command data
   */
  async registerSlashCommand(command) {
    try {
      let slashCommand;

      if (command.slash.type === 'context') {
        // Context menu command
        slashCommand = new ContextMenuCommandBuilder()
          .setName(command.slash.name || command.name)
          .setType(command.slash.contextType || ApplicationCommandType.User);

        if (command.slash.description) {
          slashCommand.setDescription(command.slash.description);
        }
      } else {
        // Regular slash command
        slashCommand = new SlashCommandBuilder()
          .setName(command.slash.name || command.name)
          .setDescription(command.slash.description || command.description);

        // Add options
        if (command.slash.options) {
          for (const option of command.slash.options) {
            this.addOptionToBuilder(slashCommand, option);
          }
        }

        // Set default member permissions
        if (this.config.defaultPermissions && command.permissions.length > 0) {
          slashCommand.setDefaultMemberPermissions(command.permissions);
        }
      }

      // Store command data
      this.slashCommands.set(slashCommand.name, {
        builder: slashCommand,
        command,
        type: command.slash.type || 'slash',
        category: command.category,
        premium: command.premium,
        enabled: command.enabled
      });

      logger.debug(`Registered slash command: ${slashCommand.name}`);

    } catch (error) {
      logger.error('Error registering slash command:', error);
    }
  }

  /**
   * Add option to slash command builder
   * @param {SlashCommandBuilder} builder - Command builder
   * @param {object} option - Option configuration
   */
  addOptionToBuilder(builder, option) {
    try {
      switch (option.type) {
        case 'string':
          builder.addStringOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            
            if (option.choices) {
              opt.addChoices(...option.choices);
            }
            
            if (option.minLength) opt.setMinLength(option.minLength);
            if (option.maxLength) opt.setMaxLength(option.maxLength);
            
            return opt;
          });
          break;

        case 'integer':
          builder.addIntegerOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            
            if (option.choices) {
              opt.addChoices(...option.choices);
            }
            
            if (option.minValue) opt.setMinValue(option.minValue);
            if (option.maxValue) opt.setMaxValue(option.maxValue);
            
            return opt;
          });
          break;

        case 'number':
          builder.addNumberOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            
            if (option.choices) {
              opt.addChoices(...option.choices);
            }
            
            if (option.minValue) opt.setMinValue(option.minValue);
            if (option.maxValue) opt.setMaxValue(option.maxValue);
            
            return opt;
          });
          break;

        case 'boolean':
          builder.addBooleanOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            return opt;
          });
          break;

        case 'user':
          builder.addUserOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            return opt;
          });
          break;

        case 'channel':
          builder.addChannelOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            
            if (option.channelTypes) {
              opt.addChannelTypes(...option.channelTypes);
            }
            
            return opt;
          });
          break;

        case 'role':
          builder.addRoleOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            return opt;
          });
          break;

        case 'mentionable':
          builder.addMentionableOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            return opt;
          });
          break;

        case 'attachment':
          builder.addAttachmentOption(opt => {
            opt.setName(option.name)
               .setDescription(option.description)
               .setRequired(option.required || false);
            return opt;
          });
          break;

        case 'subcommand':
          builder.addSubcommand(opt => {
            opt.setName(option.name)
               .setDescription(option.description);
            
            if (option.options) {
              for (const subOption of option.options) {
                this.addOptionToBuilder(opt, subOption);
              }
            }
            
            return opt;
          });
          break;

        case 'subcommandGroup':
          builder.addSubcommandGroup(opt => {
            opt.setName(option.name)
               .setDescription(option.description);
            
            if (option.options) {
              for (const subOption of option.options) {
                this.addOptionToBuilder(opt, subOption);
              }
            }
            
            return opt;
          });
          break;

        default:
          logger.warn(`Unknown option type: ${option.type}`);
      }
    } catch (error) {
      logger.error('Error adding option to builder:', error);
    }
  }

  /**
   * Register all commands
   */
  async registerAllCommands() {
    try {
      const client = getService('bot').getClient();
      
      if (!client || !client.application) {
        throw new Error('Bot client not ready');
      }

      // Build command arrays
      const slashCommands = [];
      const contextCommands = [];

      for (const [name, data] of this.slashCommands.entries()) {
        if (!data.enabled || this.config.disabledCommands.includes(name)) {
          continue;
        }

        const commandJSON = data.builder.toJSON();
        
        if (data.type === 'context') {
          contextCommands.push(commandJSON);
        } else {
          slashCommands.push(commandJSON);
        }
      }

      const allCommands = [...slashCommands, ...contextCommands];

      // Register globally
      if (this.config.registerGlobally) {
        await this.registerCommandsGlobal(allCommands);
      }

      // Register on specific guilds
      if (this.config.registerOnGuilds && this.config.guildIds.length > 0) {
        await this.registerCommandsGuilds(allCommands, this.config.guildIds);
      }

      logger.info(`Registered ${allCommands.length} slash commands`);

    } catch (error) {
      logger.error('Error registering slash commands:', error);
    }
  }

  /**
   * Register commands globally
   * @param {Array} commands - Array of command JSON
   */
  async registerCommandsGlobal(commands) {
    try {
      const client = getService('bot').getClient();
      const rest = new REST({ version: '10' }).setToken(client.token);

      const result = await rest.put(
        Routes.applicationCommands(client.application.id),
        { body: commands }
      );

      logger.info(`Registered ${result.length} global slash commands`);

    } catch (error) {
      logger.error('Error registering global slash commands:', error);
    }
  }

  /**
   * Register commands on guilds
   * @param {Array} commands - Array of command JSON
   * @param {Array} guildIds - Array of guild IDs
   */
  async registerCommandsGuilds(commands, guildIds) {
    try {
      const client = getService('bot').getClient();
      const rest = new REST({ version: '10' }).setToken(client.token);

      for (const guildId of guildIds) {
        try {
          const result = await rest.put(
            Routes.applicationGuildCommands(client.application.id, guildId),
            { body: commands }
          );

          this.registeredCommands.set(guildId, new Set(commands.map(cmd => cmd.name)));
          
          logger.info(`Registered ${result.length} slash commands on guild ${guildId}`);

        } catch (error) {
          logger.error(`Error registering slash commands on guild ${guildId}:`, error);
        }
      }

    } catch (error) {
      logger.error('Error registering guild slash commands:', error);
    }
  }

  /**
   * Handle slash command interaction
   * @param {CommandInteraction} interaction - Discord interaction
   * @returns {object} Handling result
   */
  async handleSlashCommand(interaction) {
    try {
      if (!this.config.enabled) {
        await interaction.reply({
          content: 'Slash commands are currently disabled.',
          ephemeral: true
        });
        return { success: false, reason: 'disabled' };
      }

      const commandName = interaction.commandName;
      const commandData = this.slashCommands.get(commandName);

      if (!commandData) {
        await interaction.reply({
          content: 'This command is not available.',
          ephemeral: true
        });
        return { success: false, reason: 'command_not_found' };
      }

      // Check if command is enabled
      if (!commandData.enabled || this.config.disabledCommands.includes(commandName)) {
        await interaction.reply({
          content: 'This command is currently disabled.',
          ephemeral: true
        });
        return { success: false, reason: 'command_disabled' };
      }

      // Create command context
      const context = {
        commandName,
        interaction,
        user: interaction.user,
        member: interaction.member,
        guild: interaction.guild,
        channel: interaction.channel,
        args: this.extractOptions(interaction),
        isSlash: true,
        isContext: commandData.type === 'context'
      };

      // Execute command
      const commandService = getService('commandService');
      const result = await commandService.executeCommand(context);

      if (!result.success) {
        await this.handleCommandError(interaction, result);
      }

      return result;

    } catch (error) {
      logger.error('Error handling slash command:', error);
      
      try {
        await interaction.reply({
          content: 'An error occurred while executing this command.',
          ephemeral: true
        });
      } catch (replyError) {
        logger.error('Error sending error reply:', replyError);
      }

      return { success: false, reason: 'interaction_error', error: error.message };
    }
  }

  /**
   * Extract options from interaction
   * @param {CommandInteraction} interaction - Discord interaction
   * @returns {object} Extracted options
   */
  extractOptions(interaction) {
    const options = {};

    if (interaction.options) {
      for (const [name, option] of interaction.options.data) {
        if (option.type === 'SUB_COMMAND' || option.type === 'SUB_COMMAND_GROUP') {
          options[name] = this.extractSubOptions(option);
        } else {
          options[name] = option.value;
        }
      }
    }

    return options;
  }

  /**
   * Extract sub-options from subcommand
   * @param {object} option - Subcommand option
   * @returns {object} Sub-options
   */
  extractSubOptions(option) {
    const subOptions = {};

    if (option.options) {
      for (const [name, subOption] of option.options) {
        if (subOption.type === 'SUB_COMMAND' || subOption.type === 'SUB_COMMAND_GROUP') {
          subOptions[name] = this.extractSubOptions(subOption);
        } else {
          subOptions[name] = subOption.value;
        }
      }
    }

    return subOptions;
  }

  /**
   * Handle command execution error
   * @param {CommandInteraction} interaction - Discord interaction
   * @param {object} result - Execution result
   */
  async handleCommandError(interaction, result) {
    try {
      let message = 'An error occurred while executing this command.';
      
      switch (result.reason) {
        case 'permission_denied':
          message = result.message || 'You don\'t have permission to use this command.';
          break;
        case 'cooldown':
          message = result.message || 'Please wait before using this command again.';
          break;
        case 'command_disabled':
          message = 'This command is currently disabled.';
          break;
        default:
          if (this.config.debugMode) {
            message = `Error: ${result.reason}`;
          }
      }

      if (interaction.replied || interaction.deferred) {
        await interaction.followUp({
          content: message,
          ephemeral: true
        });
      } else {
        await interaction.reply({
          content: message,
          ephemeral: true
        });
      }

    } catch (error) {
      logger.error('Error handling command error:', error);
    }
  }

  /**
   * Get slash command by name
   * @param {string} commandName - Command name
   * @returns {object|null} Slash command data
   */
  getSlashCommand(commandName) {
    return this.slashCommands.get(commandName) || null;
  }

  /**
   * Get all slash commands
   * @param {object} filters - Command filters
   * @returns {Array} Array of slash commands
   */
  getAllSlashCommands(filters = {}) {
    let commands = Array.from(this.slashCommands.values());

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

    if (filters.type) {
      commands = commands.filter(cmd => cmd.type === filters.type);
    }

    return commands;
  }

  /**
   * Get slash commands by category
   * @param {string} category - Command category
   * @returns {Array} Array of slash commands
   */
  getSlashCommandsByCategory(category) {
    return this.getAllSlashCommands({ category });
  }

  /**
   * Sync commands with Discord
   */
  async syncCommands() {
    try {
      await this.registerAllCommands();
      logger.info('Slash commands synced successfully');
    } catch (error) {
      logger.error('Error syncing slash commands:', error);
    }
  }

  /**
   * Create slash command help embed
   * @param {object} commandData - Slash command data
   * @returns {EmbedBuilder} Discord embed
   */
  createSlashCommandHelpEmbed(commandData) {
    const command = commandData.command;
    const builder = commandData.builder;

    const fields = [
      {
        name: '📝 Description',
        value: command.description,
        inline: false
      },
      {
        name: '🔧 Usage',
        value: `/${builder.name}`,
        inline: true
      },
      {
        name: '📂 Category',
        value: command.category.charAt(0).toUpperCase() + command.category.slice(1),
        inline: true
      }
    ];

    if (commandData.type === 'context') {
      fields.push({
        name: '🎯 Type',
        value: 'Context Menu Command',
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

    if (builder.options && builder.options.length > 0) {
      const optionsText = builder.options
        .map(opt => `• **${opt.name}**: ${opt.description}${opt.required ? ' (required)' : ' (optional)'}`)
        .join('\n');
      
      fields.push({
        name: '⚙️ Options',
        value: optionsText,
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title: `📖 Slash Command Help: ${builder.name}`,
      fields,
      timestamp: true
    });
  }

  /**
   * Get slash command service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const typeStats = {};
    for (const command of this.slashCommands.values()) {
      typeStats[command.type] = (typeStats[command.type] || 0) + 1;
    }

    return {
      totalCommands: this.slashCommands.size,
      registeredGuilds: this.registeredCommands.size,
      typeStats,
      config: this.config
    };
  }
}

module.exports = { SlashCommandService };
