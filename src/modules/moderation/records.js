/**
 * =============================================================================
 *  Records Service
 *  Manages user moderation records and statistics
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { TIME } = require('../../shared/constants');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class RecordsService {
  constructor() {
    this.cache = getService('cache');
    this.cacheTimeout = 300000; // 5 minutes
  }

  /**
   * Initialize records service
   */
  async initialize() {
    try {
      logger.info('Records service initialized');
    } catch (error) {
      logger.error('Failed to initialize records service:', error);
      throw error;
    }
  }

  /**
   * Add offense to user record
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {object} offense - Offense details
   */
  async addOffense(userId, guildId, offense) {
    try {
      const jsonStore = getService('jsonStore');
      const records = await jsonStore.read(`user_records_${guildId}`, {});

      if (!records[userId]) {
        records[userId] = {
          userId,
          guildId,
          offenses: [],
          points: 0,
          createdAt: Date.now(),
          updatedAt: Date.now()
        };
      }

      const userRecord = records[userId];
      const offenseEntry = {
        id: this.generateOffenseId(),
        ...offense,
        timestamp: offense.timestamp || Date.now(),
        active: true
      };

      userRecord.offenses.push(offenseEntry);
      userRecord.updatedAt = Date.now();

      // Update points
      userRecord.points = await this.calculateUserPoints(userId, guildId);

      // Keep only last 100 offenses
      if (userRecord.offenses.length > 100) {
        userRecord.offenses = userRecord.offenses.slice(-100);
      }

      await jsonStore.write(`user_records_${guildId}`, records);

      // Clear cache
      this.cache.delete(`user_record_${userId}_${guildId}`);

      logger.info(`Added offense to user ${userId} record in guild ${guildId}`);

      return offenseEntry;

    } catch (error) {
      logger.error('Error adding offense:', error);
      throw error;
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
      const cacheKey = `user_record_${userId}_${guildId}`;
      
      // Check cache first
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const jsonStore = getService('jsonStore');
      const records = await jsonStore.read(`user_records_${guildId}`, {});
      const record = records[userId] || this.createEmptyRecord(userId, guildId);

      // Cache the result
      this.cache.set(cacheKey, record, this.cacheTimeout);

      return record;

    } catch (error) {
      logger.error('Error getting user record:', error);
      return this.createEmptyRecord(userId, guildId);
    }
  }

  /**
   * Create empty user record
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} Empty record
   */
  createEmptyRecord(userId, guildId) {
    return {
      userId,
      guildId,
      offenses: [],
      points: 0,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
  }

  /**
   * Calculate user's total points
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {number} Total points
   */
  async calculateUserPoints(userId, guildId) {
    try {
      const record = await this.getUserRecord(userId, guildId);
      const cutoffTime = Date.now() - (30 * TIME.DAY); // 30 day cutoff
      
      const recentOffenses = record.offenses.filter(o => 
        o.timestamp > cutoffTime && o.active
      );

      let totalPoints = 0;
      for (const offense of recentOffenses) {
        totalPoints += offense.points || 1;
      }

      return totalPoints;

    } catch (error) {
      logger.error('Error calculating user points:', error);
      return 0;
    }
  }

  /**
   * Remove offense from user record
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} offenseId - Offense ID
   */
  async removeOffense(userId, guildId, offenseId) {
    try {
      const jsonStore = getService('jsonStore');
      const records = await jsonStore.read(`user_records_${guildId}`, {});

      if (!records[userId]) return false;

      const userRecord = records[userId];
      const offenseIndex = userRecord.offenses.findIndex(o => o.id === offenseId);

      if (offenseIndex === -1) return false;

      // Mark offense as inactive instead of removing
      userRecord.offenses[offenseIndex].active = false;
      userRecord.updatedAt = Date.now();

      // Recalculate points
      userRecord.points = await this.calculateUserPoints(userId, guildId);

      await jsonStore.write(`user_records_${guildId}`, records);

      // Clear cache
      this.cache.delete(`user_record_${userId}_${guildId}`);

      logger.info(`Removed offense ${offenseId} from user ${userId} record`);

      return true;

    } catch (error) {
      logger.error('Error removing offense:', error);
      return false;
    }
  }

  /**
   * Clear user record
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   */
  async clearUserRecord(userId, guildId) {
    try {
      const jsonStore = getService('jsonStore');
      const records = await jsonStore.read(`user_records_${guildId}`, {});

      if (records[userId]) {
        delete records[userId];
        await jsonStore.write(`user_records_${guildId}`, records);

        // Clear cache
        this.cache.delete(`user_record_${userId}_${guildId}`);

        logger.info(`Cleared record for user ${userId} in guild ${guildId}`);
      }

    } catch (error) {
      logger.error('Error clearing user record:', error);
    }
  }

  /**
   * Get top offenders in guild
   * @param {string} guildId - Guild ID
   * @param {number} limit - Number of users to return
   * @returns {Array} Array of top offenders
   */
  async getTopOffenders(guildId, limit = 10) {
    try {
      const jsonStore = getService('jsonStore');
      const records = await jsonStore.read(`user_records_${guildId}`, {});

      const usersWithPoints = [];

      for (const [userId, record] of Object.entries(records)) {
        const points = await this.calculateUserPoints(userId, guildId);
        if (points > 0) {
          usersWithPoints.push({
            userId,
            points,
            offenses: record.offenses.filter(o => o.active).length,
            lastOffense: Math.max(...record.offenses.map(o => o.timestamp))
          });
        }
      }

      // Sort by points (descending)
      usersWithPoints.sort((a, b) => b.points - a.points);

      return usersWithPoints.slice(0, limit);

    } catch (error) {
      logger.error('Error getting top offenders:', error);
      return [];
    }
  }

  /**
   * Get guild statistics
   * @param {string} guildId - Guild ID
   * @returns {object} Guild statistics
   */
  async getGuildStatistics(guildId) {
    try {
      const jsonStore = getService('jsonStore');
      const records = await jsonStore.read(`user_records_${guildId}`, {});

      let totalOffenses = 0;
      let todayOffenses = 0;
      let weeklyOffenses = 0;
      let activeUsers = 0;
      const offenseTypes = {};

      const now = Date.now();
      const todayStart = new Date().setHours(0, 0, 0, 0);
      const weekStart = now - (7 * TIME.DAY);

      for (const record of Object.values(records)) {
        const activeOffenses = record.offenses.filter(o => o.active);
        
        if (activeOffenses.length > 0) {
          activeUsers++;
        }

        for (const offense of activeOffenses) {
          totalOffenses++;
          
          if (offense.timestamp > todayStart) {
            todayOffenses++;
          }
          
          if (offense.timestamp > weekStart) {
            weeklyOffenses++;
          }

          const type = offense.type || 'unknown';
          offenseTypes[type] = (offenseTypes[type] || 0) + 1;
        }
      }

      return {
        totalOffenses,
        todayOffenses,
        weeklyOffenses,
        activeUsers,
        offenseTypes
      };

    } catch (error) {
      logger.error('Error getting guild statistics:', error);
      return {
        totalOffenses: 0,
        todayOffenses: 0,
        weeklyOffenses: 0,
        activeUsers: 0,
        offenseTypes: {}
      };
    }
  }

  /**
   * Generate offense ID
   * @returns {string} Unique offense ID
   */
  generateOffenseId() {
    return `off_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Create user record embed
   * @param {object} record - User record
   * @param {User} user - Discord user
   * @returns {EmbedBuilder} Discord embed
   */
  createRecordEmbed(record, user) {
    const activeOffenses = record.offenses.filter(o => o.active);
    const recentOffenses = activeOffenses.slice(-10).reverse(); // Last 10 offenses

    const fields = [
      {
        name: 'Total Points',
        value: record.points.toString(),
        inline: true
      },
      {
        name: 'Active Offenses',
        value: activeOffenses.length.toString(),
        inline: true
      },
      {
        name: 'Record Created',
        value: formatTimestamp(record.createdAt),
        inline: true
      }
    ];

    if (recentOffenses.length > 0) {
      const offensesList = recentOffenses.map(offense => {
        const date = formatTimestamp(offense.timestamp, 'short');
        const type = offense.type || 'Unknown';
        const points = offense.points || 1;
        return `• ${date} - ${type} (${points} pts)`;
      }).join('\n');

      fields.push({
        name: 'Recent Offenses',
        value: offensesList,
        inline: false
      });
    }

    return buildEmbed({
      type: record.points > 5 ? 'error' : record.points > 2 ? 'warning' : 'info',
      title: `Moderation Record - ${user.tag}`,
      thumbnail: { url: user.displayAvatarURL() },
      fields,
      timestamp: true
    });
  }

  /**
   * Create guild statistics embed
   * @param {object} stats - Guild statistics
   * @param {Guild} guild - Discord guild
   * @returns {EmbedBuilder} Discord embed
   */
  createStatsEmbed(stats, guild) {
    const fields = [
      {
        name: 'Total Offenses',
        value: stats.totalOffenses.toString(),
        inline: true
      },
      {
        name: "Today's Offenses",
        value: stats.todayOffenses.toString(),
        inline: true
      },
      {
        name: 'Weekly Offenses',
        value: stats.weeklyOffenses.toString(),
        inline: true
      },
      {
        name: 'Active Users',
        value: stats.activeUsers.toString(),
        inline: true
      }
    ];

    if (Object.keys(stats.offenseTypes).length > 0) {
      const typesList = Object.entries(stats.offenseTypes)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([type, count]) => `• ${type}: ${count}`)
        .join('\n');

      fields.push({
        name: 'Top Offense Types',
        value: typesList,
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title: `Moderation Statistics - ${guild.name}`,
      thumbnail: { url: guild.iconURL() },
      fields,
      timestamp: true
    });
  }

  /**
   * Search user records
   * @param {string} guildId - Guild ID
   * @param {object} filters - Search filters
   * @returns {Array} Array of matching records
   */
  async searchRecords(guildId, filters = {}) {
    try {
      const jsonStore = getService('jsonStore');
      const records = await jsonStore.read(`user_records_${guildId}`, {});

      let results = Object.values(records);

      // Apply filters
      if (filters.minPoints) {
        results = results.filter(r => r.points >= filters.minPoints);
      }

      if (filters.maxPoints) {
        results = results.filter(r => r.points <= filters.maxPoints);
      }

      if (filters.offenseType) {
        results = results.filter(r => 
          r.offenses.some(o => o.type === filters.offenseType && o.active)
        );
      }

      if (filters.afterDate) {
        results = results.filter(r => 
          r.offenses.some(o => o.timestamp > filters.afterDate && o.active)
        );
      }

      if (filters.beforeDate) {
        results = results.filter(r => 
          r.offenses.some(o => o.timestamp < filters.beforeDate && o.active)
        );
      }

      // Sort by points (descending)
      results.sort((a, b) => b.points - a.points);

      return results;

    } catch (error) {
      logger.error('Error searching records:', error);
      return [];
    }
  }

  /**
   * Get service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      cacheTimeout: this.cacheTimeout
    };
  }
}

module.exports = { RecordsService };
