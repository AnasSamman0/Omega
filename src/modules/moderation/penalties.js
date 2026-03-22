/**
 * =============================================================================
 *  Penalty Service
 *  Handles moderation penalties, timeouts, and automated actions
 * =============================================================================
 */

"use strict";

const { PermissionsBitField } = require('discord.js');
const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { MODERATION, TIME } = require('../../shared/constants');

class PenaltyService {
  constructor() {
    this.penaltyHistory = new Map(); // userId -> penalties
    this.activeTimeouts = new Map(); // userId -> timeout info
    this.penaltyMultipliers = new Map(); // userId -> multiplier
  }

  /**
   * Initialize penalty service
   */
  async initialize() {
    try {
      // Load penalty history
      await this.loadPenaltyHistory();
      
      // Set up cleanup interval for expired timeouts
      this.startCleanupInterval();
      
      logger.info('Penalty service initialized');
    } catch (error) {
      logger.error('Failed to initialize penalty service:', error);
      throw error;
    }
  }

  /**
   * Apply penalty to user
   * @param {User} user - Discord user
   * @param {Guild} guild - Discord guild
   * @param {string} penaltyType - Type of penalty
   * @param {string} reason - Reason for penalty
   * @param {GuildMember} moderator - Moderator applying penalty
   */
  async applyPenalty(user, guild, penaltyType, reason, moderator = null) {
    try {
      const member = await guild.members.fetch(user.id).catch(() => null);
      if (!member) {
        throw new Error('User not found in guild');
      }

      const penaltyConfig = MODERATION.PENALTIES[penaltyType];
      if (!penaltyConfig) {
        throw new Error(`Unknown penalty type: ${penaltyType}`);
      }

      // Check if moderator can penalize target
      if (moderator) {
        const permissionService = getService('permissionService');
        if (!await permissionService.canModerate(moderator, member)) {
          throw new Error('Cannot penalize user with equal or higher role');
        }
      }

      // Apply the penalty
      const result = await this.executePenalty(member, penaltyType, penaltyConfig, reason, moderator);

      // Record the penalty
      await this.recordPenalty(user.id, guild.id, penaltyType, reason, moderator?.id, result);

      logger.info(`Penalty applied to ${user.tag} in ${guild.name}: ${penaltyType}`);

      return result;

    } catch (error) {
      logger.error('Error applying penalty:', error);
      throw error;
    }
  }

  /**
   * Execute the actual penalty
   * @param {GuildMember} member - Guild member
   * @param {string} penaltyType - Penalty type
   * @param {object} penaltyConfig - Penalty configuration
   * @param {string} reason - Reason
   * @param {GuildMember} moderator - Moderator
   * @returns {object} Execution result
   */
  async executePenalty(member, penaltyType, penaltyConfig, reason, moderator) {
    const result = {
      type: penaltyType,
      success: false,
      action: null,
      duration: penaltyConfig.duration
    };

    try {
      switch (penaltyType) {
        case 'WARNING':
          result.action = 'warning_logged';
          result.success = true;
          break;

        case 'TIMEOUT_10_MIN':
        case 'TIMEOUT_30_MIN':
        case 'TIMEOUT_1_HOUR':
        case 'TIMEOUT_2_HOURS':
        case 'TIMEOUT_4_HOURS':
        case 'TIMEOUT_1_DAY':
          await this.applyTimeout(member, penaltyConfig.duration, reason);
          result.action = 'timeout_applied';
          result.success = true;
          break;

        case 'KICK':
          await member.kick(reason);
          result.action = 'member_kicked';
          result.success = true;
          break;

        case 'BAN':
          await member.ban({ reason });
          result.action = 'member_banned';
          result.success = true;
          break;

        default:
          throw new Error(`Unknown penalty type: ${penaltyType}`);
      }

    } catch (error) {
      logger.error(`Error executing penalty ${penaltyType}:`, error);
      result.error = error.message;
    }

    return result;
  }

  /**
   * Apply timeout to member
   * @param {GuildMember} member - Guild member
   * @param {number} duration - Timeout duration in milliseconds
   * @param {string} reason - Reason for timeout
   */
  async applyTimeout(member, duration, reason) {
    try {
      // Check if member is already timed out
      if (member.communicationDisabledUntil && member.communicationDisabledUntil > Date.now()) {
        // Extend existing timeout
        const remainingTime = member.communicationDisabledUntil - Date.now();
        const newDuration = remainingTime + duration;
        await member.timeout(newDuration, reason);
      } else {
        // Apply new timeout
        await member.timeout(duration, reason);
      }

      // Track active timeout
      this.activeTimeouts.set(member.id, {
        guildId: member.guild.id,
        startTime: Date.now(),
        duration,
        endTime: Date.now() + duration
      });

      logger.info(`Applied timeout to ${member.user.tag} for ${duration}ms`);

    } catch (error) {
      logger.error('Error applying timeout:', error);
      throw error;
    }
  }

  /**
   * Remove timeout from member
   * @param {GuildMember} member - Guild member
   */
  async removeTimeout(member) {
    try {
      await member.timeout(null, 'Timeout removed by moderator');
      
      // Remove from active timeouts
      this.activeTimeouts.delete(member.id);
      
      logger.info(`Removed timeout from ${member.user.tag}`);
    } catch (error) {
      logger.error('Error removing timeout:', error);
      throw error;
    }
  }

  /**
   * Record penalty in history
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} penaltyType - Penalty type
   * @param {string} reason - Reason
   * @param {string} moderatorId - Moderator ID
   * @param {object} result - Execution result
   */
  async recordPenalty(userId, guildId, penaltyType, reason, moderatorId, result) {
    try {
      const jsonStore = getService('jsonStore');
      const penaltyHistory = await jsonStore.read(`penalty_history_${guildId}`, {});

      if (!penaltyHistory[userId]) {
        penaltyHistory[userId] = [];
      }

      const penalty = {
        type: penaltyType,
        reason,
        moderatorId,
        timestamp: Date.now(),
        result,
        points: MODERATION.PENALTIES[penaltyType].points || 0
      };

      penaltyHistory[userId].push(penalty);

      // Keep only last 50 penalties per user
      if (penaltyHistory[userId].length > 50) {
        penaltyHistory[userId] = penaltyHistory[userId].slice(-50);
      }

      await jsonStore.write(`penalty_history_${guildId}`, penaltyHistory);

      // Update in-memory cache
      if (!this.penaltyHistory.has(userId)) {
        this.penaltyHistory.set(userId, []);
      }
      this.penaltyHistory.get(userId).push(penalty);

    } catch (error) {
      logger.error('Error recording penalty:', error);
    }
  }

  /**
   * Get user's penalty history
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {Array} Penalty history
   */
  async getPenaltyHistory(userId, guildId) {
    try {
      const jsonStore = getService('jsonStore');
      const penaltyHistory = await jsonStore.read(`penalty_history_${guildId}`, {});
      
      return penaltyHistory[userId] || [];
    } catch (error) {
      logger.error('Error getting penalty history:', error);
      return [];
    }
  }

  /**
   * Get user's current points
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {number} Total points
   */
  async getUserPoints(userId, guildId) {
    try {
      const history = await this.getPenaltyHistory(userId, guildId);
      const cutoffTime = Date.now() - (30 * TIME.DAY); // 30 day cutoff
      
      const recentPenalties = history.filter(p => p.timestamp > cutoffTime);
      const totalPoints = recentPenalties.reduce((sum, p) => sum + (p.points || 0), 0);
      
      // Apply multiplier if exists
      const multiplier = this.penaltyMultipliers.get(userId) || 1;
      
      return Math.floor(totalPoints * multiplier);
    } catch (error) {
      logger.error('Error getting user points:', error);
      return 0;
    }
  }

  /**
   * Get recommended penalty based on user's points
   * @param {number} points - User points
   * @returns {string} Recommended penalty type
   */
  getRecommendedPenalty(points) {
    if (points >= 8) return 'BAN';
    if (points >= 7) return 'KICK';
    if (points >= 6) return 'TIMEOUT_1_DAY';
    if (points >= 5) return 'TIMEOUT_4_HOURS';
    if (points >= 4) return 'TIMEOUT_2_HOURS';
    if (points >= 3) return 'TIMEOUT_1_HOUR';
    if (points >= 2) return 'TIMEOUT_30_MIN';
    if (points >= 1) return 'TIMEOUT_10_MIN';
    return 'WARNING';
  }

  /**
   * Check if user has active timeout
   * @param {string} userId - User ID
   * @returns {object|null} Timeout info or null
   */
  getActiveTimeout(userId) {
    const timeout = this.activeTimeouts.get(userId);
    if (!timeout) return null;

    // Check if timeout has expired
    if (Date.now() > timeout.endTime) {
      this.activeTimeouts.delete(userId);
      return null;
    }

    return timeout;
  }

  /**
   * Load penalty history from database
   */
  async loadPenaltyHistory() {
    try {
      // This would load all penalty histories for active guilds
      // For now, we'll keep it in memory
      logger.debug('Penalty history loaded');
    } catch (error) {
      logger.error('Error loading penalty history:', error);
    }
  }

  /**
   * Start cleanup interval for expired timeouts
   */
  startCleanupInterval() {
    setInterval(() => {
      this.cleanupExpiredTimeouts();
    }, 60000); // Check every minute
  }

  /**
   * Clean up expired timeouts
   */
  cleanupExpiredTimeouts() {
    const now = Date.now();
    const expiredTimeouts = [];

    for (const [userId, timeout] of this.activeTimeouts.entries()) {
      if (now > timeout.endTime) {
        expiredTimeouts.push(userId);
      }
    }

    for (const userId of expiredTimeouts) {
      this.activeTimeouts.delete(userId);
    }

    if (expiredTimeouts.length > 0) {
      logger.debug(`Cleaned up ${expiredTimeouts.length} expired timeouts`);
    }
  }

  /**
   * Set penalty multiplier for user
   * @param {string} userId - User ID
   * @param {number} multiplier - Multiplier value
   */
  setPenaltyMultiplier(userId, multiplier) {
    this.penaltyMultipliers.set(userId, multiplier);
    logger.debug(`Set penalty multiplier for user ${userId}: ${multiplier}`);
  }

  /**
   * Get penalty statistics
   * @param {string} guildId - Guild ID
   * @returns {object} Statistics
   */
  async getStatistics(guildId) {
    try {
      const jsonStore = getService('jsonStore');
      const penaltyHistory = await jsonStore.read(`penalty_history_${guildId}`, {});
      
      let totalPenalties = 0;
      let todayPenalties = 0;
      let weeklyPenalties = 0;
      const penaltyTypes = {};

      const now = Date.now();
      const todayStart = new Date().setHours(0, 0, 0, 0);
      const weekStart = now - (7 * TIME.DAY);

      for (const userPenalties of Object.values(penaltyHistory)) {
        for (const penalty of userPenalties) {
          totalPenalties++;
          
          if (penalty.timestamp > todayStart) {
            todayPenalties++;
          }
          
          if (penalty.timestamp > weekStart) {
            weeklyPenalties++;
          }

          penaltyTypes[penalty.type] = (penaltyTypes[penalty.type] || 0) + 1;
        }
      }

      return {
        totalPenalties,
        todayPenalties,
        weeklyPenalties,
        activeTimeouts: this.activeTimeouts.size,
        penaltyTypes
      };

    } catch (error) {
      logger.error('Error getting penalty statistics:', error);
      return {};
    }
  }

  /**
   * Get service status
   * @returns {object} Service status
   */
  getStatus() {
    return {
      activeTimeouts: this.activeTimeouts.size,
      penaltyMultipliers: this.penaltyMultipliers.size,
      memoryHistory: this.penaltyHistory.size
    };
  }
}

module.exports = { PenaltyService };
