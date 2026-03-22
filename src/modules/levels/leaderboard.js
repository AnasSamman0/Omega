/**
 * =============================================================================
 *  Leaderboard Service
 *  Handles user rankings, leaderboards, and competition tracking
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { TIME } = require('../../shared/constants');
const { buildEmbed, formatTimestamp, paginate } = require('../../shared/utils');

class LeaderboardService {
  constructor() {
    this.leaderboards = new Map(); // guildId -> leaderboard data
    this.weeklyLeaderboards = new Map(); // guildId -> weekly data
    this.config = {
      enabled: true,
      updateInterval: 300000, // 5 minutes
      maxLeaderboardSize: 100,
      weeklyReset: true,
      resetDay: 0, // Sunday
      resetHour: 0
    };
  }

  /**
   * Initialize leaderboard service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load leaderboards
      await this.loadLeaderboards();
      
      // Start update interval
      this.startUpdateInterval();
      
      // Start weekly reset timer
      this.startWeeklyResetTimer();
      
      logger.info('Leaderboard service initialized');
    } catch (error) {
      logger.error('Failed to initialize leaderboard service:', error);
      throw error;
    }
  }

  /**
   * Load leaderboard configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('leaderboard_config', {
        enabled: true,
        updateInterval: 300000,
        maxLeaderboardSize: 100,
        weeklyReset: true,
        resetDay: 0,
        resetHour: 0,
        rewardTopUsers: {
          enabled: true,
          positions: [1, 2, 3],
          rewards: {
            1: { xp: 100, role: null },
            2: { xp: 50, role: null },
            3: { xp: 25, role: null }
          }
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Leaderboard configuration loaded');
    } catch (error) {
      logger.error('Error loading leaderboard configuration:', error);
    }
  }

  /**
   * Load leaderboards from database
   */
  async loadLeaderboards() {
    try {
      const jsonStore = getService('jsonStore');
      
      // Load main leaderboards
      const leaderboards = await jsonStore.read('leaderboards', {});
      for (const [guildId, data] of Object.entries(leaderboards)) {
        this.leaderboards.set(guildId, data);
      }
      
      // Load weekly leaderboards
      const weeklyLeaderboards = await jsonStore.read('weekly_leaderboards', {});
      for (const [guildId, data] of Object.entries(weeklyLeaderboards)) {
        this.weeklyLeaderboards.set(guildId, data);
      }
      
      logger.debug(`Loaded ${this.leaderboards.size} leaderboards and ${this.weeklyLeaderboards.size} weekly leaderboards`);
    } catch (error) {
      logger.error('Error loading leaderboards:', error);
    }
  }

  /**
   * Update leaderboard for guild
   * @param {string} guildId - Guild ID
   */
  async updateLeaderboard(guildId) {
    try {
      if (!this.config.enabled) return;

      const levelsService = getService('levelsService');
      const topUsers = await levelsService.getTopUsers(guildId, this.config.maxLeaderboardSize, 'total');
      
      const leaderboard = {
        guildId,
        users: topUsers,
        lastUpdated: Date.now(),
        totalUsers: topUsers.length
      };

      this.leaderboards.set(guildId, leaderboard);
      await this.saveLeaderboard(guildId, leaderboard);

      logger.debug(`Updated leaderboard for guild ${guildId}`);

    } catch (error) {
      logger.error('Error updating leaderboard:', error);
    }
  }

  /**
   * Update weekly leaderboard for guild
   * @param {string} guildId - Guild ID
   */
  async updateWeeklyLeaderboard(guildId) {
    try {
      if (!this.config.enabled || !this.config.weeklyReset) return;

      const levelsService = getService('levelsService');
      const topUsers = await levelsService.getTopUsers(guildId, this.config.maxLeaderboardSize, 'weekly');
      
      const weeklyLeaderboard = {
        guildId,
        users: topUsers,
        lastUpdated: Date.now(),
        totalUsers: topUsers.length,
        weekStart: this.getWeekStart()
      };

      this.weeklyLeaderboards.set(guildId, weeklyLeaderboard);
      await this.saveWeeklyLeaderboard(guildId, weeklyLeaderboard);

      logger.debug(`Updated weekly leaderboard for guild ${guildId}`);

    } catch (error) {
      logger.error('Error updating weekly leaderboard:', error);
    }
  }

  /**
   * Get leaderboard for guild
   * @param {string} guildId - Guild ID
   * @param {string} type - Leaderboard type ('total' or 'weekly')
   * @param {number} page - Page number
   * @param {number} pageSize - Page size
   * @returns {object} Leaderboard data
   */
  async getLeaderboard(guildId, type = 'total', page = 1, pageSize = 10) {
    try {
      const leaderboard = type === 'weekly' 
        ? this.weeklyLeaderboards.get(guildId)
        : this.leaderboards.get(guildId);

      if (!leaderboard) {
        return {
          users: [],
          currentPage: 1,
          maxPage: 1,
          totalUsers: 0,
          lastUpdated: null
        };
      }

      const paginated = paginate(leaderboard.users, page, pageSize);

      return {
        ...paginated,
        totalUsers: leaderboard.totalUsers,
        lastUpdated: leaderboard.lastUpdated,
        weekStart: leaderboard.weekStart
      };

    } catch (error) {
      logger.error('Error getting leaderboard:', error);
      return {
        users: [],
        currentPage: 1,
        maxPage: 1,
        totalUsers: 0,
        lastUpdated: null
      };
    }
  }

  /**
   * Get user's rank on leaderboard
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} type - Leaderboard type ('total' or 'weekly')
   * @returns {object} User rank data
   */
  async getUserRank(userId, guildId, type = 'total') {
    try {
      const leaderboard = type === 'weekly' 
        ? this.weeklyLeaderboards.get(guildId)
        : this.leaderboards.get(guildId);

      if (!leaderboard) {
        return { rank: null, totalUsers: 0 };
      }

      const rank = leaderboard.users.findIndex(user => user.userId === userId);
      
      return {
        rank: rank >= 0 ? rank + 1 : null,
        totalUsers: leaderboard.totalUsers,
        position: rank >= 0 ? rank + 1 : null
      };

    } catch (error) {
      logger.error('Error getting user rank:', error);
      return { rank: null, totalUsers: 0 };
    }
  }

  /**
   * Create leaderboard embed
   * @param {object} leaderboardData - Leaderboard data
   * @param {Guild} guild - Discord guild
   * @param {string} type - Leaderboard type
   * @returns {EmbedBuilder} Discord embed
   */
  createLeaderboardEmbed(leaderboardData, guild, type = 'total') {
    try {
      const title = type === 'weekly' 
        ? `🏆 Weekly Leaderboard - ${guild.name}`
        : `🏆 Leaderboard - ${guild.name}`;

      const fields = [];

      // Add top users
      if (leaderboardData.users.length > 0) {
        const topUsers = leaderboardData.users.slice(0, 10);
        const leaderboardText = topUsers.map((user, index) => {
          const rank = index + 1;
          const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `**${rank}.**`;
          return `${medal} <@${user.userId}> - Level **${user.level}** (${user.xp.toLocaleString()} XP)`;
        }).join('\n');

        fields.push({
          name: 'Top Users',
          value: leaderboardText,
          inline: false
        });
      } else {
        fields.push({
          name: 'Top Users',
          value: 'No users found on the leaderboard.',
          inline: false
        });
      }

      // Add statistics
      const statsText = `**Total Users:** ${leaderboardData.totalUsers}\n**Last Updated:** ${formatTimestamp(leaderboardData.lastUpdated)}`;
      
      if (type === 'weekly' && leaderboardData.weekStart) {
        statsText += `\n**Week Started:** ${formatTimestamp(leaderboardData.weekStart)}`;
      }

      fields.push({
        name: 'Statistics',
        value: statsText,
        inline: false
      });

      return buildEmbed({
        type: 'info',
        title,
        thumbnail: { url: guild.iconURL() },
        fields,
        timestamp: true,
        footer: { text: `Page ${leaderboardData.currentPage}/${leaderboardData.maxPage}` }
      });

    } catch (error) {
      logger.error('Error creating leaderboard embed:', error);
      return buildEmbed({
        type: 'error',
        title: 'Error',
        description: 'Failed to create leaderboard embed.'
      });
    }
  }

  /**
   * Create user rank embed
   * @param {object} rankData - User rank data
   * @param {User} user - Discord user
   * @param {Guild} guild - Discord guild
   * @param {string} type - Leaderboard type
   * @returns {EmbedBuilder} Discord embed
   */
  createUserRankEmbed(rankData, user, guild, type = 'total') {
    try {
      const title = type === 'weekly' 
        ? `🏆 Weekly Rank - ${user.tag}`
        : `🏆 Rank - ${user.tag}`;

      let rankText = '';
      if (rankData.rank) {
        const medal = rankData.rank === 1 ? '🥇' : rankData.rank === 2 ? '🥈' : rankData.rank === 3 ? '🥉' : `#${rankData.rank}`;
        rankText = `**Current Rank:** ${medal}`;
      } else {
        rankText = '**Current Rank:** Not ranked';
      }

      const fields = [
        {
          name: 'Ranking',
          value: rankText,
          inline: true
        },
        {
          name: 'Total Users',
          value: rankData.totalUsers.toString(),
          inline: true
        }
      ];

      if (rankData.rank) {
        const percentile = Math.round((1 - rankData.rank / rankData.totalUsers) * 100);
        fields.push({
          name: 'Percentile',
          value: `Top ${percentile}%`,
          inline: true
        });
      }

      return buildEmbed({
        type: 'info',
        title,
        thumbnail: { url: user.displayAvatarURL() },
        fields,
        timestamp: true
      });

    } catch (error) {
      logger.error('Error creating user rank embed:', error);
      return buildEmbed({
        type: 'error',
        title: 'Error',
        description: 'Failed to create rank embed.'
      });
    }
  }

  /**
   * Award weekly rewards
   * @param {string} guildId - Guild ID
   */
  async awardWeeklyRewards(guildId) {
    try {
      if (!this.config.rewardTopUsers?.enabled) return;

      const weeklyLeaderboard = this.weeklyLeaderboards.get(guildId);
      if (!weeklyLeaderboard) return;

      const client = getService('bot').getClient();
      const guild = await client.guilds.fetch(guildId).catch(() => null);
      if (!guild) return;

      const rewardedUsers = [];

      for (const position of this.config.rewardTopUsers.positions) {
        const user = weeklyLeaderboard.users[position - 1];
        if (!user) continue;

        try {
          const member = await guild.members.fetch(user.userId).catch(() => null);
          if (!member) continue;

          const reward = this.config.rewardTopUsers.rewards[position];
          
          // Award XP
          if (reward.xp > 0) {
            const levelsService = getService('levelsService');
            await levelsService.addXP(user.userId, guildId, reward.xp, 'weekly_reward', {
              position,
              weekStart: weeklyLeaderboard.weekStart
            });
          }

          // Award role
          if (reward.role) {
            const role = guild.roles.cache.get(reward.role);
            if (role && !member.roles.cache.has(reward.role)) {
              await member.roles.add(reward.role, 'Weekly leaderboard reward');
            }
          }

          rewardedUsers.push({
            userId: user.userId,
            position,
            rewards: reward
          });

          logger.info(`Awarded weekly reward to ${member.user.tag} for position ${position}`);

        } catch (error) {
          logger.error(`Error awarding weekly reward to user ${user.userId}:`, error);
        }
      }

      // Send rewards announcement
      if (rewardedUsers.length > 0) {
        await this.sendRewardsAnnouncement(guild, rewardedUsers);
      }

    } catch (error) {
      logger.error('Error awarding weekly rewards:', error);
    }
  }

  /**
   * Send rewards announcement
   * @param {Guild} guild - Discord guild
   * @param {Array} rewardedUsers - Array of rewarded users
   */
  async sendRewardsAnnouncement(guild, rewardedUsers) {
    try {
      const embed = buildEmbed({
        type: 'success',
        title: '🎉 Weekly Leaderboard Rewards',
        description: 'Congratulations to this week\'s top performers!',
        fields: rewardedUsers.map(user => ({
          name: `Position ${user.position}`,
          value: `<@${user.userId}> - ${user.rewards.xp} XP${user.rewards.role ? ` + <@&${user.rewards.role}>` : ''}`,
          inline: false
        })),
        timestamp: true
      });

      const channel = this.findAnnouncementChannel(guild);
      if (channel) {
        await channel.send({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error sending rewards announcement:', error);
    }
  }

  /**
   * Find suitable channel for announcements
   * @param {Guild} guild - Discord guild
   * @returns {TextChannel|null} Suitable channel
   */
  findAnnouncementChannel(guild) {
    // Try to find an announcements or general channel
    const channels = guild.channels.cache.filter(c => 
      c.isTextBased() && 
      c.permissionsFor(guild.members.me).has('SendMessages')
    );

    // Prefer channels with 'announcements', 'general', or 'chat' in the name
    const preferred = channels.find(c => 
      c.name.toLowerCase().includes('announcements') ||
      c.name.toLowerCase().includes('general') || 
      c.name.toLowerCase().includes('chat')
    );

    return preferred || channels.first();
  }

  /**
   * Reset weekly leaderboard
   */
  async resetWeeklyLeaderboard() {
    try {
      const guildIds = Array.from(this.weeklyLeaderboards.keys());
      
      // Award rewards before reset
      for (const guildId of guildIds) {
        await this.awardWeeklyRewards(guildId);
      }

      // Clear weekly leaderboards
      this.weeklyLeaderboards.clear();
      
      // Save to database
      const jsonStore = getService('jsonStore');
      await jsonStore.write('weekly_leaderboards', {});

      logger.info(`Weekly leaderboard reset completed for ${guildIds.length} guilds`);

    } catch (error) {
      logger.error('Error resetting weekly leaderboard:', error);
    }
  }

  /**
   * Get week start timestamp
   * @returns {number} Week start timestamp
   */
  getWeekStart() {
    const now = new Date();
    const dayOfWeek = now.getUTCDay();
    const daysUntilSunday = (7 - dayOfWeek) % 7;
    
    const weekStart = new Date(now);
    weekStart.setUTCDate(now.getUTCDate() + daysUntilSunday);
    weekStart.setUTCHours(this.config.resetHour, 0, 0, 0);
    
    return weekStart.getTime();
  }

  /**
   * Start update interval
   */
  startUpdateInterval() {
    setInterval(() => {
      this.updateAllLeaderboards();
    }, this.config.updateInterval);
  }

  /**
   * Update all leaderboards
   */
  async updateAllLeaderboards() {
    try {
      const guildIds = Array.from(this.leaderboards.keys());
      
      for (const guildId of guildIds) {
        await this.updateLeaderboard(guildId);
        await this.updateWeeklyLeaderboard(guildId);
      }

    } catch (error) {
      logger.error('Error updating all leaderboards:', error);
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
      this.resetWeeklyLeaderboard();
      this.startWeeklyResetTimer(); // Schedule next reset
    }, timeUntilReset);

    logger.info(`Weekly leaderboard reset scheduled for: ${nextReset.toISOString()}`);
  }

  /**
   * Save leaderboard to database
   * @param {string} guildId - Guild ID
   * @param {object} leaderboard - Leaderboard data
   */
  async saveLeaderboard(guildId, leaderboard) {
    try {
      const jsonStore = getService('jsonStore');
      const leaderboards = await jsonStore.read('leaderboards', {});
      leaderboards[guildId] = leaderboard;
      await jsonStore.write('leaderboards', leaderboards);
    } catch (error) {
      logger.error('Error saving leaderboard:', error);
    }
  }

  /**
   * Save weekly leaderboard to database
   * @param {string} guildId - Guild ID
   * @param {object} weeklyLeaderboard - Weekly leaderboard data
   */
  async saveWeeklyLeaderboard(guildId, weeklyLeaderboard) {
    try {
      const jsonStore = getService('jsonStore');
      const weeklyLeaderboards = await jsonStore.read('weekly_leaderboards', {});
      weeklyLeaderboards[guildId] = weeklyLeaderboard;
      await jsonStore.write('weekly_leaderboards', weeklyLeaderboards);
    } catch (error) {
      logger.error('Error saving weekly leaderboard:', error);
    }
  }

  /**
   * Get leaderboard statistics
   * @returns {object} Statistics
   */
  getStatistics() {
    return {
      totalLeaderboards: this.leaderboards.size,
      weeklyLeaderboards: this.weeklyLeaderboards.size,
      config: this.config
    };
  }
}

module.exports = { LeaderboardService };
