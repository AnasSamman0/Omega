/**
 * =============================================================================
 *  Milestone Service
 *  Handles milestone achievements, special events, and progression tracking
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class MilestoneService {
  constructor() {
    this.milestones = new Map(); // milestoneId -> milestone data
    this.userMilestones = new Map(); // userId -> Set of completed milestones
    this.progressTracking = new Map(); // userId -> milestone progress
  }

  /**
   * Initialize milestone service
   */
  async initialize() {
    try {
      // Load default milestones
      this.loadDefaultMilestones();
      
      // Load custom milestones
      await this.loadCustomMilestones();
      
      // Load user milestones
      await this.loadUserMilestones();
      
      // Load progress tracking
      await this.loadProgressTracking();
      
      logger.info('Milestone service initialized');
    } catch (error) {
      logger.error('Failed to initialize milestone service:', error);
      throw error;
    }
  }

  /**
   * Load default milestones
   */
  loadDefaultMilestones() {
    const defaultMilestones = {
      // Level milestones
      'level_5': {
        id: 'level_5',
        name: 'Rising Star',
        description: 'Reach level 5',
        type: 'level',
        requirement: 5,
        rewards: { xp: 50, title: 'Rising Star' },
        icon: '⭐'
      },
      'level_10': {
        id: 'level_10',
        name: 'Experienced User',
        description: 'Reach level 10',
        type: 'level',
        requirement: 10,
        rewards: { xp: 100, title: 'Experienced' },
        icon: '🌟'
      },
      'level_25': {
        id: 'level_25',
        name: 'Veteran',
        description: 'Reach level 25',
        type: 'level',
        requirement: 25,
        rewards: { xp: 250, title: 'Veteran' },
        icon: '🏆'
      },
      'level_50': {
        id: 'level_50',
        name: 'Master',
        description: 'Reach level 50',
        type: 'level',
        requirement: 50,
        rewards: { xp: 500, title: 'Master' },
        icon: '👑'
      },
      'level_100': {
        id: 'level_100',
        name: 'Legend',
        description: 'Reach level 100',
        type: 'level',
        requirement: 100,
        rewards: { xp: 1000, title: 'Legend' },
        icon: '🔥'
      },

      // XP milestones
      'xp_1000': {
        id: 'xp_1000',
        name: 'XP Collector',
        description: 'Earn 1,000 total XP',
        type: 'total_xp',
        requirement: 1000,
        rewards: { xp: 100 },
        icon: '💎'
      },
      'xp_5000': {
        id: 'xp_5000',
        name: 'XP Enthusiast',
        description: 'Earn 5,000 total XP',
        type: 'total_xp',
        requirement: 5000,
        rewards: { xp: 500 },
        icon: '💰'
      },
      'xp_10000': {
        id: 'xp_10000',
        name: 'XP Master',
        description: 'Earn 10,000 total XP',
        type: 'total_xp',
        requirement: 10000,
        rewards: { xp: 1000 },
        icon: '🏅'
      },

      // Activity milestones
      'messages_100': {
        id: 'messages_100',
        name: 'Chatter',
        description: 'Send 100 messages',
        type: 'messages',
        requirement: 100,
        rewards: { xp: 50 },
        icon: '💬'
      },
      'messages_500': {
        id: 'messages_500',
        name: 'Talkative',
        description: 'Send 500 messages',
        type: 'messages',
        requirement: 500,
        rewards: { xp: 200 },
        icon: '📢'
      },
      'messages_1000': {
        id: 'messages_1000',
        name: 'Conversation Master',
        description: 'Send 1,000 messages',
        type: 'messages',
        requirement: 1000,
        rewards: { xp: 500 },
        icon: '📣'
      },

      // Voice milestones
      'voice_1_hour': {
        id: 'voice_1_hour',
        name: 'Voice Active',
        description: 'Spend 1 hour in voice channels',
        type: 'voice_time',
        requirement: 60, // minutes
        rewards: { xp: 100 },
        icon: '🎤'
      },
      'voice_10_hours': {
        id: 'voice_10_hours',
        name: 'Voice Regular',
        description: 'Spend 10 hours in voice channels',
        type: 'voice_time',
        requirement: 600, // minutes
        rewards: { xp: 500 },
        icon: '🎧'
      },
      'voice_100_hours': {
        id: 'voice_100_hours',
        name: 'Voice Legend',
        description: 'Spend 100 hours in voice channels',
        type: 'voice_time',
        requirement: 6000, // minutes
        rewards: { xp: 2000 },
        icon: '🎙️'
      }
    };

    for (const [id, milestone] of Object.entries(defaultMilestones)) {
      this.milestones.set(id, milestone);
    }

    logger.debug(`Loaded ${this.milestones.size} default milestones`);
  }

  /**
   * Load custom milestones
   */
  async loadCustomMilestones() {
    try {
      const jsonStore = getService('jsonStore');
      const customMilestones = await jsonStore.read('custom_milestones', {});
      
      for (const [id, milestone] of Object.entries(customMilestones)) {
        this.milestones.set(id, milestone);
      }
      
      logger.debug(`Loaded ${Object.keys(customMilestones).length} custom milestones`);
    } catch (error) {
      logger.error('Error loading custom milestones:', error);
    }
  }

  /**
   * Load user milestones
   */
  async loadUserMilestones() {
    try {
      const jsonStore = getService('jsonStore');
      const userMilestones = await jsonStore.read('user_milestones', {});
      
      for (const [userId, milestones] of Object.entries(userMilestones)) {
        this.userMilestones.set(userId, new Set(milestones));
      }
      
      logger.debug(`Loaded milestones for ${this.userMilestones.size} users`);
    } catch (error) {
      logger.error('Error loading user milestones:', error);
    }
  }

  /**
   * Load progress tracking
   */
  async loadProgressTracking() {
    try {
      const jsonStore = getService('jsonStore');
      const progressTracking = await jsonStore.read('milestone_progress', {});
      
      for (const [userId, progress] of Object.entries(progressTracking)) {
        this.progressTracking.set(userId, progress);
      }
      
      logger.debug(`Loaded progress tracking for ${this.progressTracking.size} users`);
    } catch (error) {
      logger.error('Error loading progress tracking:', error);
    }
  }

  /**
   * Check for milestones
   * @param {GuildMember} member - Guild member
   * @param {number} level - Current level
   */
  async checkMilestones(member, level) {
    try {
      const userId = member.id;
      const guildId = member.guild.id;
      const userKey = `${userId}_${guildId}`;
      
      // Check level-based milestones
      const completedMilestones = [];

      for (const [milestoneId, milestone] of this.milestones.entries()) {
        if (milestone.type === 'level' && this.checkMilestoneRequirement(milestone, level)) {
          if (await this.completeMilestone(userKey, milestoneId, milestone)) {
            completedMilestones.push(milestone);
          }
        }
      }

      // Check other milestone types
      await this.checkOtherMilestones(member, userKey);

      // Send milestone completion notifications
      if (completedMilestones.length > 0) {
        await this.sendMilestoneNotifications(member, completedMilestones);
      }

    } catch (error) {
      logger.error('Error checking milestones:', error);
    }
  }

  /**
   * Check other milestone types
   * @param {GuildMember} member - Guild member
   * @param {string} userKey - User key
   */
  async checkOtherMilestones(member, userKey) {
    try {
      const levelsService = getService('levelsService');
      const userStats = await levelsService.getUserStats(member.id, member.guild.id);
      
      if (!userStats) return;

      const completedMilestones = [];

      for (const [milestoneId, milestone] of this.milestones.entries()) {
        if (milestone.type === 'total_xp') {
          if (this.checkMilestoneRequirement(milestone, userStats.totalXP)) {
            if (await this.completeMilestone(userKey, milestoneId, milestone)) {
              completedMilestones.push(milestone);
            }
          }
        }
      }

      if (completedMilestones.length > 0) {
        await this.sendMilestoneNotifications(member, completedMilestones);
      }

    } catch (error) {
      logger.error('Error checking other milestones:', error);
    }
  }

  /**
   * Check milestone requirement
   * @param {object} milestone - Milestone data
   * @param {number} currentValue - Current value
   * @returns {boolean} True if requirement met
   */
  checkMilestoneRequirement(milestone, currentValue) {
    return currentValue >= milestone.requirement;
  }

  /**
   * Complete milestone
   * @param {string} userKey - User key
   * @param {string} milestoneId - Milestone ID
   * @param {object} milestone - Milestone data
   * @returns {boolean} True if newly completed
   */
  async completeMilestone(userKey, milestoneId, milestone) {
    try {
      // Check if already completed
      if (this.userMilestones.has(userKey) && this.userMilestones.get(userKey).has(milestoneId)) {
        return false;
      }

      // Mark as completed
      if (!this.userMilestones.has(userKey)) {
        this.userMilestones.set(userKey, new Set());
      }
      this.userMilestones.get(userKey).add(milestoneId);

      // Apply rewards
      await this.applyMilestoneRewards(userKey, milestone);

      // Save to database
      await this.saveUserMilestone(userKey, milestoneId);

      logger.debug(`User ${userKey} completed milestone ${milestoneId}`);

      return true;

    } catch (error) {
      logger.error('Error completing milestone:', error);
      return false;
    }
  }

  /**
   * Apply milestone rewards
   * @param {string} userKey - User key
   * @param {object} milestone - Milestone data
   */
  async applyMilestoneRewards(userKey, milestone) {
    try {
      if (!milestone.rewards) return;

      const [userId, guildId] = userKey.split('_');
      const rewards = [];

      // Apply XP reward
      if (milestone.rewards.xp > 0) {
        const levelsService = getService('levelsService');
        await levelsService.addXP(userId, guildId, milestone.rewards.xp, 'milestone', {
          milestoneId: milestone.id,
          milestoneName: milestone.name
        });
        rewards.push(`+${milestone.rewards.xp} XP`);
      }

      // Apply title reward
      if (milestone.rewards.title) {
        // This would integrate with a title system
        rewards.push(`Title: ${milestone.rewards.title}`);
      }

      // Apply custom rewards
      if (milestone.rewards.custom) {
        for (const [key, value] of Object.entries(milestone.rewards.custom)) {
          rewards.push(`${key}: ${value}`);
        }
      }

      return rewards;

    } catch (error) {
      logger.error('Error applying milestone rewards:', error);
    }
  }

  /**
   * Send milestone notifications
   * @param {GuildMember} member - Guild member
   * @param {Array} milestones - Completed milestones
   */
  async sendMilestoneNotifications(member, milestones) {
    try {
      for (const milestone of milestones) {
        const embed = buildEmbed({
          type: 'success',
          title: `${milestone.icon} Milestone Achieved!`,
          description: `Congratulations ${member.toString()}! You've unlocked the **${milestone.name}** milestone!`,
          fields: [
            {
              name: 'Description',
              value: milestone.description,
              inline: false
            },
            {
              name: 'Rewards',
              value: this.formatRewards(milestone.rewards),
              inline: false
            }
          ],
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
      }

    } catch (error) {
      logger.error('Error sending milestone notifications:', error);
    }
  }

  /**
   * Format rewards for display
   * @param {object} rewards - Rewards object
   * @returns {string} Formatted rewards string
   */
  formatRewards(rewards) {
    if (!rewards) return 'No rewards';

    const rewardParts = [];

    if (rewards.xp) {
      rewardParts.push(`+${rewards.xp} XP`);
    }

    if (rewards.title) {
      rewardParts.push(`Title: ${rewards.title}`);
    }

    if (rewards.custom) {
      for (const [key, value] of Object.entries(rewards.custom)) {
        rewardParts.push(`${key}: ${value}`);
      }
    }

    return rewardParts.length > 0 ? rewardParts.join('\n') : 'No rewards';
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
   * Update progress for milestone
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} type - Progress type
   * @param {number} value - Progress value
   */
  async updateProgress(userId, guildId, type, value) {
    try {
      const userKey = `${userId}_${guildId}`;
      
      if (!this.progressTracking.has(userKey)) {
        this.progressTracking.set(userKey, {});
      }

      const progress = this.progressTracking.get(userKey);
      progress[type] = (progress[type] || 0) + value;

      // Check for milestone completion
      await this.checkProgressMilestones(userKey, type, progress[type]);

      // Save progress
      await this.saveProgress(userKey, progress);

    } catch (error) {
      logger.error('Error updating progress:', error);
    }
  }

  /**
   * Check progress-based milestones
   * @param {string} userKey - User key
   * @param {string} type - Progress type
   * @param {number} value - Progress value
   */
  async checkProgressMilestones(userKey, type, value) {
    try {
      const completedMilestones = [];

      for (const [milestoneId, milestone] of this.milestones.entries()) {
        if (milestone.type === type && this.checkMilestoneRequirement(milestone, value)) {
          if (await this.completeMilestone(userKey, milestoneId, milestone)) {
            completedMilestones.push(milestone);
          }
        }
      }

      if (completedMilestones.length > 0) {
        // Get member and send notifications
        const [userId, guildId] = userKey.split('_');
        const client = getService('bot').getClient();
        const guild = await client.guilds.fetch(guildId).catch(() => null);
        const member = guild ? await guild.members.fetch(userId).catch(() => null) : null;
        
        if (member) {
          await this.sendMilestoneNotifications(member, completedMilestones);
        }
      }

    } catch (error) {
      logger.error('Error checking progress milestones:', error);
    }
  }

  /**
   * Get user's completed milestones
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {Array} Array of completed milestones
   */
  getUserMilestones(userId, guildId) {
    const userKey = `${userId}_${guildId}`;
    const completedMilestones = this.userMilestones.get(userKey) || new Set();
    
    return Array.from(completedMilestones)
      .map(id => this.milestones.get(id))
      .filter(Boolean);
  }

  /**
   * Get user's progress
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} User progress
   */
  getUserProgress(userId, guildId) {
    const userKey = `${userId}_${guildId}`;
    return this.progressTracking.get(userKey) || {};
  }

  /**
   * Get available milestones
   * @param {string} type - Milestone type filter (optional)
   * @returns {Array} Array of available milestones
   */
  getAvailableMilestones(type = null) {
    const milestones = Array.from(this.milestones.values());
    
    if (type) {
      return milestones.filter(m => m.type === type);
    }
    
    return milestones;
  }

  /**
   * Get milestone completion percentage
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} Completion percentages
   */
  getCompletionPercentage(userId, guildId) {
    const userKey = `${userId}_${guildId}`;
    const completedMilestones = this.userMilestones.get(userKey) || new Set();
    const totalMilestones = this.milestones.size;
    
    const completionByType = {};
    
    for (const milestone of this.milestones.values()) {
      if (!completionByType[milestone.type]) {
        completionByType[milestone.type] = { total: 0, completed: 0 };
      }
      
      completionByType[milestone.type].total++;
      
      if (completedMilestones.has(milestone.id)) {
        completionByType[milestone.type].completed++;
      }
    }

    const percentages = {};
    for (const [type, data] of Object.entries(completionByType)) {
      percentages[type] = data.total > 0 ? Math.round((data.completed / data.total) * 100) : 0;
    }

    return {
      overall: totalMilestones > 0 ? Math.round((completedMilestones.size / totalMilestones) * 100) : 0,
      byType: percentages,
      totalCompleted: completedMilestones.size,
      totalAvailable: totalMilestones
    };
  }

  /**
   * Create custom milestone
   * @param {object} milestone - Milestone data
   */
  async createCustomMilestone(milestone) {
    try {
      this.milestones.set(milestone.id, milestone);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const customMilestones = await jsonStore.read('custom_milestones', {});
      customMilestones[milestone.id] = milestone;
      await jsonStore.write('custom_milestones', customMilestones);

      logger.info(`Created custom milestone: ${milestone.id}`);
    } catch (error) {
      logger.error('Error creating custom milestone:', error);
    }
  }

  /**
   * Remove milestone
   * @param {string} milestoneId - Milestone ID
   */
  async removeMilestone(milestoneId) {
    try {
      this.milestones.delete(milestoneId);
      
      // Remove from custom milestones if it exists
      const jsonStore = getService('jsonStore');
      const customMilestones = await jsonStore.read('custom_milestones', {});
      delete customMilestones[milestoneId];
      await jsonStore.write('custom_milestones', customMilestones);

      logger.info(`Removed milestone: ${milestoneId}`);
    } catch (error) {
      logger.error('Error removing milestone:', error);
    }
  }

  /**
   * Save user milestone
   * @param {string} userKey - User key
   * @param {string} milestoneId - Milestone ID
   */
  async saveUserMilestone(userKey, milestoneId) {
    try {
      const jsonStore = getService('jsonStore');
      const userMilestones = await jsonStore.read('user_milestones', {});
      
      if (!userMilestones[userKey]) {
        userMilestones[userKey] = [];
      }
      
      userMilestones[userKey].push(milestoneId);
      await jsonStore.write('user_milestones', userMilestones);
    } catch (error) {
      logger.error('Error saving user milestone:', error);
    }
  }

  /**
   * Save progress
   * @param {string} userKey - User key
   * @param {object} progress - Progress data
   */
  async saveProgress(userKey, progress) {
    try {
      const jsonStore = getService('jsonStore');
      const progressTracking = await jsonStore.read('milestone_progress', {});
      progressTracking[userKey] = progress;
      await jsonStore.write('milestone_progress', progressTracking);
    } catch (error) {
      logger.error('Error saving progress:', error);
    }
  }

  /**
   * Get milestone statistics
   * @returns {object} Statistics
   */
  getStatistics() {
    return {
      totalMilestones: this.milestones.size,
      userMilestones: this.userMilestones.size,
      progressTracking: this.progressTracking.size
    };
  }
}

module.exports = { MilestoneService };
