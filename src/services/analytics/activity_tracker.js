/**
 * =============================================================================
 *  Activity Tracker Service
 *  Tracks user activity for analytics and statistics
 * =============================================================================
 */

"use strict";

const { logger } = require('../../shared/logger');

class ActivityTracker {
  constructor() {
    this.initialized = false;
    this.activities = new Map();
  }

  /**
   * Initialize activity tracker
   */
  async initialize() {
    try {
      this.initialized = true;
      logger.info('Activity tracker service initialized');
    } catch (error) {
      logger.error('Failed to initialize activity tracker:', error);
      throw error;
    }
  }

  /**
   * Track message activity
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {string} guildId - Guild ID
   * @param {object} metadata - Additional metadata
   */
  async trackMessage(userId, channelId, guildId, metadata = {}) {
    if (!this.initialized) return;

    try {
      const key = `${guildId}:${userId}`;
      if (!this.activities.has(key)) {
        this.activities.set(key, {
          userId,
          guildId,
          messageCount: 0,
          lastActivity: Date.now(),
          metadata: {}
        });
      }

      const activity = this.activities.get(key);
      activity.messageCount++;
      activity.lastActivity = Date.now();
      activity.metadata = { ...activity.metadata, ...metadata };

      logger.debug(`Tracked message activity for user ${userId} in guild ${guildId}`);
    } catch (error) {
      logger.error('Error tracking message activity:', error);
    }
  }

  /**
   * Track general activity
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} type - Activity type
   * @param {object} metadata - Additional metadata
   */
  async trackActivity(userId, guildId, type, metadata = {}) {
    if (!this.initialized) return;

    try {
      const key = `${guildId}:${userId}`;
      if (!this.activities.has(key)) {
        this.activities.set(key, {
          userId,
          guildId,
          activities: [],
          lastActivity: Date.now()
        });
      }

      const activity = this.activities.get(key);
      if (!activity.activities) activity.activities = [];
      
      activity.activities.push({
        type,
        timestamp: Date.now(),
        metadata
      });

      activity.lastActivity = Date.now();

      // Keep only last 100 activities per user
      if (activity.activities.length > 100) {
        activity.activities = activity.activities.slice(-100);
      }

      logger.debug(`Tracked ${type} activity for user ${userId} in guild ${guildId}`);
    } catch (error) {
      logger.error('Error tracking activity:', error);
    }
  }

  /**
   * Get user activity
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object} User activity data
   */
  getUserActivity(userId, guildId) {
    const key = `${guildId}:${userId}`;
    return this.activities.get(key) || null;
  }

  /**
   * Get guild activity statistics
   * @param {string} guildId - Guild ID
   * @returns {object} Guild activity statistics
   */
  getGuildStats(guildId) {
    const guildActivities = Array.from(this.activities.values())
      .filter(activity => activity.guildId === guildId);

    return {
      totalUsers: guildActivities.length,
      totalMessages: guildActivities.reduce((sum, activity) => sum + (activity.messageCount || 0), 0),
      activeUsers: guildActivities.filter(activity => 
        Date.now() - activity.lastActivity < 24 * 60 * 60 * 1000 // Last 24 hours
      ).length
    };
  }

  /**
   * Clean up old activity data
   */
  cleanup() {
    const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days ago
    
    for (const [key, activity] of this.activities.entries()) {
      if (activity.lastActivity < cutoffTime) {
        this.activities.delete(key);
      }
    }

    logger.debug('Cleaned up old activity data');
  }

  /**
   * Destroy activity tracker
   */
  destroy() {
    this.activities.clear();
    this.initialized = false;
    logger.info('Activity tracker service destroyed');
  }
}

module.exports = { ActivityTracker };
