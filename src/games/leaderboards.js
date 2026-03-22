/**
 * =============================================================================
 *  Leaderboard Manager
 *  Global and server-based leaderboards with rankings and rewards
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class LeaderboardManager {
  constructor() {
    this.leaderboards = new Map(); // leaderboardId -> leaderboard data
    this.entries = new Map(); // leaderboardId -> entries
    this.rankings = new Map(); // leaderboardId -> sorted rankings
    this.config = {
      enabled: true,
      maxEntriesPerLeaderboard: 1000,
      updateInterval: 60000, // 1 minute
      resetInterval: 86400000, // 24 hours
      rewardTopN: 10,
      cacheTimeout: 300000 // 5 minutes
    };
  }

  /**
   * Initialize leaderboard manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load leaderboards
      await this.loadLeaderboards();
      
      // Load entries
      await this.loadEntries();
      
      // Load rankings
      await this.loadRankings();
      
      // Setup default leaderboards
      this.setupDefaultLeaderboards();
      
      // Setup leaderboard intervals
      this.setupLeaderboardIntervals();
      
      // Calculate initial rankings
      await this.calculateAllRankings();
      
      logger.info('Leaderboard manager initialized');
    } catch (error) {
      logger.error('Failed to initialize leaderboard manager:', error);
      throw error;
    }
  }

  /**
   * Load leaderboard configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('leaderboard_manager_config', {
        enabled: true,
        maxEntriesPerLeaderboard: 1000,
        updateInterval: 60000,
        resetInterval: 86400000,
        rewardTopN: 10,
        cacheTimeout: 300000,
        features: {
          global: true,
          server: true,
          weekly: true,
          monthly: true,
          allTime: true,
          rewards: true
        },
        leaderboards: {
          coins: true,
          xp: true,
          games: true,
          achievements: true,
          quests: true,
          social: true
        },
        rewards: {
          coins: true,
          xp: true,
          items: true,
          titles: true,
          badges: true
        },
        filters: {
          minEntries: 5,
          excludeBots: true,
          excludeInactive: true,
          inactiveDays: 30
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Leaderboard manager configuration loaded');
    } catch (error) {
      logger.error('Error loading leaderboard manager configuration:', error);
    }
  }

  /**
   * Load leaderboards
   */
  async loadLeaderboards() {
    try {
      const jsonStore = getService('jsonStore');
      const leaderboards = await jsonStore.read('leaderboard_manager_leaderboards', {});
      
      for (const [leaderboardId, leaderboardData] of Object.entries(leaderboards)) {
        this.leaderboards.set(leaderboardId, leaderboardData);
      }
      
      logger.debug(`Loaded ${this.leaderboards.size} leaderboards`);
    } catch (error) {
      logger.error('Error loading leaderboards:', error);
    }
  }

  /**
   * Load entries
   */
  async loadEntries() {
    try {
      const jsonStore = getService('jsonStore');
      const entries = await jsonStore.read('leaderboard_entries', {});
      
      for (const [leaderboardId, entryData] of Object.entries(entries)) {
        this.entries.set(leaderboardId, entryData);
      }
      
      logger.debug(`Loaded entries for ${this.entries.size} leaderboards`);
    } catch (error) {
      logger.error('Error loading leaderboard entries:', error);
    }
  }

  /**
   * Load rankings
   */
  async loadRankings() {
    try {
      const jsonStore = getService('jsonStore');
      const rankings = await jsonStore.read('leaderboard_rankings', {});
      
      for (const [leaderboardId, rankingData] of Object.entries(rankings)) {
        this.rankings.set(leaderboardId, rankingData);
      }
      
      logger.debug(`Loaded rankings for ${this.rankings.size} leaderboards`);
    } catch (error) {
      logger.error('Error loading leaderboard rankings:', error);
    }
  }

  /**
   * Setup default leaderboards
   */
  setupDefaultLeaderboards() {
    // Global leaderboards
    this.addLeaderboard('global_coins', {
      name: 'Global Coins',
      description: 'Top coin earners across all servers',
      type: 'global',
      category: 'economy',
      metric: 'coins',
      period: 'allTime',
      sortOrder: 'desc',
      resetSchedule: null,
      rewards: {
        1: { coins: 10000, xp: 5000, title: 'Coin King' },
        2: { coins: 5000, xp: 2500, title: 'Coin Prince' },
        3: { coins: 2500, xp: 1250, title: 'Coin Duke' },
        4: { coins: 1000, xp: 500 },
        5: { coins: 500, xp: 250 },
        10: { coins: 100, xp: 50 }
      }
    });

    this.addLeaderboard('global_xp', {
      name: 'Global XP',
      description: 'Top XP earners across all servers',
      type: 'global',
      category: 'games',
      metric: 'xp',
      period: 'allTime',
      sortOrder: 'desc',
      resetSchedule: null,
      rewards: {
        1: { coins: 5000, xp: 10000, title: 'XP Master' },
        2: { coins: 2500, xp: 5000, title: 'XP Expert' },
        3: { coins: 1250, xp: 2500, title: 'XP Adept' },
        4: { coins: 500, xp: 1000 },
        5: { coins: 250, xp: 500 },
        10: { coins: 50, xp: 100 }
      }
    });

    this.addLeaderboard('global_games', {
      name: 'Global Games',
      description: 'Most games played across all servers',
      type: 'global',
      category: 'games',
      metric: 'gamesPlayed',
      period: 'allTime',
      sortOrder: 'desc',
      resetSchedule: null,
      rewards: {
        1: { coins: 3000, xp: 3000, title: 'Game Master' },
        2: { coins: 1500, xp: 1500, title: 'Game Expert' },
        3: { coins: 750, xp: 750, title: 'Game Enthusiast' },
        4: { coins: 300, xp: 300 },
        5: { coins: 150, xp: 150 },
        10: { coins: 30, xp: 30 }
      }
    });

    // Weekly leaderboards
    this.addLeaderboard('weekly_coins', {
      name: 'Weekly Coins',
      description: 'Top coin earners this week',
      type: 'global',
      category: 'economy',
      metric: 'coins',
      period: 'weekly',
      sortOrder: 'desc',
      resetSchedule: 'weekly',
      rewards: {
        1: { coins: 2000, xp: 1000 },
        2: { coins: 1000, xp: 500 },
        3: { coins: 500, xp: 250 },
        4: { coins: 200, xp: 100 },
        5: { coins: 100, xp: 50 }
      }
    });

    this.addLeaderboard('weekly_games', {
      name: 'Weekly Games',
      description: 'Most games played this week',
      type: 'global',
      category: 'games',
      metric: 'gamesPlayed',
      period: 'weekly',
      sortOrder: 'desc',
      resetSchedule: 'weekly',
      rewards: {
        1: { coins: 1500, xp: 1500 },
        2: { coins: 750, xp: 750 },
        3: { coins: 375, xp: 375 },
        4: { coins: 150, xp: 150 },
        5: { coins: 75, xp: 75 }
      }
    });

    // Server leaderboards
    this.addLeaderboard('server_coins', {
      name: 'Server Coins',
      description: 'Top coin earners in this server',
      type: 'server',
      category: 'economy',
      metric: 'coins',
      period: 'allTime',
      sortOrder: 'desc',
      resetSchedule: null,
      rewards: {
        1: { coins: 1000, xp: 500 },
        2: { coins: 500, xp: 250 },
        3: { coins: 250, xp: 125 },
        4: { coins: 100, xp: 50 },
        5: { coins: 50, xp: 25 }
      }
    });

    this.addLeaderboard('server_xp', {
      name: 'Server XP',
      description: 'Top XP earners in this server',
      type: 'server',
      category: 'games',
      metric: 'xp',
      period: 'allTime',
      sortOrder: 'desc',
      resetSchedule: null,
      rewards: {
        1: { coins: 500, xp: 1000 },
        2: { coins: 250, xp: 500 },
        3: { coins: 125, xp: 250 },
        4: { coins: 50, xp: 100 },
        5: { coins: 25, xp: 50 }
      }
    });

    logger.debug('Setup default leaderboards');
  }

  /**
   * Setup leaderboard intervals
   */
  setupLeaderboardIntervals() {
    // Update leaderboards
    setInterval(() => {
      this.updateLeaderboards();
    }, this.config.updateInterval);

    // Reset periodic leaderboards
    setInterval(() => {
      this.checkAndResetLeaderboards();
    }, this.config.resetInterval);

    // Save rankings
    setInterval(() => {
      this.saveRankings();
    }, 300000); // Every 5 minutes
  }

  /**
   * Add leaderboard
   * @param {string} leaderboardId - Leaderboard ID
   * @param {object} leaderboard - Leaderboard data
   */
  addLeaderboard(leaderboardId, leaderboard) {
    try {
      const leaderboardData = {
        id: leaderboardId,
        name: leaderboard.name,
        description: leaderboard.description,
        type: leaderboard.type,
        category: leaderboard.category,
        metric: leaderboard.metric,
        period: leaderboard.period,
        sortOrder: leaderboard.sortOrder,
        resetSchedule: leaderboard.resetSchedule,
        rewards: leaderboard.rewards || {},
        created: Date.now,
        active: true
      };

      this.leaderboards.set(leaderboardId, leaderboardData);
      
      // Initialize entries for this leaderboard
      if (!this.entries.has(leaderboardId)) {
        this.entries.set(leaderboardId, new Map());
      }

      logger.info(`Added leaderboard: ${leaderboardId}`);

    } catch (error) {
      logger.error('Error adding leaderboard:', error);
    }
  }

  /**
   * Update leaderboards
   */
  async updateLeaderboards() {
    try {
      // This would update leaderboard data from various sources
      // In a real implementation, this would pull from game stats, economy, etc.
      logger.debug('Leaderboard update completed');
    } catch (error) {
      logger.error('Error updating leaderboards:', error);
    }
  }

  /**
   * Update leaderboard entry
   * @param {string} leaderboardId - Leaderboard ID
   * @param {string} userId - User ID
   * @param {string} serverId - Server ID (for server leaderboards)
   * @param {number} value - Value to update
   */
  async updateEntry(leaderboardId, userId, serverId = null, value) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      if (!leaderboard) return;

      const entries = this.entries.get(leaderboardId);
      
      // Create entry key based on leaderboard type
      const entryKey = leaderboard.type === 'server' ? `${userId}:${serverId}` : userId;
      
      // Get or create entry
      let entry = entries.get(entryKey);
      if (!entry) {
        entry = {
          userId,
          serverId,
          value: 0,
          lastUpdated: Date.now,
          rank: null
        };
      }

      // Update value based on metric
      switch (leaderboard.metric) {
        case 'coins':
          entry.value = value;
          break;
        case 'xp':
          entry.value = value;
          break;
        case 'gamesPlayed':
          entry.value = (entry.value || 0) + 1;
          break;
        default:
          entry.value = value;
      }

      entry.lastUpdated = Date.now;
      entries.set(entryKey, entry);

      // Recalculate rankings for this leaderboard
      await this.calculateRankings(leaderboardId);

    } catch (error) {
      logger.error('Error updating leaderboard entry:', error);
    }
  }

  /**
   * Calculate rankings for leaderboard
   * @param {string} leaderboardId - Leaderboard ID
   */
  async calculateRankings(leaderboardId) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      if (!leaderboard) return;

      const entries = this.entries.get(leaderboardId);
      if (!entries) return;

      // Convert entries to array and sort
      const sortedEntries = Array.from(entries.values())
        .filter(entry => this.shouldIncludeEntry(entry))
        .sort((a, b) => {
          if (leaderboard.sortOrder === 'desc') {
            return b.value - a.value;
          } else {
            return a.value - b.value;
          }
        });

      // Apply rankings
      const rankings = sortedEntries.map((entry, index) => ({
        ...entry,
        rank: index + 1,
        rankChange: this.calculateRankChange(leaderboardId, entry.userId, index + 1)
      }));

      // Store rankings
      this.rankings.set(leaderboardId, {
        entries: rankings,
        lastUpdated: Date.now,
        totalEntries: rankings.length
      });

      // Limit entries
      if (rankings.length > this.config.maxEntriesPerLeaderboard) {
        const excessEntries = rankings.slice(this.config.maxEntriesPerLeaderboard);
        for (const entry of excessEntries) {
          const entryKey = leaderboard.type === 'server' ? 
            `${entry.userId}:${entry.serverId}` : entry.userId;
          entries.delete(entryKey);
        }
      }

    } catch (error) {
      logger.error('Error calculating rankings:', error);
    }
  }

  /**
   * Calculate all rankings
   */
  async calculateAllRankings() {
    try {
      for (const leaderboardId of this.leaderboards.keys()) {
        await this.calculateRankings(leaderboardId);
      }
      logger.debug('All leaderboard rankings calculated');
    } catch (error) {
      logger.error('Error calculating all rankings:', error);
    }
  }

  /**
   * Check if entry should be included
   * @param {object} entry - Entry data
   * @returns {boolean} Should include
   */
  shouldIncludeEntry(entry) {
    // Check if entry is recent enough
    if (this.config.filters.excludeInactive) {
      const cutoffTime = Date.now() - (this.config.filters.excludeInactiveDays * 24 * 60 * 60 * 1000);
      if (entry.lastUpdated < cutoffTime) {
        return false;
      }
    }

    return true;
  }

  /**
   * Calculate rank change
   * @param {string} leaderboardId - Leaderboard ID
   * @param {string} userId - User ID
   * @param {number} newRank - New rank
   * @returns {number} Rank change
   */
  calculateRankChange(leaderboardId, userId, newRank) {
    try {
      const previousRankings = this.rankings.get(leaderboardId);
      if (!previousRankings) return 0;

      const previousEntry = previousRankings.entries.find(entry => entry.userId === userId);
      if (!previousEntry) return 0;

      return previousEntry.rank - newRank;
    } catch (error) {
      return 0;
    }
  }

  /**
   * Get leaderboard rankings
   * @param {string} leaderboardId - Leaderboard ID
   * @param {string} serverId - Server ID (for server leaderboards)
   * @param {number} limit - Limit results
   * @returns {Array} Rankings
   */
  getRankings(leaderboardId, serverId = null, limit = 100) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      if (!leaderboard) return [];

      const rankings = this.rankings.get(leaderboardId);
      if (!rankings) return [];

      let filteredEntries = rankings.entries;

      // Filter by server for server leaderboards
      if (leaderboard.type === 'server' && serverId) {
        filteredEntries = rankings.entries.filter(entry => entry.serverId === serverId);
      }

      // Apply limit
      return filteredEntries.slice(0, limit);

    } catch (error) {
      logger.error('Error getting rankings:', error);
      return [];
    }
  }

  /**
   * Get user rank
   * @param {string} leaderboardId - Leaderboard ID
   * @param {string} userId - User ID
   * @param {string} serverId - Server ID (for server leaderboards)
   * @returns {object|null} User rank data
   */
  getUserRank(leaderboardId, userId, serverId = null) {
    try {
      const rankings = this.getRankings(leaderboardId, serverId);
      
      return rankings.find(entry => entry.userId === userId) || null;

    } catch (error) {
      logger.error('Error getting user rank:', error);
      return null;
    }
  }

  /**
   * Get top N users
   * @param {string} leaderboardId - Leaderboard ID
   * @param {number} n - Number of top users
   * @param {string} serverId - Server ID (optional)
   * @returns {Array} Top users
   */
  getTopUsers(leaderboardId, n = 10, serverId = null) {
    return this.getRankings(leaderboardId, serverId, n);
  }

  /**
   * Check and reset leaderboards
   */
  async checkAndResetLeaderboards() {
    try {
      const now = new Date();
      
      for (const [leaderboardId, leaderboard] of this.leaderboards.entries()) {
        if (this.shouldResetLeaderboard(leaderboard, now)) {
          await this.resetLeaderboard(leaderboardId);
        }
      }
    } catch (error) {
      logger.error('Error checking leaderboard resets:', error);
    }
  }

  /**
   * Check if leaderboard should be reset
   * @param {object} leaderboard - Leaderboard data
   * @param {Date} now - Current date
   * @returns {boolean} Should reset
   */
  shouldResetLeaderboard(leaderboard, now) {
    if (!leaderboard.resetSchedule) return false;

    switch (leaderboard.resetSchedule) {
      case 'daily':
        return now.getHours() === 0 && now.getMinutes() === 0;
      case 'weekly':
        return now.getDay() === 1 && now.getHours() === 0 && now.getMinutes() === 0; // Monday
      case 'monthly':
        return now.getDate() === 1 && now.getHours() === 0 && now.getMinutes() === 0;
      default:
        return false;
    }
  }

  /**
   * Reset leaderboard
   * @param {string} leaderboardId - Leaderboard ID
   */
  async resetLeaderboard(leaderboardId) {
    try {
      // Distribute rewards before reset
      await this.distributeRewards(leaderboardId);

      // Clear entries
      this.entries.set(leaderboardId, new Map());

      // Clear rankings
      this.rankings.delete(leaderboardId);

      logger.info(`Reset leaderboard: ${leaderboardId}`);

    } catch (error) {
      logger.error('Error resetting leaderboard:', error);
    }
  }

  /**
   * Distribute rewards for leaderboard
   * @param {string} leaderboardId - Leaderboard ID
   */
  async distributeRewards(leaderboardId) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      if (!leaderboard || !leaderboard.rewards) return;

      const rankings = this.rankings.get(leaderboardId);
      if (!rankings) return;

      const economyManager = getService('economyManager');
      
      // Distribute rewards to top N users
      for (let rank = 1; rank <= this.config.rewardTopN; rank++) {
        const reward = leaderboard.rewards[rank];
        if (!reward) break;

        const entry = rankings.entries.find(e => e.rank === rank);
        if (!entry) continue;

        // Apply coin rewards
        if (reward.coins) {
          await economyManager.addCoins(
            entry.userId, 
            reward.coins, 
            `leaderboard_reward:${leaderboardId}:rank_${rank}`
          );
        }

        // Apply XP rewards
        if (reward.xp) {
          // Add XP logic here
          logger.debug(`Added ${reward.xp} XP to user ${entry.userId} for leaderboard ${leaderboardId}`);
        }

        // Apply title rewards
        if (reward.title) {
          await this.grantTitle(entry.userId, reward.title);
        }

        logger.info(`Distributed leaderboard reward to user ${entry.userId}: rank ${rank}, leaderboard ${leaderboardId}`);
      }

    } catch (error) {
      logger.error('Error distributing rewards:', error);
    }
  }

  /**
   * Grant title to user
   * @param {string} userId - User ID
   * @param {string} title - Title to grant
   */
  async grantTitle(userId, title) {
    try {
      // This would integrate with user profile system
      logger.info(`Granted title "${title}" to user ${userId}`);
    } catch (error) {
      logger.error('Error granting title:', error);
    }
  }

  /**
   * Get leaderboard statistics
   * @param {string} leaderboardId - Leaderboard ID
   * @returns {object} Statistics
   */
  getLeaderboardStatistics(leaderboardId) {
    try {
      const rankings = this.rankings.get(leaderboardId);
      if (!rankings) return null;

      const entries = rankings.entries;
      
      const stats = {
        totalEntries: entries.length,
        averageValue: 0,
        topValue: 0,
        bottomValue: 0,
        lastUpdated: rankings.lastUpdated
      };

      if (entries.length > 0) {
        const values = entries.map(entry => entry.value);
        stats.averageValue = values.reduce((sum, val) => sum + val, 0) / values.length;
        stats.topValue = Math.max(...values);
        stats.bottomValue = Math.min(...values);
      }

      return stats;

    } catch (error) {
      logger.error('Error getting leaderboard statistics:', error);
      return null;
    }
  }

  /**
   * Save rankings
   */
  async saveRankings() {
    try {
      const jsonStore = getService('jsonStore');
      const allRankings = {};
      
      for (const [leaderboardId, rankingData] of this.rankings.entries()) {
        allRankings[leaderboardId] = rankingData;
      }
      
      await jsonStore.write('leaderboard_rankings', allRankings);
    } catch (error) {
      logger.error('Error saving rankings:', error);
    }
  }

  /**
   * Get leaderboard manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalEntries = Array.from(this.entries.values())
      .reduce((sum, entries) => sum + entries.size, 0);

    const totalRankings = Array.from(this.rankings.values())
      .reduce((sum, rankings) => sum + (rankings.entries?.length || 0), 0);

    return {
      totalLeaderboards: this.leaderboards.size,
      totalEntries,
      totalRankings,
      averageEntriesPerLeaderboard: this.leaderboards.size > 0 ? 
        totalEntries / this.leaderboards.size : 0,
      config: this.config
    };
  }
}

module.exports = { LeaderboardManager };
