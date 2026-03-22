/**
 * =============================================================================
 *  Levels Service
 *  Main levels system coordinator and user level management
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { TIME } = require('../../shared/constants');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class LevelsService {
  constructor() {
    this.userLevels = new Map(); // userId -> level data
    this.config = {
      enabled: true,
      messageXpEnabled: true,
      voiceXpEnabled: true,
      weeklyReset: true,
      resetDay: 0, // Sunday
      resetHour: 0
    };
  }

  /**
   * Initialize levels service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load user levels
      await this.loadUserLevels();
      
      // Start weekly reset timer
      this.startWeeklyResetTimer();
      
      logger.info('Levels service initialized');
    } catch (error) {
      logger.error('Failed to initialize levels service:', error);
      throw error;
    }
  }

  /**
   * Load levels configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('levels_config', {
        enabled: true,
        messageXpEnabled: true,
        voiceXpEnabled: true,
        weeklyReset: true,
        resetDay: 0,
        resetHour: 0,
        messageXp: {
          min: 5,
          max: 15
        },
        voiceXpPerMinute: 1,
        cooldownSeconds: 60
      });

      this.config = { ...this.config, ...config };
      logger.debug('Levels configuration loaded');
    } catch (error) {
      logger.error('Error loading levels configuration:', error);
    }
  }

  /**
   * Load user levels from database
   */
  async loadUserLevels() {
    try {
      const jsonStore = getService('jsonStore');
      const levels = await jsonStore.read('user_levels', {});
      
      for (const [userId, levelData] of Object.entries(levels)) {
        this.userLevels.set(userId, levelData);
      }
      
      logger.debug(`Loaded ${this.userLevels.size} user levels`);
    } catch (error) {
      logger.error('Error loading user levels:', error);
    }
  }

  /**
   * Handle message for XP calculation
   * @param {Message} message - Discord message
   */
  async handleMessage(message) {
    try {
      if (!this.config.enabled || !this.config.messageXpEnabled) return;

      const xpService = getService('xpService');
      const result = await xpService.calculateMessageXP(message);
      
      if (result.xp > 0) {
        await this.addXP(message.author.id, message.guild.id, result.xp, 'message', {
          messageId: message.id,
          channelId: message.channel.id
        });
      }

    } catch (error) {
      logger.error('Error handling message for levels:', error);
    }
  }

  /**
   * Add XP to user
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {number} xp - XP amount
   * @param {string} source - XP source
   * @param {object} metadata - Additional metadata
   */
  async addXP(userId, guildId, xp, source, metadata = {}) {
    try {
      const userKey = `${userId}_${guildId}`;
      let userData = this.userLevels.get(userKey);
      
      if (!userData) {
        userData = this.createUserData(userId, guildId);
        this.userLevels.set(userKey, userData);
      }

      // Add XP
      userData.xp += xp;
      userData.totalXP += xp;
      userData.lastActivity = Date.now();
      userData.updatedAt = Date.now();

      // Check for level up
      const oldLevel = userData.level;
      const newLevel = this.calculateLevel(userData.xp);
      
      if (newLevel > oldLevel) {
        userData.level = newLevel;
        userData.levelUpAt = Date.now();
        
        // Handle level up
        await this.handleLevelUp(userId, guildId, oldLevel, newLevel);
      }

      // Add to XP history
      userData.xpHistory.push({
        amount: xp,
        source,
        timestamp: Date.now(),
        metadata
      });

      // Keep only last 100 XP entries
      if (userData.xpHistory.length > 100) {
        userData.xpHistory = userData.xpHistory.slice(-100);
      }

      // Save to database
      await this.saveUserData(userKey, userData);

      logger.debug(`Added ${xp} XP to user ${userId} in guild ${guildId}`);

    } catch (error) {
      logger.error('Error adding XP:', error);
    }
  }

  /**
   * Create new user data
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} User data
   */
  createUserData(userId, guildId) {
    return {
      userId,
      guildId,
      xp: 0,
      totalXP: 0,
      level: 1,
      weeklyXP: 0,
      lastActivity: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      levelUpAt: null,
      xpHistory: [],
      milestones: []
    };
  }

  /**
   * Calculate level from XP
   * @param {number} xp - Total XP
   * @returns {number} Level
   */
  calculateLevel(xp) {
    // Level formula: level = floor(sqrt(xp / 100)) + 1
    return Math.floor(Math.sqrt(xp / 100)) + 1;
  }

  /**
   * Calculate XP required for level
   * @param {number} level - Target level
   * @returns {number} XP required
   */
  calculateXPForLevel(level) {
    // Reverse of level formula: xp = (level - 1)^2 * 100
    return Math.pow(level - 1, 2) * 100;
  }

  /**
   * Get user level information
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} User level data
   */
  async getUserLevel(userId, guildId) {
    try {
      const userKey = `${userId}_${guildId}`;
      let userData = this.userLevels.get(userKey);
      
      if (!userData) {
        userData = this.createUserData(userId, guildId);
        this.userLevels.set(userKey, userData);
        await this.saveUserData(userKey, userData);
      }

      // Calculate progress to next level
      const currentXP = userData.xp;
      const currentLevel = userData.level;
      const nextLevelXP = this.calculateXPForLevel(currentLevel + 1);
      const currentLevelXP = this.calculateXPForLevel(currentLevel);
      const progress = currentXP - currentLevelXP;
      const needed = nextLevelXP - currentLevelXP;
      const progressPercentage = needed > 0 ? (progress / needed) * 100 : 100;

      return {
        ...userData,
        progress,
        needed,
        progressPercentage,
        nextLevelXP,
        currentLevelXP
      };

    } catch (error) {
      logger.error('Error getting user level:', error);
      return null;
    }
  }

  /**
   * Handle level up event
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {number} oldLevel - Previous level
   * @param {number} newLevel - New level
   */
  async handleLevelUp(userId, guildId, oldLevel, newLevel) {
    try {
      // Get user and guild
      const client = getService('bot').getClient();
      const guild = await client.guilds.fetch(guildId).catch(() => null);
      const member = guild ? await guild.members.fetch(userId).catch(() => null) : null;
      
      if (!member) return;

      // Check for milestone rewards
      const rewardsService = getService('rewardsService');
      await rewardsService.checkLevelRewards(member, newLevel);

      // Check for milestone achievements
      const milestoneService = getService('milestoneService');
      await milestoneService.checkMilestones(member, newLevel);

      // Send level up notification
      await this.sendLevelUpNotification(member, oldLevel, newLevel);

      logger.info(`User ${member.user.tag} leveled up to ${newLevel}`);

    } catch (error) {
      logger.error('Error handling level up:', error);
    }
  }

  /**
   * Send level up notification
   * @param {GuildMember} member - Guild member
   * @param {number} oldLevel - Previous level
   * @param {number} newLevel - New level
   */
  async sendLevelUpNotification(member, oldLevel, newLevel) {
    try {
      const embed = buildEmbed({
        type: 'success',
        title: '🎉 Level Up!',
        description: `Congratulations ${member.user.toString()}! You've reached level **${newLevel}**!`,
        fields: [
          {
            name: 'Previous Level',
            value: oldLevel.toString(),
            inline: true
          },
          {
            name: 'New Level',
            value: newLevel.toString(),
            inline: true
          },
          {
            name: 'Levels Gained',
            value: (newLevel - oldLevel).toString(),
            inline: true
          }
        ],
        thumbnail: { url: member.user.displayAvatarURL() },
        timestamp: true
      });

      // Try to find a suitable channel to send the notification
      const channel = this.findNotificationChannel(member.guild);
      if (channel) {
        await channel.send({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error sending level up notification:', error);
    }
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

    // Prefer channels with 'general' or 'chat' in the name
    const preferred = channels.find(c => 
      c.name.toLowerCase().includes('general') || 
      c.name.toLowerCase().includes('chat')
    );

    return preferred || channels.first();
  }

  /**
   * Reset weekly XP
   */
  async resetWeeklyXP() {
    try {
      const now = new Date();
      const resetComplete = [];

      for (const [userKey, userData] of this.userLevels.entries()) {
        if (userData.weeklyXP > 0) {
          userData.weeklyXP = 0;
          userData.updatedAt = Date.now();
          await this.saveUserData(userKey, userData);
          resetComplete.push(userKey);
        }
      }

      logger.info(`Weekly XP reset completed for ${resetComplete.length} users`);

      // Update weekly leaderboard
      const leaderboardService = getService('leaderboardService');
      await leaderboardService.resetWeeklyLeaderboard();

    } catch (error) {
      logger.error('Error resetting weekly XP:', error);
    }
  }

  /**
   * Start weekly reset timer
   */
  startWeeklyResetTimer() {
    if (!this.config.weeklyReset) return;

    // Calculate time until next reset
    const now = new Date();
    const resetDay = this.config.resetDay; // 0 = Sunday
    const resetHour = this.config.resetHour;
    
    let nextReset = new Date(now);
    nextReset.setUTCHours(resetHour, 0, 0, 0);
    
    // Move to next reset day
    while (nextReset.getUTCDay() !== resetDay || nextReset <= now) {
      nextReset.setDate(nextReset.getDate() + 1);
    }

    const timeUntilReset = nextReset - now;

    setTimeout(() => {
      this.resetWeeklyXP();
      this.startWeeklyResetTimer(); // Schedule next reset
    }, timeUntilReset);

    logger.info(`Weekly XP reset scheduled for: ${nextReset.toISOString()}`);
  }

  /**
   * Save user data to database
   * @param {string} userKey - User key (userId_guildId)
   * @param {object} userData - User data
   */
  async saveUserData(userKey, userData) {
    try {
      const jsonStore = getService('jsonStore');
      const levels = await jsonStore.read('user_levels', {});
      levels[userKey] = userData;
      await jsonStore.write('user_levels', levels);
    } catch (error) {
      logger.error('Error saving user data:', error);
    }
  }

  /**
   * Get top users by XP
   * @param {string} guildId - Guild ID
   * @param {number} limit - Number of users to return
   * @param {string} type - Type of ranking ('total' or 'weekly')
   * @returns {Array} Array of top users
   */
  async getTopUsers(guildId, limit = 10, type = 'total') {
    try {
      const guildUsers = Array.from(this.userLevels.entries())
        .filter(([key, data]) => data.guildId === guildId);

      const sorted = guildUsers.sort((a, b) => {
        const aXP = type === 'weekly' ? a[1].weeklyXP : a[1].xp;
        const bXP = type === 'weekly' ? b[1].weeklyXP : b[1].xp;
        return bXP - aXP;
      });

      return sorted.slice(0, limit).map(([key, data]) => ({
        userId: data.userId,
        level: data.level,
        xp: type === 'weekly' ? data.weeklyXP : data.xp,
        totalXP: data.totalXP,
        lastActivity: data.lastActivity
      }));

    } catch (error) {
      logger.error('Error getting top users:', error);
      return [];
    }
  }

  /**
   * Get user statistics
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} User statistics
   */
  async getUserStats(userId, guildId) {
    try {
      const userLevel = await this.getUserLevel(userId, guildId);
      if (!userLevel) return null;

      const rank = await this.getUserRank(userId, guildId);
      const weeklyRank = await this.getUserRank(userId, guildId, 'weekly');

      return {
        ...userLevel,
        rank,
        weeklyRank
      };

    } catch (error) {
      logger.error('Error getting user stats:', error);
      return null;
    }
  }

  /**
   * Get user rank
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} type - Type of ranking ('total' or 'weekly')
   * @returns {number} User rank
   */
  async getUserRank(userId, guildId, type = 'total') {
    try {
      const topUsers = await this.getTopUsers(guildId, 1000, type);
      const rank = topUsers.findIndex(user => user.userId === userId);
      return rank >= 0 ? rank + 1 : null;
    } catch (error) {
      logger.error('Error getting user rank:', error);
      return null;
    }
  }

  /**
   * Set user XP (admin function)
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {number} xp - New XP amount
   */
  async setUserXP(userId, guildId, xp) {
    try {
      const userKey = `${userId}_${guildId}`;
      let userData = this.userLevels.get(userKey);
      
      if (!userData) {
        userData = this.createUserData(userId, guildId);
        this.userLevels.set(userKey, userData);
      }

      userData.xp = xp;
      userData.totalXP = Math.max(userData.totalXP, xp);
      userData.updatedAt = Date.now();

      // Recalculate level
      const newLevel = this.calculateLevel(xp);
      if (newLevel !== userData.level) {
        const oldLevel = userData.level;
        userData.level = newLevel;
        await this.handleLevelUp(userId, guildId, oldLevel, newLevel);
      }

      await this.saveUserData(userKey, userData);
      logger.info(`Set XP for user ${userId} to ${xp}`);

    } catch (error) {
      logger.error('Error setting user XP:', error);
    }
  }

  /**
   * Get guild statistics
   * @param {string} guildId - Guild ID
   * @returns {object} Guild statistics
   */
  async getGuildStats(guildId) {
    try {
      const guildUsers = Array.from(this.userLevels.values())
        .filter(data => data.guildId === guildId);

      const totalXP = guildUsers.reduce((sum, user) => sum + user.xp, 0);
      const totalWeeklyXP = guildUsers.reduce((sum, user) => sum + user.weeklyXP, 0);
      const averageLevel = guildUsers.length > 0 
        ? guildUsers.reduce((sum, user) => sum + user.level, 0) / guildUsers.length 
        : 0;

      const activeUsers = guildUsers.filter(user => 
        Date.now() - user.lastActivity < 7 * TIME.DAY
      ).length;

      return {
        totalUsers: guildUsers.length,
        activeUsers,
        totalXP,
        totalWeeklyXP,
        averageLevel: Math.round(averageLevel * 100) / 100,
        highestLevel: Math.max(...guildUsers.map(u => u.level), 0)
      };

    } catch (error) {
      logger.error('Error getting guild stats:', error);
      return {};
    }
  }

  /**
   * Get service status
   * @returns {object} Service status
   */
  getStatus() {
    return {
      userLevels: this.userLevels.size,
      config: this.config
    };
  }
}

module.exports = { LevelsService };
