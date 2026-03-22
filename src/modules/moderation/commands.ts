import { SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { logger } from '@/utils/logger';
import { ServiceContainer } from '@/core/services';
import { ModerationService } from './services';

export class ModerationCommands {
  private services: ServiceContainer;
  private moderationService: ModerationService;

  constructor(services: ServiceContainer) {
    this.services = services;
    this.moderationService = new ModerationService(services);
  }

  public async registerCommands(): Promise<void> {
    // Register moderation commands with the command handler
    logger.info('Registering moderation commands...');
  }

  public getWarnCommand() {
    return new SlashCommandBuilder()
      .setName('warn')
      .setDescription('Warn a user')
      .addUserOption(option =>
        option
          .setName('user')
          .setDescription('The user to warn')
          .setRequired(true)
      )
      .addStringOption(option =>
        option
          .setName('reason')
          .setDescription('The reason for the warning')
          .setRequired(true)
      )
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .toJSON();
  }

  public getTimeoutCommand() {
    return new SlashCommandBuilder()
      .setName('timeout')
      .setDescription('Timeout a user')
      .addUserOption(option =>
        option
          .setName('user')
          .setDescription('The user to timeout')
          .setRequired(true)
      )
      .addStringOption(option =>
        option
          .setName('reason')
          .setDescription('The reason for the timeout')
          .setRequired(true)
      )
      .addIntegerOption(option =>
        option
          .setName('duration')
          .setDescription('Duration in minutes')
          .setRequired(true)
          .setMinValue(1)
          .setMaxValue(40320) // 4 weeks
      )
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .toJSON();
  }

  public getKickCommand() {
    return new SlashCommandBuilder()
      .setName('kick')
      .setDescription('Kick a user')
      .addUserOption(option =>
        option
          .setName('user')
          .setDescription('The user to kick')
          .setRequired(true)
      )
      .addStringOption(option =>
        option
          .setName('reason')
          .setDescription('The reason for the kick')
          .setRequired(true)
      )
      .setDefaultMemberPermissions(PermissionFlagsBits.KickMembers)
      .toJSON();
  }

  public getBanCommand() {
    return new SlashCommandBuilder()
      .setName('ban')
      .setDescription('Ban a user')
      .addUserOption(option =>
        option
          .setName('user')
          .setDescription('The user to ban')
          .setRequired(true)
      )
      .addStringOption(option =>
        option
          .setName('reason')
          .setDescription('The reason for the ban')
          .setRequired(true)
      )
      .addIntegerOption(option =>
        option
          .setName('delete_days')
          .setDescription('Delete messages from the past X days')
          .setMinValue(0)
          .setMaxValue(7)
      )
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .toJSON();
  }

  public getUnbanCommand() {
    return new SlashCommandBuilder()
      .setName('unban')
      .setDescription('Unban a user')
      .addStringOption(option =>
        option
          .setName('user_id')
          .setDescription('The user ID to unban')
          .setRequired(true)
      )
      .addStringOption(option =>
        option
          .setName('reason')
          .setDescription('The reason for the unban')
          .setRequired(true)
      )
      .setDefaultMemberPermissions(PermissionFlagsBits.BanMembers)
      .toJSON();
  }

  public getInfractionsCommand() {
    return new SlashCommandBuilder()
      .setName('infractions')
      .setDescription('View a user\'s infractions')
      .addUserOption(option =>
        option
          .setName('user')
          .setDescription('The user to check')
          .setRequired(true)
      )
      .setDefaultMemberPermissions(PermissionFlagsBits.ModerateMembers)
      .toJSON();
  }

  public async executeWarn(interaction: any): Promise<void> {
    try {
      const user = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason');

      if (!user || !reason) {
        await interaction.reply({
          content: '❌ Invalid parameters provided.',
          ephemeral: true,
        });
        return;
      }

      await this.moderationService.executeAction({
        type: 'warn',
        userId: user.id,
        moderatorId: interaction.user.id,
        guildId: interaction.guildId,
        reason,
      });

      await interaction.reply({
        content: `✅ Successfully warned ${user.tag} for: ${reason}`,
        ephemeral: true,
      });

    } catch (error) {
      logger.error('Failed to execute warn command:', error);
      await interaction.reply({
        content: '❌ Failed to warn user.',
        ephemeral: true,
      });
    }
  }

  public async executeTimeout(interaction: any): Promise<void> {
    try {
      const user = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason');
      const duration = interaction.options.getInteger('duration');

      if (!user || !reason || !duration) {
        await interaction.reply({
          content: '❌ Invalid parameters provided.',
          ephemeral: true,
        });
        return;
      }

      await this.moderationService.executeAction({
        type: 'timeout',
        userId: user.id,
        moderatorId: interaction.user.id,
        guildId: interaction.guildId,
        reason,
        duration: duration * 60, // Convert minutes to seconds
      });

      await interaction.reply({
        content: `✅ Successfully timed out ${user.tag} for ${duration} minutes. Reason: ${reason}`,
        ephemeral: true,
      });

    } catch (error) {
      logger.error('Failed to execute timeout command:', error);
      await interaction.reply({
        content: '❌ Failed to timeout user.',
        ephemeral: true,
      });
    }
  }

  public async executeKick(interaction: any): Promise<void> {
    try {
      const user = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason');

      if (!user || !reason) {
        await interaction.reply({
          content: '❌ Invalid parameters provided.',
          ephemeral: true,
        });
        return;
      }

      await this.moderationService.executeAction({
        type: 'kick',
        userId: user.id,
        moderatorId: interaction.user.id,
        guildId: interaction.guildId,
        reason,
      });

      await interaction.reply({
        content: `✅ Successfully kicked ${user.tag}. Reason: ${reason}`,
        ephemeral: true,
      });

    } catch (error) {
      logger.error('Failed to execute kick command:', error);
      await interaction.reply({
        content: '❌ Failed to kick user.',
        ephemeral: true,
      });
    }
  }

  public async executeBan(interaction: any): Promise<void> {
    try {
      const user = interaction.options.getUser('user');
      const reason = interaction.options.getString('reason');
      const deleteDays = interaction.options.getInteger('delete_days') ?? 0;

      if (!user || !reason) {
        await interaction.reply({
          content: '❌ Invalid parameters provided.',
          ephemeral: true,
        });
        return;
      }

      await this.moderationService.executeAction({
        type: 'ban',
        userId: user.id,
        moderatorId: interaction.user.id,
        guildId: interaction.guildId,
        reason,
      });

      await interaction.reply({
        content: `✅ Successfully banned ${user.tag}. Reason: ${reason}`,
        ephemeral: true,
      });

    } catch (error) {
      logger.error('Failed to execute ban command:', error);
      await interaction.reply({
        content: '❌ Failed to ban user.',
        ephemeral: true,
      });
    }
  }

  public async executeInfractions(interaction: any): Promise<void> {
    try {
      const user = interaction.options.getUser('user');

      if (!user) {
        await interaction.reply({
          content: '❌ Invalid user provided.',
          ephemeral: true,
        });
        return;
      }

      const infractions = await this.moderationService.getUserInfractions(interaction.guildId, user.id);

      if (infractions.length === 0) {
        await interaction.reply({
          content: `✅ ${user.tag} has no infractions.`,
          ephemeral: true,
        });
        return;
      }

      const embed = {
        title: `📋 Infractions for ${user.tag}`,
        fields: infractions.slice(0, 25).map((infraction: any, index: number) => ({
          name: `#${index + 1} - ${infraction.type.toUpperCase()}`,
          value: `**Reason:** ${infraction.reason}\n**Date:** ${new Date(infraction.createdAt).toLocaleDateString()}\n**Active:** ${infraction.active ? '✅' : '❌'}`,
          inline: false,
        })),
        color: 0xFF6B6B,
        footer: {
          text: `Showing ${Math.min(infractions.length, 25)} of ${infractions.length} infractions`,
        },
      };

      await interaction.reply({
        embeds: [embed],
        ephemeral: true,
      });

    } catch (error) {
      logger.error('Failed to execute infractions command:', error);
      await interaction.reply({
        content: '❌ Failed to fetch infractions.',
        ephemeral: true,
      });
    }
  }
}
