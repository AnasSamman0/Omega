import { 
  Client, 
  InteractionType, 
  ButtonInteraction, 
  ModalSubmitInteraction, 
  StringSelectMenuInteraction,
  UserContextMenuCommandInteraction,
  MessageContextMenuCommandInteraction
} from 'discord.js';
import { logger, DiscordLogger } from '@/utils/logger';
import { ServiceContainer } from './services';

export interface InteractionHandler {
  customId: string | RegExp;
  execute: (interaction: any) => Promise<void>;
}

export class InteractionHandler {
  private client: Client;
  private services: ServiceContainer;
  private handlers = new Map<string, InteractionHandler>();
  private patternHandlers: InteractionHandler[] = [];

  constructor(client: Client, services: ServiceContainer) {
    this.client = client;
    this.services = services;
  }

  public registerHandler(handler: InteractionHandler): void {
    if (typeof handler.customId === 'string') {
      this.handlers.set(handler.customId, handler);
      logger.info(`Registered interaction handler: ${handler.customId}`);
    } else {
      this.patternHandlers.push(handler);
      logger.info(`Registered pattern interaction handler: ${handler.customId}`);
    }
  }

  public async handleInteraction(interaction: any): Promise<void> {
    const startTime = Date.now();

    try {
      switch (interaction.type) {
        case InteractionType.ApplicationCommand:
          // Handled by CommandHandler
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

      const duration = Date.now() - startTime;
      DiscordLogger.command(`interaction_${interaction.type}`, interaction.user.id, interaction.guildId, duration);

    } catch (error) {
      const duration = Date.now() - startTime;
      
      DiscordLogger.interactionError(error as Error, {
        id: interaction.id,
        type: interaction.type,
        userId: interaction.user.id,
        guildId: interaction.guildId,
      });

      // Send error response
      await this.sendErrorResponse(interaction, 'An error occurred while handling this interaction.');
    }
  }

  private async handleMessageComponent(interaction: ButtonInteraction | StringSelectMenuInteraction): Promise<void> {
    const customId = interaction.customId;

    // Check for exact match
    const handler = this.handlers.get(customId);
    if (handler) {
      await handler.execute(interaction);
      return;
    }

    // Check for pattern matches
    for (const patternHandler of this.patternHandlers) {
      if (patternHandler.customId instanceof RegExp && patternHandler.customId.test(customId)) {
        await patternHandler.execute(interaction);
        return;
      }
    }

    logger.warn(`No handler found for interaction: ${customId}`);
  }

  private async handleAutocomplete(interaction: any): Promise<void> {
    // Handle autocomplete interactions
    logger.debug(`Autocomplete interaction: ${interaction.commandName}`);
  }

  private async handleModalSubmit(interaction: ModalSubmitInteraction): Promise<void> {
    const customId = interaction.customId;

    // Check for exact match
    const handler = this.handlers.get(customId);
    if (handler) {
      await handler.execute(interaction);
      return;
    }

    // Check for pattern matches
    for (const patternHandler of this.patternHandlers) {
      if (patternHandler.customId instanceof RegExp && patternHandler.customId.test(customId)) {
        await patternHandler.execute(interaction);
        return;
      }
    }

    logger.warn(`No handler found for modal interaction: ${customId}`);
  }

  private async sendErrorResponse(interaction: any, message: string): Promise<void> {
    try {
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
      logger.error('Failed to send error response:', error);
    }
  }

  public registerBasicHandlers(): void {
    // Confirmation handler
    this.registerHandler({
      customId: /^confirm_(.+)_(.+)$/,
      execute: async (interaction: ButtonInteraction) => {
        const [, userId, action] = interaction.customId.match(/^confirm_(.+)_(.+)$/)!;
        
        if (interaction.user.id !== userId && !interaction.member.permissions.has('Administrator')) {
          await interaction.reply({
            content: '❌ You cannot use this confirmation button.',
            ephemeral: true,
          });
          return;
        }

        await interaction.update({
          content: `✅ ${action} confirmed by ${interaction.user.tag}`,
          components: [], // Remove buttons
        });

        // Log the confirmation
        await this.services.getService('database').getClient().auditLog.create({
          data: {
            guildId: interaction.guildId!,
            userId: interaction.user.id,
            action: 'confirmation',
            targetId: action,
            targetType: 'action',
            metadata: { confirmed: true },
          },
        });
      },
    });

    // Cancellation handler
    this.registerHandler({
      customId: /^cancel_(.+)_(.+)$/,
      execute: async (interaction: ButtonInteraction) => {
        const [, userId, action] = interaction.customId.match(/^cancel_(.+)_(.+)$/)!;
        
        if (interaction.user.id !== userId && !interaction.member.permissions.has('Administrator')) {
          await interaction.reply({
            content: '❌ You cannot use this cancellation button.',
            ephemeral: true,
          });
          return;
        }

        await interaction.update({
          content: `❌ ${action} cancelled by ${interaction.user.tag}`,
          components: [], // Remove buttons
        });

        // Log the cancellation
        await this.services.getService('database').getClient().auditLog.create({
          data: {
            guildId: interaction.guildId!,
            userId: interaction.user.id,
            action: 'cancellation',
            targetId: action,
            targetType: 'action',
            metadata: { cancelled: true },
          },
        });
      },
    });

    // Role selection handler
    this.registerHandler({
      customId: /^role_select_(.+)$/,
      execute: async (interaction: StringSelectMenuInteraction) => {
        const [, action] = interaction.customId.match(/^role_select_(.+)$/)!;

        await interaction.deferUpdate();

        const selectedRoles = interaction.values;
        const member = interaction.member;

        // Add selected roles
        for (const roleId of selectedRoles) {
          try {
            await member.roles.add(roleId);
          } catch (error) {
            logger.error(`Failed to add role ${roleId} to user ${member.id}:`, error);
          }
        }

        await interaction.editReply({
          content: `✅ Successfully assigned ${selectedRoles.length} role(s) to you!`,
          components: [],
        });

        // Log role assignment
        await this.services.getService('database').getClient().auditLog.create({
          data: {
            guildId: interaction.guildId!,
            userId: interaction.user.id,
            action: 'role_self_assign',
            targetId: selectedRoles.join(','),
            targetType: 'role',
            metadata: { roles: selectedRoles },
          },
        });
      },
    });

    // Language selection handler
    this.registerHandler({
      customId: 'lang_select',
      execute: async (interaction: StringSelectMenuInteraction) => {
        await interaction.deferUpdate();

        const language = interaction.values[0];
        const guildId = interaction.guildId!;

        // Update guild language preference
        await this.services.getService('cache').getClient().set(`guild:${guildId}:language`, language, 86400);

        await interaction.editReply({
          content: `✅ Language changed to ${language.toUpperCase()}`,
          components: [],
        });

        // Log language change
        await this.services.getService('database').getClient().auditLog.create({
          data: {
            guildId,
            userId: interaction.user.id,
            action: 'language_change',
            targetId: language,
            targetType: 'config',
            metadata: { language },
          },
        });
      },
    });

    // Modal submission handler for configuration
    this.registerHandler({
      customId: /^config_modal_(.+)$/,
      execute: async (interaction: ModalSubmitInteraction) => {
        const [, configType] = interaction.customId.match(/^config_modal_(.+)$/)!;

        await interaction.deferUpdate();

        const guildId = interaction.guildId!;
        const currentConfig = await this.services.getService('cache').getClient().get(`guild:${guildId}:config`) || {};

        // Update configuration based on modal fields
        for (const [key, value] of Object.entries(interaction.fields)) {
          currentConfig[`${configType}_${key}`] = value;
        }

        await this.services.getService('cache').getClient().set(`guild:${guildId}:config`, currentConfig, 3600);

        await interaction.editReply({
          content: `✅ ${configType} configuration updated successfully!`,
          components: [],
        });

        // Log configuration update
        await this.services.getService('database').getClient().auditLog.create({
          data: {
            guildId,
            userId: interaction.user.id,
            action: 'config_update',
            targetId: configType,
            targetType: 'config',
            metadata: { configType, fields: Object.keys(interaction.fields) },
          },
        });
      },
    });

    // Pagination handler
    this.registerHandler({
      customId: /^page_(.+)_(\d+)$/,
      execute: async (interaction: ButtonInteraction) => {
        const [, type, page] = interaction.customId.match(/^page_(.+)_(\d+)$/)!;
        
        await interaction.deferUpdate();

        // This would be implemented based on the specific pagination needs
        // For now, just acknowledge the interaction
        await interaction.editReply({
          content: `📄 Page ${page} of ${type}`,
          components: [], // Would normally include pagination buttons
        });
      },
    });
  }

  public getHandler(customId: string): InteractionHandler | undefined {
    return this.handlers.get(customId);
  }

  public getPatternHandlers(): InteractionHandler[] {
    return this.patternHandlers;
  }

  public hasHandler(customId: string): boolean {
    return this.handlers.has(customId) || 
           this.patternHandlers.some(handler => 
             handler.customId instanceof RegExp && handler.customId.test(customId)
           );
  }
}
