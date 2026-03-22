/**
 * =============================================================================
 *  Rewards Service
 *  Handles level-based rewards, role assignments, and milestone rewards
 * =============================================================================
 */

"use strict";

const { PermissionsBitField } = require('discord.js');
const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class RewardsService {
  constructor() {
    this.levelRewards = new Map(); // level -> reward data
    this.milestoneRewards = new Map(); // milestone -> reward data
    this.userRewards = new Map(); // userId -> Set of earned rewards
  }

  /**
   * Initialize rewards service
   */
  async initialize() {
    try {
      // Load rewards configuration
      await this.loadRewards();
      
      // Load user rewards
      await this.loadUserRewards();
      
      logger.info('Rewards service initialized');
    } catch (error) {
      logger.error('Failed to initialize rewards service:', error);
      throw error;
    }
  }

  /**
   * Load rewards configuration
   */
  async loadRewards() {
    try {
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('level_rewards', {
        levels: {},
        milestones: {}
      });

      // Load level rewards
      for (const [levelStr, reward] of Object.entries(rewards.levels || {})) {
        const level = parseInt(levelStr);
        this.levelRewards.set(level, reward);
      }

      // Load milestone rewards
      for (const [milestoneStr, reward] of Object.entries(rewards.milestones || {})) {
        const milestone = parseInt(milestoneStr);
        this.milestoneRewards.set(milestone, reward);
      }

      logger.debug(`Loaded ${this.levelRewards.size} level rewards and ${this.milestoneRewards.size} milestone rewards`);
    } catch (error) {
      logger.error('Error loading rewards:', error);
    }
  }

  /**
   * Load user rewards
   */
  async loadUserRewards() {
    try {
      const jsonStore = getService('jsonStore');
      const userRewards = await jsonStore.read('user_rewards', {});
      
      for (const [userId, rewards] of Object.entries(userRewards)) {
        this.userRewards.set(userId, new Set(rewards));
      }
      
      logger.debug(`Loaded rewards for ${this.userRewards.size} users`);
    } catch (error) {
      logger.error('Error loading user rewards:', error);
    }
  }

  /**
   * Check and apply level rewards
   * @param {GuildMember} member - Guild member
   * @param {number} newLevel - New level
   */
  async checkLevelRewards(member, newLevel) {
    try {
      const reward = this.levelRewards.get(newLevel);
      if (!reward) return;

      const userKey = `${member.id}_${member.guild.id}`;
      const rewardKey = `level_${newLevel}`;

      // Check if reward already claimed
      if (this.userRewards.has(userKey) && this.userRewards.get(userKey).has(rewardKey)) {
        return;
      }

      // Apply rewards
      await this.applyReward(member, reward, 'level', newLevel);

      // Mark reward as claimed
      this.markRewardClaimed(userKey, rewardKey);

      logger.info(`Applied level rewards for ${member.user.tag} at level ${newLevel}`);

    } catch (error) {
      logger.error('Error checking level rewards:', error);
    }
  }

  /**
   * Apply reward to member
   * @param {GuildMember} member - Guild member
   * @param {object} reward - Reward configuration
   * @param {string} type - Reward type
   * @param {number} value - Reward value (level or milestone)
   */
  async applyReward(member, reward, type, value) {
    try {
      const results = [];

      // Apply role rewards
      if (reward.roles && reward.roles.length > 0) {
        const roleResult = await this.applyRoleRewards(member, reward.roles);
        results.push(...roleResult);
      }

      // Send reward message
      if (reward.message) {
        await this.sendRewardMessage(member, reward.message, type, value);
      }

      // Send reward notification
      if (reward.notification) {
        await this.sendRewardNotification(member, reward, type, value);
      }

      // Apply custom rewards
      if (reward.custom) {
        const customResult = await this.applyCustomRewards(member, reward.custom);
        results.push(...customResult);
      }

      return results;

    } catch (error) {
      logger.error('Error applying reward:', error);
      throw error;
    }
  }

  /**
   * Apply role rewards
   * @param {GuildMember} member - Guild member
   * @param {Array} roleIds - Array of role IDs
   * @returns {Array} Results of role applications
   */
  async applyRoleRewards(member, roleIds) {
    const results = [];

    for (const roleId of roleIds) {
      try {
        const role = member.guild.roles.cache.get(roleId);
        if (!role) {
          results.push({ type: 'role', roleId, success: false, error: 'Role not found' });
          continue;
        }

        // Check if member already has role
        if (member.roles.cache.has(roleId)) {
          results.push({ type: 'role', roleId, success: true, action: 'already_has' });
          continue;
        }

        // Check bot permissions
        if (!member.guild.members.me.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
          results.push({ type: 'role', roleId, success: false, error: 'Missing permissions' });
          continue;
        }

        // Check role hierarchy
        if (role.position >= member.guild.members.me.roles.highest.position) {
          results.push({ type: 'role', roleId, success: false, error: 'Role too high' });
          continue;
        }

        // Apply role
        await member.roles.add(roleId, 'Level reward');
        results.push({ type: 'role', roleId, success: true, action: 'added', roleName: role.name });

        logger.info(`Added role ${role.name} to ${member.user.tag} as level reward`);

      } catch (error) {
        results.push({ type: 'role', roleId, success: false, error: error.message });
      }
    }

    return results;
  }

  /**
   * Send reward message
   * @param {GuildMember} member - Guild member
   * @param {string} message - Message template
   * @param {string} type - Reward type
   * @param {number} value - Reward value
   */
  async sendRewardMessage(member, message, type, value) {
    try {
      const formattedMessage = message
        .replace('{user}', member.toString())
        .replace('{username}', member.user.username)
        .replace('{tag}', member.user.tag)
        .replace('{level}', value.toString())
        .replace('{milestone}', value.toString())
        .replace('{guild}', member.guild.name);

      // Try to send in a suitable channel
      const channel = this.findNotificationChannel(member.guild);
      if (channel) {
        await channel.send(formattedMessage);
      }

    } catch (error) {
      logger.error('Error sending reward message:', error);
    }
  }

  /**
   * Send reward notification
   * @param {GuildMember} member - Guild member
   * @param {object} reward - Reward configuration
   * @param {string} type - Reward type
   * @param {number} value - Reward value
   */
  async sendRewardNotification(member, reward, type, value) {
    try {
      const embed = buildEmbed({
        type: 'success',
        title: reward.notification.title || '🎉 Reward Unlocked!',
        description: reward.notification.description || 'You have unlocked a new reward!',
        fields: reward.notification.fields || [],
        thumbnail: { url: member.user.displayAvatarURL() },
        timestamp: true
      });

      const channel = this.findNotificationChannel(member.guild);
      if (channel) {
        await channel.send({ 
          content: member.toString(),
          embeds: [embed] 
        });
      }

    } catch (error) {
      logger.error('Error sending reward notification:', error);
    }
  }

  /**
   * Apply custom rewards
   * @param {GuildMember} member - Guild member
   * @param {object} custom - Custom reward configuration
   * @returns {Array} Results of custom reward applications
   */
  async applyCustomRewards(member, custom) {
    const results = [];

    for (const [key, config] of Object.entries(custom)) {
      try {
        switch (key) {
          case 'nickname':
            if (config.template) {
              const nickname = config.template
                .replace('{username}', member.user.username)
                .replace('{level}', member.level || '1');
              
              await member.setNickname(nickname, 'Level reward');
              results.push({ type: 'nickname', success: true, nickname });
            }
            break;

          case 'voice_channels':
            if (config.allowCreate) {
              // This would integrate with a voice channel system
              results.push({ type: 'voice_channels', success: true, action: 'create_allowed' });
            }
            break;

          case 'custom_commands':
            if (config.unlockCommands) {
              // This would integrate with a custom command system
              results.push({ type: 'custom_commands', success: true, commands: config.unlockCommands });
            }
            break;

          default:
            results.push({ type: key, success: false, error: 'Unknown custom reward type' });
        }

      } catch (error) {
        results.push({ type: key, success: false, error: error.message });
      }
    }

    return results;
  }

  /**
   * Find suitable channel for notifications
   * @param {Guild} guild - Discord guild
   * @returns {TextChannel|null} Suitable channel
   */
  findNotificationChannel(guild) {
    // Try to find a general or chat channel
    const channels = guild.channels.cache.filter(c => 
      c.isTextBased() && 
      c.permissionsFor(guild.members.me).has('SendMessages')
    );

    // Prefer channels with 'general', 'chat', or 'announcements' in the name
    const preferred = channels.find(c => 
      c.name.toLowerCase().includes('general') || 
      c.name.toLowerCase().includes('chat') ||
      c.name.toLowerCase().includes('announcements')
    );

    return preferred || channels.first();
  }

  /**
   * Mark reward as claimed
   * @param {string} userKey - User key (userId_guildId)
   * @param {string} rewardKey - Reward key
   */
  async markRewardClaimed(userKey, rewardKey) {
    try {
      if (!this.userRewards.has(userKey)) {
        this.userRewards.set(userKey, new Set());
      }
      
      this.userRewards.get(userKey).add(rewardKey);

      // Save to database
      const jsonStore = getService('jsonStore');
      const userRewards = await jsonStore.read('user_rewards', {});
      
      if (!userRewards[userKey]) {
        userRewards[userKey] = [];
      }
      
      userRewards[userKey].push(rewardKey);
      await jsonStore.write('user_rewards', userRewards);

    } catch (error) {
      logger.error('Error marking reward as claimed:', error);
    }
  }

  /**
   * Create level reward
   * @param {number} level - Level
   * @param {object} reward - Reward configuration
   */
  async createLevelReward(level, reward) {
    try {
      this.levelRewards.set(level, reward);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('level_rewards', { levels: {}, milestones: {} });
      rewards.levels[level.toString()] = reward;
      await jsonStore.write('level_rewards', rewards);

      logger.info(`Created level reward for level ${level}`);
    } catch (error) {
      logger.error('Error creating level reward:', error);
    }
  }

  /**
   * Create milestone reward
   * @param {number} milestone - Milestone
   * @param {object} reward - Reward configuration
   */
  async createMilestoneReward(milestone, reward) {
    try {
      this.milestoneRewards.set(milestone, reward);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('level_rewards', { levels: {}, milestones: {} });
      rewards.milestones[milestone.toString()] = reward;
      await jsonStore.write('level_rewards', rewards);

      logger.info(`Created milestone reward for milestone ${milestone}`);
    } catch (error) {
      logger.error('Error creating milestone reward:', error);
    }
  }

  /**
   * Get level reward
   * @param {number} level - Level
   * @returns {object|null} Reward configuration
   */
  getLevelReward(level) {
    return this.levelRewards.get(level) || null;
  }

  /**
   * Get milestone reward
   * @param {number} milestone - Milestone
   * @returns {object|null} Reward configuration
   */
  getMilestoneReward(milestone) {
    return this.milestoneRewards.get(milestone) || null;
  }

  /**
   * Get user's claimed rewards
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {Array} Array of claimed rewards
   */
  getUserRewards(userId, guildId) {
    const userKey = `${userId}_${guildId}`;
    const rewards = this.userRewards.get(userKey);
    return rewards ? Array.from(rewards) : [];
  }

  /**
   * Get upcoming rewards for user
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {number} currentLevel - Current level
   * @returns {Array} Array of upcoming rewards
   */
  getUpcomingRewards(userId, guildId, currentLevel) {
    const userKey = `${userId}_${guildId}`;
    const claimedRewards = this.userRewards.get(userKey) || new Set();
    const upcoming = [];

    // Check next 10 levels
    for (let level = currentLevel + 1; level <= currentLevel + 10; level++) {
      const reward = this.levelRewards.get(level);
      if (reward && !claimedRewards.has(`level_${level}`)) {
        upcoming.push({ level, reward, type: 'level' });
      }
    }

    return upcoming;
  }

  /**
   * Remove level reward
   * @param {number} level - Level
   */
  async removeLevelReward(level) {
    try {
      this.levelRewards.delete(level);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('level_rewards', { levels: {}, milestones: {} });
      delete rewards.levels[level.toString()];
      await jsonStore.write('level_rewards', rewards);

      logger.info(`Removed level reward for level ${level}`);
    } catch (error) {
      logger.error('Error removing level reward:', error);
    }
  }

  /**
   * Remove milestone reward
   * @param {number} milestone - Milestone
   */
  async removeMilestoneReward(milestone) {
    try {
      this.milestoneRewards.delete(milestone);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('level_rewards', { levels: {}, milestones: {} });
      delete rewards.milestones[milestone.toString()];
      await jsonStore.write('level_rewards', rewards);

      logger.info(`Removed milestone reward for milestone ${milestone}`);
    } catch (error) {
      logger.error('Error removing milestone reward:', error);
    }
  }

  /**
   * Get rewards statistics
   * @returns {object} Rewards statistics
   */
  getStatistics() {
    return {
      levelRewards: this.levelRewards.size,
      milestoneRewards: this.milestoneRewards.size,
      userRewards: this.userRewards.size
    };
  }
}

module.exports = { RewardsService };
