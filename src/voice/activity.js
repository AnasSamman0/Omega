/**
 * =============================================================================
 *  Activity Tracker
 *  Real-time engagement tracking with streaks, bonuses, and anti-abuse measures
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ActivityTracker {
  constructor() {
    this.activities = new Map(); // userId -> activity data
    this.engagement = new Map(); // userId -> engagement metrics
    this.streaks = new Map(); // userId -> streak data
    this.bonuses = new Map(); // userId -> bonus data
    this.antiAbuse = new Map(); // userId -> anti-abuse data
    this.config = {
      enabled: true,
      trackingInterval: 60000, // 1 minute
      maxActivityPerHour: 100,
      maxMessagesPerMinute: 10,
      maxReactionsPerMinute: 20,
      streakResetHours: 24,
      bonusMultiplier: 1.5,
      antiAbuseEnabled: true
    };
  }

  /**
   * Initialize activity tracker
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load activities
      await this.loadActivities();
      
      // Load engagement
      await this.loadEngagement();
      
      // Load streaks
      await this.loadStreaks();
      
      // Load bonuses
      await this.loadBonuses();
      
      // Load anti-abuse data
      await this.loadAntiAbuse();
      
      // Setup tracking intervals
      this.setupTrackingIntervals();
      
      // Clean up old data
      await this.cleanupOldData();
      
      logger.info('Activity tracker initialized');
    } catch (error) {
      logger.error('Failed to initialize activity tracker:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('activity_tracker_config', {
        enabled: true,
        trackingInterval: 60000,
        maxActivityPerHour: 100,
        maxMessagesPerMinute: 10,
        maxReactionsPerMinute: 20,
        streakResetHours: 24,
        bonusMultiplier: 1.5,
        antiAbuseEnabled: true,
        features: {
          tracking: true,
          engagement: true,
          streaks: true,
          bonuses: true,
          antiAbuse: true,
          analytics: true
        },
        tracking: {
          messages: true,
          reactions: true,
          voice: true,
          games: true,
          interactions: true
        },
        engagement: {
          scoring: true,
          levels: true,
          rewards: true,
          patterns: true,
          trends: true
        },
        streaks: {
          daily: true,
          weekly: true,
          monthly: true,
          bonuses: true,
          tracking: true
        },
        antiAbuse: {
          rateLimiting: true,
          patterns: true,
          detection: true,
          penalties: true,
          prevention: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Activity tracker configuration loaded');
    } catch (error) {
      logger.error('Error loading activity tracker configuration:', error);
    }
  }

  /**
   * Load activities
   */
  async loadActivities() {
    try {
      const jsonStore = getService('jsonStore');
      const activities = await jsonStore.read('user_activities', {});
      
      for (const [userId, activityData] of Object.entries(activities)) {
        this.activities.set(userId, activityData);
      }
      
      logger.debug(`Loaded activities for ${this.activities.size} users`);
    } catch (error) {
      logger.error('Error loading activities:', error);
    }
  }

  /**
   * Load engagement
   */
  async loadEngagement() {
    try {
      const jsonStore = getService('jsonStore');
      const engagement = await jsonStore.read('user_engagement', {});
      
      for (const [userId, engagementData] of Object.entries(engagement)) {
        this.engagement.set(userId, engagementData);
      }
      
      logger.debug(`Loaded engagement data for ${this.engagement.size} users`);
    } catch (error) {
      logger.error('Error loading engagement:', error);
    }
  }

  /**
   * Load streaks
   */
  async loadStreaks() {
    try {
      const jsonStore = getService('jsonStore');
      const streaks = await jsonStore.read('activity_streaks', {});
      
      for (const [userId, streakData] of Object.entries(streaks)) {
        this.streaks.set(userId, streakData);
      }
      
      logger.debug(`Loaded streaks for ${this.streaks.size} users`);
    } catch (error) {
      logger.error('Error loading streaks:', error);
    }
  }

  /**
   * Load bonuses
   */
  async loadBonuses() {
    try {
      const jsonStore = getService('jsonStore');
      const bonuses = await jsonStore.read('activity_bonuses', {});
      
      for (const [userId, bonusData] of Object.entries(bonuses)) {
        this.bonuses.set(userId, bonusData);
      }
      
      logger.debug(`Loaded bonuses for ${this.bonuses.size} users`);
    } catch (error) {
      logger.error('Error loading bonuses:', error);
    }
  }

  /**
   * Load anti-abuse data
   */
  async loadAntiAbuse() {
    try {
      const jsonStore = getService('jsonStore');
      const antiAbuse = await jsonStore.read('anti_abuse_data', {});
      
      for (const [userId, abuseData] of Object.entries(antiAbuse)) {
        this.antiAbuse.set(userId, abuseData);
      }
      
      logger.debug(`Loaded anti-abuse data for ${this.antiAbuse.size} users`);
    } catch (error) {
      logger.error('Error loading anti-abuse data:', error);
    }
  }

  /**
   * Setup tracking intervals
   */
  setupTrackingIntervals() {
    // Update activity metrics
    setInterval(() => {
      this.updateActivityMetrics();
    }, this.config.trackingInterval);

    // Update engagement scores
    setInterval(() => {
      this.updateEngagementScores();
    }, 300000); // Every 5 minutes

    // Check streaks
    setInterval(() => {
      this.checkStreaks();
    }, 3600000); // Every hour

    // Process bonuses
    setInterval(() => {
      this.processBonuses();
    }, 600000); // Every 10 minutes

    // Check for abuse patterns
    setInterval(() => {
      this.checkAbusePatterns();
    }, 300000); // Every 5 minutes

    // Clean up old data
    setInterval(() => {
      this.cleanupOldData();
    }, 3600000); // Every hour

    // Save data periodically
    setInterval(() => {
      this.saveActivityData();
    }, 600000); // Every 10 minutes
  }

  /**
   * Track message activity
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {string} serverId - Server ID
   * @param {object} messageData - Message data
   * @returns {object} Tracking result
   */
  async trackMessage(userId, channelId, serverId, messageData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Activity tracking disabled' };
      }

      // Check anti-abuse
      if (this.config.antiAbuseEnabled) {
        const abuseCheck = await this.checkMessageAbuse(userId, channelId, messageData);
        if (!abuseCheck.allowed) {
          return { success: false, error: abuseCheck.reason };
        }
      }

      // Get or create activity data
      let activity = this.activities.get(userId);
      if (!activity) {
        activity = await this.createActivityData(userId);
      }

      // Update message statistics
      const now = Date.now;
      const hourKey = this.getHourKey(now);
      
      if (!activity.messages[hourKey]) {
        activity.messages[hourKey] = {
          count: 0,
          characters: 0,
          words: 0,
          channels: new Set(),
          firstMessage: now,
          lastMessage: now
        };
      }

      const hourData = activity.messages[hourKey];
      hourData.count++;
      hourData.characters += messageData.content.length;
      hourData.words += messageData.content.split(/\s+/).length;
      hourData.channels.add(channelId);
      hourData.lastMessage = now;

      // Update daily statistics
      const dayKey = this.getDayKey(now);
      activity.daily[dayKey] = (activity.daily[dayKey] || 0) + 1;

      // Update total statistics
      activity.total.messages++;
      activity.total.characters += messageData.content.length;
      activity.total.words += messageData.content.split(/\s+/).length;
      activity.lastActivity = now;

      // Update engagement
      await this.updateEngagement(userId, 'message', 1, { channelId, serverId });

      // Check for achievements
      await this.checkMessageAchievements(userId, activity);

      // Save activity
      await this.saveActivity(userId, activity);

      return { success: true, totalMessages: activity.total.messages };

    } catch (error) {
      logger.error('Error tracking message:', error);
      return { success: false, error: 'Failed to track message' };
    }
  }

  /**
   * Track reaction activity
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {string} serverId - Server ID
   * @param {object} reactionData - Reaction data
   * @returns {object} Tracking result
   */
  async trackReaction(userId, channelId, serverId, reactionData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Activity tracking disabled' };
      }

      // Check anti-abuse
      if (this.config.antiAbuseEnabled) {
        const abuseCheck = await this.checkReactionAbuse(userId, channelId, reactionData);
        if (!abuseCheck.allowed) {
          return { success: false, error: abuseCheck.reason };
        }
      }

      // Get or create activity data
      let activity = this.activities.get(userId);
      if (!activity) {
        activity = await this.createActivityData(userId);
      }

      // Update reaction statistics
      const now = Date.now;
      const hourKey = this.getHourKey(now);
      
      if (!activity.reactions[hourKey]) {
        activity.reactions[hourKey] = {
          count: 0,
          types: new Map(),
          channels: new Set(),
          firstReaction: now,
          lastReaction: now
        };
      }

      const hourData = activity.reactions[hourKey];
      hourData.count++;
      hourData.channels.add(channelId);
      hourData.lastReaction = now;

      // Track reaction types
      const reactionType = reactionData.emoji.name;
      hourData.types.set(reactionType, (hourData.types.get(reactionType) || 0) + 1);

      // Update total statistics
      activity.total.reactions++;
      activity.lastActivity = now;

      // Update engagement
      await this.updateEngagement(userId, 'reaction', 1, { channelId, serverId, emoji: reactionData.emoji.name });

      // Save activity
      await this.saveActivity(userId, activity);

      return { success: true, totalReactions: activity.total.reactions };

    } catch (error) {
      logger.error('Error tracking reaction:', error);
      return { success: false, error: 'Failed to track reaction' };
    }
  }

  /**
   * Track voice activity
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {string} serverId - Server ID
   * @param {object} voiceData - Voice activity data
   * @returns {object} Tracking result
   */
  async trackVoiceActivity(userId, channelId, serverId, voiceData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Activity tracking disabled' };
      }

      // Get or create activity data
      let activity = this.activities.get(userId);
      if (!activity) {
        activity = await this.createActivityData(userId);
      }

      // Update voice statistics
      const now = Date.now;
      const hourKey = this.getHourKey(now);
      
      if (!activity.voice[hourKey]) {
        activity.voice[hourKey] = {
          duration: 0,
          speakingTime: 0,
          channels: new Set(),
          firstJoin: now,
          lastLeave: now
        };
      }

      const hourData = activity.voice[hourKey];
      hourData.duration += voiceData.duration || 0;
      hourData.speakingTime += voiceData.speakingTime || 0;
      hourData.channels.add(channelId);
      hourData.lastLeave = now;

      // Update total statistics
      activity.total.voiceTime += voiceData.duration || 0;
      activity.total.speakingTime += voiceData.speakingTime || 0;
      activity.lastActivity = now;

      // Update engagement
      await this.updateEngagement(userId, 'voice', voiceData.duration || 0, { channelId, serverId });

      // Save activity
      await this.saveActivity(userId, activity);

      return { success: true, totalVoiceTime: activity.total.voiceTime };

    } catch (error) {
      logger.error('Error tracking voice activity:', error);
      return { success: false, error: 'Failed to track voice activity' };
    }
  }

  /**
   * Track game activity
   * @param {string} userId - User ID
   * @param {string} gameId - Game ID
   * @param {string} serverId - Server ID
   * @param {object} gameData - Game activity data
   * @returns {object} Tracking result
   */
  async trackGameActivity(userId, gameId, serverId, gameData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Activity tracking disabled' };
      }

      // Get or create activity data
      let activity = this.activities.get(userId);
      if (!activity) {
        activity = await this.createActivityData(userId);
      }

      // Update game statistics
      const now = Date.now;
      const hourKey = this.getHourKey(now);
      
      if (!activity.games[hourKey]) {
        activity.games[hourKey] = {
          sessions: 0,
          duration: 0,
          wins: 0,
          losses: 0,
          games: new Map(),
          firstGame: now,
          lastGame: now
        };
      }

      const hourData = activity.games[hourKey];
      hourData.sessions++;
      hourData.duration += gameData.duration || 0;
      
      if (gameData.result === 'win') {
        hourData.wins++;
      } else if (gameData.result === 'lose') {
        hourData.losses++;
      }

      // Track game types
      hourData.games.set(gameId, (hourData.games.get(gameId) || 0) + 1);
      hourData.lastGame = now;

      // Update total statistics
      activity.total.games++;
      activity.total.gameTime += gameData.duration || 0;
      
      if (gameData.result === 'win') {
        activity.total.wins++;
      } else if (gameData.result === 'lose') {
        activity.total.losses++;
      }
      
      activity.lastActivity = now;

      // Update engagement
      await this.updateEngagement(userId, 'game', gameData.duration || 0, { gameId, serverId, result: gameData.result });

      // Save activity
      await this.saveActivity(userId, activity);

      return { success: true, totalGames: activity.total.games };

    } catch (error) {
      logger.error('Error tracking game activity:', error);
      return { success: false, error: 'Failed to track game activity' };
    }
  }

  /**
   * Create activity data
   * @param {string} userId - User ID
   * @returns {object} Activity data
   */
  async createActivityData(userId) {
    try {
      const activity = {
        userId,
        messages: {},
        reactions: {},
        voice: {},
        games: {},
        daily: {},
        total: {
          messages: 0,
          characters: 0,
          words: 0,
          reactions: 0,
          voiceTime: 0,
          speakingTime: 0,
          games: 0,
          gameTime: 0,
          wins: 0,
          losses: 0
        },
        created: Date.now,
        lastActivity: Date.now
      };

      this.activities.set(userId, activity);
      return activity;

    } catch (error) {
      logger.error('Error creating activity data:', error);
      return null;
    }
  }

  /**
   * Update engagement
   * @param {string} userId - User ID
   * @param {string} type - Activity type
   * @param {number} value - Activity value
   * @param {object} metadata - Additional metadata
   */
  async updateEngagement(userId, type, value, metadata = {}) {
    try {
      let engagement = this.engagement.get(userId);
      
      if (!engagement) {
        engagement = {
          userId,
          score: 0,
          level: 1,
          xp: 0,
          patterns: new Map(),
          trends: {
            daily: new Map(),
            weekly: new Map(),
            monthly: new Map()
          },
          bonuses: [],
          lastUpdated: Date.now
        };
        this.engagement.set(userId, engagement);
      }

      // Calculate engagement score based on activity type
      const scoreMultipliers = {
        message: 1,
        reaction: 0.5,
        voice: 2,
        game: 3
      };

      const scoreChange = value * (scoreMultipliers[type] || 1);
      engagement.score += scoreChange;
      engagement.xp += Math.floor(scoreChange / 10); // 1 XP per 10 score points

      // Update patterns
      const patternKey = `${type}:${new Date().getHours()}`;
      engagement.patterns.set(patternKey, (engagement.patterns.get(patternKey) || 0) + 1);

      // Update trends
      const today = this.getDayKey(Date.now);
      engagement.trends.daily.set(today, (engagement.trends.daily.get(today) || 0) + scoreChange);

      // Check for level up
      const newLevel = this.calculateEngagementLevel(engagement.xp);
      if (newLevel > engagement.level) {
        engagement.level = newLevel;
        await this.applyEngagementReward(userId, 'level_up', newLevel);
      }

      engagement.lastUpdated = Date.now;

    } catch (error) {
      logger.error('Error updating engagement:', error);
    }
  }

  /**
   * Calculate engagement level
   * @param {number} xp - XP amount
   * @returns {number} Engagement level
   */
  calculateEngagementLevel(xp) {
    if (xp < 100) return 1;
    if (xp < 250) return 2;
    if (xp < 500) return 3;
    if (xp < 1000) return 4;
    if (xp < 2500) return 5;
    if (xp < 5000) return 6;
    if (xp < 10000) return 7;
    if (xp < 25000) return 8;
    if (xp < 50000) return 9;
    return 10; // Max level
  }

  /**
   * Apply engagement reward
   * @param {string} userId - User ID
   * @param {string} rewardType - Reward type
   * @param {number} value - Reward value
   */
  async applyEngagementReward(userId, rewardType, value) {
    try {
      let bonuses = this.bonuses.get(userId);
      
      if (!bonuses) {
        bonuses = {
          userId,
          active: [],
          history: [],
          totalEarned: 0
        };
        this.bonuses.set(userId, bonuses);
      }

      const bonus = {
        type: rewardType,
        value,
        multiplier: this.config.bonusMultiplier,
        appliedAt: Date.now,
        expiresAt: Date.now + (24 * 60 * 60 * 1000), // 24 hours
        active: true
      };

      bonuses.active.push(bonus);
      bonuses.history.push(bonus);
      bonuses.totalEarned += value;

      // Apply actual rewards
      switch (rewardType) {
        case 'level_up':
          // This would integrate with profile system
          logger.info(`User ${userId} reached engagement level ${value}`);
          break;
        case 'streak_bonus':
          // Apply streak bonus multiplier
          logger.info(`Applied streak bonus to user ${userId}: ${value}x`);
          break;
      }

    } catch (error) {
      logger.error('Error applying engagement reward:', error);
    }
  }

  /**
   * Check message abuse
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {object} messageData - Message data
   * @returns {object} Abuse check result
   */
  async checkMessageAbuse(userId, channelId, messageData) {
    try {
      let antiAbuse = this.antiAbuse.get(userId);
      
      if (!antiAbuse) {
        antiAbuse = {
          userId,
          messages: new Map(),
          reactions: new Map(),
          patterns: [],
          violations: 0,
          lastViolation: null,
          flagged: false
        };
        this.antiAbuse.set(userId, antiAbuse);
      }

      const now = Date.now;
      const minuteKey = Math.floor(now / 60000); // Current minute

      // Check message rate
      const messageCount = (antiAbuse.messages.get(minuteKey) || 0) + 1;
      antiAbuse.messages.set(minuteKey, messageCount);

      if (messageCount > this.config.maxMessagesPerMinute) {
        antiAbuse.violations++;
        antiAbuse.lastViolation = now;
        return { allowed: false, reason: 'Message rate limit exceeded' };
      }

      // Check for spam patterns
      const content = messageData.content.toLowerCase();
      if (this.isSpamContent(content)) {
        antiAbuse.violations++;
        antiAbuse.lastViolation = now;
        return { allowed: false, reason: 'Spam content detected' };
      }

      // Clean old message data
      const cutoffMinute = Math.floor((now - 300000) / 60000); // 5 minutes ago
      for (const [key] of antiAbuse.messages.entries()) {
        if (key < cutoffMinute) {
          antiAbuse.messages.delete(key);
        }
      }

      return { allowed: true };

    } catch (error) {
      logger.error('Error checking message abuse:', error);
      return { allowed: true };
    }
  }

  /**
   * Check reaction abuse
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {object} reactionData - Reaction data
   * @returns {object} Abuse check result
   */
  async checkReactionAbuse(userId, channelId, reactionData) {
    try {
      let antiAbuse = this.antiAbuse.get(userId);
      
      if (!antiAbuse) {
        antiAbuse = {
          userId,
          messages: new Map(),
          reactions: new Map(),
          patterns: [],
          violations: 0,
          lastViolation: null,
          flagged: false
        };
        this.antiAbuse.set(userId, antiAbuse);
      }

      const now = Date.now;
      const minuteKey = Math.floor(now / 60000); // Current minute

      // Check reaction rate
      const reactionCount = (antiAbuse.reactions.get(minuteKey) || 0) + 1;
      antiAbuse.reactions.set(minuteKey, reactionCount);

      if (reactionCount > this.config.maxReactionsPerMinute) {
        antiAbuse.violations++;
        antiAbuse.lastViolation = now;
        return { allowed: false, reason: 'Reaction rate limit exceeded' };
      }

      // Clean old reaction data
      const cutoffMinute = Math.floor((now - 300000) / 60000); // 5 minutes ago
      for (const [key] of antiAbuse.reactions.entries()) {
        if (key < cutoffMinute) {
          antiAbuse.reactions.delete(key);
        }
      }

      return { allowed: true };

    } catch (error) {
      logger.error('Error checking reaction abuse:', error);
      return { allowed: true };
    }
  }

  /**
   * Check if content is spam
   * @param {string} content - Message content
   * @returns {boolean} Is spam
   */
  isSpamContent(content) {
    try {
      // Check for repeated characters
      if (/(.)\1{4,}/.test(content)) return true;

      // Check for excessive caps
      if (content.length > 10 && content.toUpperCase() === content) return true;

      // Check for common spam patterns
      const spamPatterns = [
        /discord\.gg/i,
        /bit\.ly/i,
        /tinyurl/i,
        /free.*nitro/i,
        /click.*here/i,
        /win.*free/i
      ];

      return spamPatterns.some(pattern => pattern.test(content));

    } catch (error) {
      logger.error('Error checking spam content:', error);
      return false;
    }
  }

  /**
   * Check message achievements
   * @param {string} userId - User ID
   * @param {object} activity - Activity data
   */
  async checkMessageAchievements(userId, activity) {
    try {
      const profileManager = getService('profileManager');
      if (!profileManager) return;

      // Check for message milestones
      const milestones = [10, 50, 100, 500, 1000, 5000, 10000];
      
      for (const milestone of milestones) {
        if (activity.total.messages === milestone) {
          await profileManager.addBadge(userId, {
            name: `Message Milestone ${milestone}`,
            description: `Sent ${milestone} messages`,
            icon: '💬',
            color: this.getMilestoneColor(milestone),
            rarity: this.getMilestoneRarity(milestone),
            source: 'activity'
          });
        }
      }

    } catch (error) {
      logger.error('Error checking message achievements:', error);
    }
  }

  /**
   * Get milestone color
   * @param {number} milestone - Milestone number
   * @returns {string} Color code
   */
  getMilestoneColor(milestone) {
    if (milestone >= 10000) return '#ff1493'; // Pink
    if (milestone >= 5000) return '#ff6347'; // Tomato
    if (milestone >= 1000) return '#ffd700'; // Gold
    if (milestone >= 500) return '#87ceeb'; // Sky blue
    if (milestone >= 100) return '#98fb98'; // Pale green
    return '#dda0dd'; // Plum
  }

  /**
   * Get milestone rarity
   * @param {number} milestone - Milestone number
   * @returns {string} Rarity level
   */
  getMilestoneRarity(milestone) {
    if (milestone >= 10000) return 'legendary';
    if (milestone >= 5000) return 'epic';
    if (milestone >= 1000) return 'rare';
    if (milestone >= 500) return 'uncommon';
    return 'common';
  }

  /**
   * Get hour key
   * @param {number} timestamp - Timestamp
   * @returns {string} Hour key
   */
  getHourKey(timestamp) {
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}-${date.getHours()}`;
  }

  /**
   * Get day key
   * @param {number} timestamp - Timestamp
   * @returns {string} Day key
   */
  getDayKey(timestamp) {
    const date = new Date(timestamp);
    return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
  }

  /**
   * Update activity metrics
   */
  async updateActivityMetrics() {
    try {
      // This would update real-time activity metrics
      logger.debug('Updating activity metrics');
    } catch (error) {
      logger.error('Error updating activity metrics:', error);
    }
  }

  /**
   * Update engagement scores
   */
  async updateEngagementScores() {
    try {
      for (const [userId, engagement] of this.engagement.entries()) {
        // Recalculate engagement score based on recent activity
        // This would implement complex engagement algorithms
      }

    } catch (error) {
      logger.error('Error updating engagement scores:', error);
    }
  }

  /**
   * Check streaks
   */
  async checkStreaks() {
    try {
      const today = this.getDayKey(Date.now);

      for (const [userId, activity] of this.activities.entries()) {
        let streak = this.streaks.get(userId);
        
        if (!streak) {
          streak = {
            userId,
            current: 0,
            longest: 0,
            lastActivity: null,
            history: []
          };
          this.streaks.set(userId, streak);
        }

        const lastActivity = activity.lastActivity;
        const lastActivityDay = this.getDayKey(lastActivity);
        
        if (lastActivityDay === today) {
          // Active today
          if (streak.lastActivity !== today) {
            streak.current++;
            if (streak.current > streak.longest) {
              streak.longest = streak.current;
            }
            
            // Apply streak bonus
            if (streak.current >= 3) {
              await this.applyEngagementReward(userId, 'streak_bonus', streak.current);
            }
          }
        } else {
          // Check if streak is broken
          const yesterday = new Date(Date.now - 86400000);
          const yesterdayDay = this.getDayKey(yesterday.getTime());
          
          if (lastActivityDay !== yesterdayDay) {
            streak.current = 0;
          }
        }

        streak.lastActivity = lastActivityDay;
      }

    } catch (error) {
      logger.error('Error checking streaks:', error);
    }
  }

  /**
   * Process bonuses
   */
  async processBonuses() {
    try {
      const now = Date.now;

      for (const [userId, bonuses] of this.bonuses.entries()) {
        // Remove expired bonuses
        bonuses.active = bonuses.active.filter(bonus => 
          bonus.expiresAt > now && bonus.active
        );
      }

    } catch (error) {
      logger.error('Error processing bonuses:', error);
    }
  }

  /**
   * Check abuse patterns
   */
  async checkAbusePatterns() {
    try {
      if (!this.config.antiAbuseEnabled) return;

      for (const [userId, antiAbuse] of this.antiAbuse.entries()) {
        // Check for repeated violations
        if (antiAbuse.violations > 5) {
          antiAbuse.flagged = true;
          logger.warn(`User ${userId} flagged for abuse patterns`);
        }
      }

    } catch (error) {
      logger.error('Error checking abuse patterns:', error);
    }
  }

  /**
   * Clean up old data
   */
  async cleanupOldData() {
    try {
      const cutoffTime = Date.now - (7 * 24 * 60 * 60 * 1000); // 7 days
      let cleaned = 0;

      // Clean up activity data
      for (const [userId, activity] of this.activities.entries()) {
        let changed = false;

        // Clean old hourly data
        for (const [hourKey, hourData] of Object.entries(activity.messages)) {
          const hourTime = new Date(hourKey.split('-').slice(0, 3).join('-')).getTime();
          if (hourTime < cutoffTime) {
            delete activity.messages[hourKey];
            changed = true;
          }
        }

        // Clean old daily data
        for (const [dayKey] of Object.entries(activity.daily)) {
          const dayTime = new Date(dayKey).getTime();
          if (dayTime < cutoffTime) {
            delete activity.daily[dayKey];
            changed = true;
          }
        }

        if (changed) {
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up old activity data for ${cleaned} users`);
      }

    } catch (error) {
      logger.error('Error cleaning up old data:', error);
    }
  }

  /**
   * Get user activity
   * @param {string} userId - User ID
   * @returns {object|null} User activity
   */
  getUserActivity(userId) {
    return this.activities.get(userId) || null;
  }

  /**
   * Get user engagement
   * @param {string} userId - User ID
   * @returns {object|null} User engagement
   */
  getUserEngagement(userId) {
    return this.engagement.get(userId) || null;
  }

  /**
   * Get user streak
   * @param {string} userId - User ID
   * @returns {object|null} User streak
   */
  getUserStreak(userId) {
    return this.streaks.get(userId) || null;
  }

  /**
   * Get activity statistics
   * @param {string} userId - User ID
   * @returns {object} Activity statistics
   */
  getActivityStatistics(userId) {
    const activity = this.activities.get(userId);
    const engagement = this.engagement.get(userId);
    const streak = this.streaks.get(userId);

    return {
      activity: activity ? activity.total : {},
      engagement: engagement ? {
        score: engagement.score,
        level: engagement.level,
        xp: engagement.xp
      } : {},
      streak: streak ? {
        current: streak.current,
        longest: streak.longest
      } : {}
    };
  }

  /**
   * Save activity
   */
  async saveActivity(userId, activity) {
    try {
      const jsonStore = getService('jsonStore');
      const activities = await jsonStore.read('user_activities', {});
      
      // Convert Sets to Arrays for storage
      const activityData = {
        ...activity,
        messages: Object.fromEntries(activity.messages),
        reactions: Object.fromEntries(activity.reactions)
      };
      
      // Convert Set objects in messages
      for (const [hourKey, hourData] of Object.entries(activityData.messages)) {
        if (hourData.channels) {
          hourData.channels = Array.from(hourData.channels);
        }
      }
      
      // Convert Set objects in reactions
      for (const [hourKey, hourData] of Object.entries(activityData.reactions)) {
        if (hourData.channels) {
          hourData.channels = Array.from(hourData.channels);
        }
        if (hourData.types) {
          hourData.types = Object.fromEntries(hourData.types);
        }
      }
      
      activities[userId] = activityData;
      await jsonStore.write('user_activities', activities);
    } catch (error) {
      logger.error('Error saving activity:', error);
    }
  }

  /**
   * Save activity data
   */
  async saveActivityData() {
    try {
      // Save engagement
      const jsonStore = getService('jsonStore');
      const engagement = await jsonStore.read('user_engagement', {});
      
      for (const [userId, userEngagement] of this.engagement.entries()) {
        const engagementData = {
          ...userEngagement,
          patterns: Object.fromEntries(userEngagement.patterns),
          trends: {
            daily: Object.fromEntries(userEngagement.trends.daily),
            weekly: Object.fromEntries(userEngagement.trends.weekly),
            monthly: Object.fromEntries(userEngagement.trends.monthly)
          }
        };
        
        engagement[userId] = engagementData;
      }
      
      await jsonStore.write('user_engagement', engagement);

      // Save streaks
      const streaks = await jsonStore.read('activity_streaks', {});
      
      for (const [userId, streak] of this.streaks.entries()) {
        streaks[userId] = streak;
      }
      
      await jsonStore.write('activity_streaks', streaks);

      // Save bonuses
      const bonuses = await jsonStore.read('activity_bonuses', {});
      
      for (const [userId, userBonuses] of this.bonuses.entries()) {
        bonuses[userId] = userBonuses;
      }
      
      await jsonStore.write('activity_bonuses', bonuses);

      // Save anti-abuse data
      const antiAbuse = await jsonStore.read('anti_abuse_data', {});
      
      for (const [userId, abuseData] of this.antiAbuse.entries()) {
        const abuseDataToSave = {
          ...abuseData,
          messages: Object.fromEntries(abuseData.messages),
          reactions: Object.fromEntries(abuseData.reactions)
        };
        
        antiAbuse[userId] = abuseDataToSave;
      }
      
      await jsonStore.write('anti_abuse_data', antiAbuse);

    } catch (error) {
      logger.error('Error saving activity data:', error);
    }
  }

  /**
   * Get activity tracker statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalUsers = this.activities.size;
    const totalMessages = Array.from(this.activities.values())
      .reduce((sum, activity) => sum + activity.total.messages, 0);
    const totalReactions = Array.from(this.activities.values())
      .reduce((sum, activity) => sum + activity.total.reactions, 0);
    const totalVoiceTime = Array.from(this.activities.values())
      .reduce((sum, activity) => sum + activity.total.voiceTime, 0);
    const activeStreaks = Array.from(this.streaks.values())
      .filter(streak => streak.current > 0).length;
    const flaggedUsers = Array.from(this.antiAbuse.values())
      .filter(abuse => abuse.flagged).length;

    return {
      totalUsers,
      totalMessages,
      totalReactions,
      totalVoiceTime,
      activeStreaks,
      flaggedUsers,
      averageMessagesPerUser: totalUsers > 0 ? totalMessages / totalUsers : 0,
      averageVoiceTimePerUser: totalUsers > 0 ? totalVoiceTime / totalUsers : 0,
      config: this.config
    };
  }
}

module.exports = { ActivityTracker };
