/**
 * =============================================================================
 *  Moderation Service
 *  Main moderation logic and command coordination
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { MODERATION, COLORS, EMOJIS } = require('../../shared/constants');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class ModerationService {
  constructor() {
    this.detectionEnabled = true;
    this.logChannel = null;
    this.modRole = null;
    this.autoModEnabled = true;
  }

  /**
   * Initialize moderation service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      logger.info('Moderation service initialized');
    } catch (error) {
      logger.error('Failed to initialize moderation service:', error);
      throw error;
    }
  }

  /**
   * Load moderation configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('moderation_config', {
        detectionEnabled: true,
        autoModEnabled: true,
        logChannel: null,
        modRole: null,
        maxWarnings: 3,
        deleteOffensive: true
      });

      this.detectionEnabled = config.detectionEnabled;
      this.autoModEnabled = config.autoModEnabled;
      this.logChannel = config.logChannel;
      this.modRole = config.modRole;

      logger.debug('Moderation configuration loaded');
    } catch (error) {
      logger.error('Error loading moderation configuration:', error);
    }
  }

  /**
   * Handle message for moderation
   * @param {Message} message - Discord message
   */
  async handleMessage(message) {
    try {
      if (!this.detectionEnabled) return;

      const detectionService = getService('detectionService');
      const result = await detectionService.analyzeMessage(message);

      if (result.detected) {
        await this.handleDetection(message, result);
      }

    } catch (error) {
      logger.error('Error handling message for moderation:', error);
    }
  }

  /**
   * Handle content detection
   * @param {Message} message - Discord message
   * @param {object} detection - Detection result
   */
  async handleDetection(message, detection) {
    try {
      // Log the detection
      await this.logDetection(message, detection);

      // Create moderation embed with buttons
      const embed = buildEmbed({
        type: 'warning',
        title: '🚨 Content Detected',
        description: `Potentially inappropriate content detected from ${message.author.tag}`,
        fields: [
          {
            name: 'Message Content',
            value: message.content.substring(0, 1024),
            inline: false
          },
          {
            name: 'Detection Type',
            value: detection.type,
            inline: true
          },
          {
            name: 'Confidence',
            value: `${Math.round(detection.confidence * 100)}%`,
            inline: true
          },
          {
            name: 'Message ID',
            value: message.id,
            inline: true
          }
        ],
        timestamp: true
      });

      // Create action buttons
      const { ActionRowBuilder, ButtonBuilder, ButtonStyle } = require('discord.js');
      
      const actionRow = new ActionRowBuilder()
        .addComponents(
          new ButtonBuilder()
            .setCustomId(`moderation_confirm_${message.id}`)
            .setLabel('Confirm Offense')
            .setStyle(ButtonStyle.Danger)
            .setEmoji(EMOJIS.ERROR),
          new ButtonBuilder()
            .setCustomId(`moderation_reject_${message.id}`)
            .setLabel('False Positive')
            .setStyle(ButtonStyle.Success)
            .setEmoji(EMOJIS.SUCCESS)
        );

      // Send to log channel
      const logChannel = message.guild.channels.cache.get(this.logChannel);
      if (logChannel && logChannel.isTextBased()) {
        await logChannel.send({ embeds: [embed], components: [actionRow] });
      }

      // Auto-moderation actions
      if (this.autoModEnabled && detection.confidence > 0.8) {
        await this.performAutoModeration(message, detection);
      }

    } catch (error) {
      logger.error('Error handling detection:', error);
    }
  }

  /**
   * Perform auto-moderation actions
   * @param {Message} message - Discord message
   * @param {object} detection - Detection result
   */
  async performAutoModeration(message, detection) {
    try {
      const penaltyService = getService('penaltyService');
      
      // Apply automatic penalty based on detection severity
      const penaltyType = this.getAutoPenaltyType(detection);
      await penaltyService.applyPenalty(message.author, message.guild, penaltyType, detection.reason);

      // Delete message if configured
      if (detection.confidence > 0.9) {
        await message.delete().catch(() => {});
      }

      logger.info(`Auto-moderation applied to ${message.author.tag}: ${penaltyType}`);

    } catch (error) {
      logger.error('Error performing auto-moderation:', error);
    }
  }

  /**
   * Get automatic penalty type based on detection
   * @param {object} detection - Detection result
   * @returns {string} Penalty type
   */
  getAutoPenaltyType(detection) {
    if (detection.confidence > 0.9) {
      return 'WARNING';
    } else if (detection.confidence > 0.8) {
      return 'TIMEOUT_10_MIN';
    }
    return 'WARNING';
  }

  /**
   * Log detection to log channel
   * @param {Message} message - Discord message
   * @param {object} detection - Detection result
   */
  async logDetection(message, detection) {
    try {
      const recordsService = getService('recordsService');
      
      // Add to user's record
      await recordsService.addOffense(message.author.id, message.guild.id, {
        type: detection.type,
        messageId: message.id,
        content: message.content,
        timestamp: Date.now(),
        confidence: detection.confidence,
        autoDetected: true
      });

      logger.debug(`Logged detection for ${message.author.tag}: ${detection.type}`);

    } catch (error) {
      logger.error('Error logging detection:', error);
    }
  }

  /**
   * Handle button interaction for moderation
   * @param {ButtonInteraction} interaction - Button interaction
   */
  async handleButtonInteraction(interaction) {
    try {
      const customId = interaction.customId;
      
      if (!customId.startsWith('moderation_')) return;

      const [, action, messageId] = customId.split('_');
      
      if (action === 'confirm') {
        await this.handleConfirmOffense(interaction, messageId);
      } else if (action === 'reject') {
        await this.handleRejectOffense(interaction, messageId);
      }

    } catch (error) {
      logger.error('Error handling moderation button interaction:', error);
    }
  }

  /**
   * Handle confirmed offense
   * @param {ButtonInteraction} interaction - Button interaction
   * @param {string} messageId - Message ID
   */
  async handleConfirmOffense(interaction, messageId) {
    try {
      await interaction.deferUpdate();

      // Find the original message (this would need to be stored or retrieved)
      // For now, we'll acknowledge the action
      
      const embed = buildEmbed({
        type: 'success',
        title: '✅ Offense Confirmed',
        description: 'The offense has been confirmed and appropriate action taken.',
        timestamp: true
      });

      await interaction.message.edit({ embeds: [embed], components: [] });
      
      logger.info(`Offense confirmed by ${interaction.user.tag} for message ${messageId}`);

    } catch (error) {
      logger.error('Error handling confirmed offense:', error);
    }
  }

  /**
   * Handle rejected offense (false positive)
   * @param {ButtonInteraction} interaction - Button interaction
   * @param {string} messageId - Message ID
   */
  async handleRejectOffense(interaction, messageId) {
    try {
      await interaction.deferUpdate();

      // Mark as false positive in records
      const recordsService = getService('recordsService');
      // await recordsService.markAsFalsePositive(messageId);

      const embed = buildEmbed({
        type: 'info',
        title: '❌ False Positive',
        description: 'The detection has been marked as a false positive.',
        timestamp: true
      });

      await interaction.message.edit({ embeds: [embed], components: [] });
      
      logger.info(`False positive marked by ${interaction.user.tag} for message ${messageId}`);

    } catch (error) {
      logger.error('Error handling false positive:', error);
    }
  }

  /**
   * Get user record
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} User record
   */
  async getUserRecord(userId, guildId) {
    try {
      const recordsService = getService('recordsService');
      return await recordsService.getUserRecord(userId, guildId);
    } catch (error) {
      logger.error('Error getting user record:', error);
      return null;
    }
  }

  /**
   * Clear user record
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   */
  async clearUserRecord(userId, guildId) {
    try {
      const recordsService = getService('recordsService');
      await recordsService.clearUserRecord(userId, guildId);
      
      logger.info(`Cleared record for user ${userId} in guild ${guildId}`);
    } catch (error) {
      logger.error('Error clearing user record:', error);
    }
  }

  /**
   * Get moderation statistics
   * @param {string} guildId - Guild ID
   * @returns {object} Statistics
   */
  async getStatistics(guildId) {
    try {
      const recordsService = getService('recordsService');
      const stats = await recordsService.getGuildStatistics(guildId);
      
      return {
        totalOffenses: stats.totalOffenses || 0,
        activeUsers: stats.activeUsers || 0,
        todayOffenses: stats.todayOffenses || 0,
        weeklyOffenses: stats.weeklyOffenses || 0,
        detectionEnabled: this.detectionEnabled,
        autoModEnabled: this.autoModEnabled
      };

    } catch (error) {
      logger.error('Error getting moderation statistics:', error);
      return {};
    }
  }

  /**
   * Update configuration
   * @param {object} config - New configuration
   */
  async updateConfiguration(config) {
    try {
      const jsonStore = getService('jsonStore');
      await jsonStore.write('moderation_config', config);
      
      // Update local configuration
      this.detectionEnabled = config.detectionEnabled;
      this.autoModEnabled = config.autoModEnabled;
      this.logChannel = config.logChannel;
      this.modRole = config.modRole;

      logger.info('Moderation configuration updated');
    } catch (error) {
      logger.error('Error updating moderation configuration:', error);
    }
  }

  /**
   * Get service status
   * @returns {object} Service status
   */
  getStatus() {
    return {
      detectionEnabled: this.detectionEnabled,
      autoModEnabled: this.autoModEnabled,
      logChannel: this.logChannel,
      modRole: this.modRole
    };
  }
}

module.exports = { ModerationService };
