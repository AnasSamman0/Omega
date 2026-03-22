/**
 * =============================================================================
 *  Activity Tracker
 *  Activity-based rewards and dynamic XP system using intelligent tracking
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ActivityTracker {
  constructor() {
    this.activities = new Map(); // userId -> activity data
    this.rewards = new Map(); // activityType -> reward configuration
    this.multipliers = new Map(); // userId -> active multipliers
    this.streaks = new Map(); // userId -> streak data
    this.config = {
      enabled: true,
      trackingWindow: 86400000, // 24 hours
      decayRate: 0.1, // 10% decay per day
      baseXP: 10,
      baseCoins: 5,
      streakBonus: 1.5,
      maxStreak: 30
    };
  }

  async initialize() {
    await this.loadConfiguration();
    await this.loadActivities();
    await this.loadRewards();
    await this.loadStreaks();
    this.setupDefaultRewards();
    this.setupIntervals();
    logger.info('Activity tracker initialized');
  }

  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('activity_tracker_config', {
        enabled: true,
        trackingWindow: 86400000,
        decayRate: 0.1,
        baseXP: 10,
        baseCoins: 5,
        streakBonus: 1.5,
        maxStreak: 30
      });
      this.config = { ...this.config, ...config };
    } catch (error) {
      logger.error('Error loading config:', error);
    }
  }

  async loadActivities() {
    try {
      const jsonStore = getService('jsonStore');
      const activities = await jsonStore.read('activity_tracker_activities', {});
      for (const [userId, activityData] of Object.entries(activities)) {
        this.activities.set(userId, activityData);
      }
    } catch (error) {
      logger.error('Error loading activities:', error);
    }
  }

  async loadRewards() {
    try {
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('activity_rewards', {});
      for (const [activityType, rewardData] of Object.entries(rewards)) {
        this.rewards.set(activityType, rewardData);
      }
    } catch (error) {
      logger.error('Error loading rewards:', error);
    }
  }

  async loadStreaks() {
    try {
      const jsonStore = getService('jsonStore');
      const streaks = await jsonStore.read('activity_streaks', {});
      for (const [userId, streakData] of Object.entries(streaks)) {
        this.streaks.set(userId, streakData);
      }
    } catch (error) {
      logger.error('Error loading streaks:', error);
    }
  }

  setupDefaultRewards() {
    // Message rewards
    this.addReward('message', {
      name: 'Message Activity',
      baseXP: 5,
      baseCoins: 2,
      cooldown: 60000, // 1 minute
      maxPerHour: 20,
      decayAfter: 3600000, // 1 hour
      multipliers: {
        length: { threshold: 100, bonus: 2.0 },
        quality: { threshold: 0.8, bonus: 1.5 }
      }
    });

    // Voice activity rewards
    this.addReward('voice', {
      name: 'Voice Activity',
      baseXP: 10,
      baseCoins: 5,
      cooldown: 300000, // 5 minutes
      maxPerHour: 12,
      decayAfter: 1800000, // 30 minutes
      multipliers: {
        duration: { threshold: 1800000, bonus: 2.0 }, // 30 minutes
        participants: { threshold: 3, bonus: 1.5 }
      }
    });

    // Game activity rewards
    this.addReward('game', {
      name: 'Game Activity',
      baseXP: 25,
      baseCoins: 10,
      cooldown: 0, // No cooldown
      maxPerHour: 50,
      decayAfter: 0, // No decay
      multipliers: {
        score: { threshold: 100, bonus: 2.0 },
        win: { threshold: 1, bonus: 3.0 }
      }
    });

    // Social interaction rewards
    this.addReward('social', {
      name: 'Social Interaction',
      baseXP: 15,
      baseCoins: 7,
      cooldown: 120000, // 2 minutes
      maxPerHour: 15,
      decayAfter: 7200000, // 2 hours
      multipliers: {
        mentions: { threshold: 3, bonus: 1.5 },
        reactions: { threshold: 5, bonus: 1.3 }
      }
    });

    // Helpfulness rewards
    this.addReward('helpful', {
      name: 'Helpful Activity',
      baseXP: 30,
      baseCoins: 15,
      cooldown: 300000, // 5 minutes
      maxPerHour: 10,
      decayAfter: 0, // No decay
      multipliers: {
        solved: { threshold: 1, bonus: 2.0 },
        thanks: { threshold: 1, bonus: 1.5 }
      }
    });

    logger.debug('Setup default activity rewards');
  }

  addReward(activityType, reward) {
    try {
      const rewardData = {
        type: activityType,
        name: reward.name,
        baseXP: reward.baseXP,
        baseCoins: reward.baseCoins,
        cooldown: reward.cooldown || 0,
        maxPerHour: reward.maxPerHour || 0,
        decayAfter: reward.decayAfter || 0,
        multipliers: reward.multipliers || {},
        created: Date.now,
        active: true
      };

      this.rewards.set(activityType, rewardData);

    } catch (error) {
      logger.error('Error adding reward:', error);
    }
  }

  async trackActivity(userId, activityType, data = {}) {
    try {
      if (!this.config.enabled) return null;

      const reward = this.rewards.get(activityType);
      if (!reward || !reward.active) return null;

      // Check cooldown
      if (this.isOnCooldown(userId, activityType)) {
        return { success: false, reason: 'cooldown' };
      }

      // Check hourly limit
      if (this.exceedsHourlyLimit(userId, activityType)) {
        return { success: false, reason: 'hourly_limit' };
      }

      // Calculate rewards
      const calculatedRewards = this.calculateRewards(userId, activityType, data);
      
      if (calculatedRewards.xp <= 0 && calculatedRewards.coins <= 0) {
        return { success: false, reason: 'no_rewards' };
      }

      // Apply rewards
      await this.applyRewards(userId, calculatedRewards);

      // Update activity tracking
      await this.updateActivityTracking(userId, activityType, data, calculatedRewards);

      // Update streaks
      await this.updateStreaks(userId);

      // Set cooldown
      this.setCooldown(userId, activityType);

      return { success: true, rewards: calculatedRewards };

    } catch (error) {
      logger.error('Error tracking activity:', error);
      return { success: false, reason: 'error' };
    }
  }

  calculateRewards(userId, activityType, data) {
    try {
      const reward = this.rewards.get(activityType);
      if (!reward) return { xp: 0, coins: 0 };

      let xp = reward.baseXP;
      let coins = reward.baseCoins;

      // Apply multipliers
      for (const [multiplierType, multiplierConfig] of Object.entries(reward.multipliers)) {
        const bonus = this.calculateMultiplierBonus(multiplierType, data, multiplierConfig);
        xp *= bonus;
        coins *= bonus;
      }

      // Apply user multipliers
      const userMultiplier = this.getUserMultiplier(userId);
      xp *= userMultiplier;
      coins *= userMultiplier;

      // Apply streak bonus
      const streakBonus = this.getStreakBonus(userId);
      xp *= streakBonus;
      coins *= streakBonus;

      // Apply decay
      const decayMultiplier = this.getDecayMultiplier(userId, activityType);
      xp *= decayMultiplier;
      coins *= decayMultiplier;

      return {
        xp: Math.floor(xp),
        coins: Math.floor(coins),
        breakdown: {
          base: { xp: reward.baseXP, coins: reward.baseCoins },
          multipliers: reward.multipliers,
          userMultiplier,
          streakBonus,
          decayMultiplier
        }
      };

    } catch (error) {
      logger.error('Error calculating rewards:', error);
      return { xp: 0, coins: 0 };
    }
  }

  calculateMultiplierBonus(multiplierType, data, config) {
    try {
      switch (multiplierType) {
        case 'length':
          const length = data.content?.length || 0;
          return length >= config.threshold ? config.bonus : 1.0;

        case 'quality':
          const quality = data.quality || 0;
          return quality >= config.threshold ? config.bonus : 1.0;

        case 'duration':
          const duration = data.duration || 0;
          return duration >= config.threshold ? config.bonus : 1.0;

        case 'participants':
          const participants = data.participants || 0;
          return participants >= config.threshold ? config.bonus : 1.0;

        case 'score':
          const score = data.score || 0;
          return score >= config.threshold ? config.bonus : 1.0;

        case 'win':
          const won = data.won || false;
          return won ? config.bonus : 1.0;

        case 'mentions':
          const mentions = data.mentions || 0;
          return mentions >= config.threshold ? config.bonus : 1.0;

        case 'reactions':
          const reactions = data.reactions || 0;
          return reactions >= config.threshold ? config.bonus : 1.0;

        case 'solved':
          const solved = data.solved || false;
          return solved ? config.bonus : 1.0;

        case 'thanks':
          const thanks = data.thanks || false;
          return thanks ? config.bonus : 1.0;

        default:
          return 1.0;
      }

    } catch (error) {
      logger.error('Error calculating multiplier bonus:', error);
      return 1.0;
    }
  }

  getUserMultiplier(userId) {
    const multipliers = this.multipliers.get(userId) || [];
    let totalMultiplier = 1.0;

    for (const multiplier of multipliers) {
      if (multiplier.expiresAt > Date.now) {
        totalMultiplier *= multiplier.value;
      }
    }

    return totalMultiplier;
  }

  getStreakBonus(userId) {
    const streak = this.streaks.get(userId);
    if (!streak || streak.current === 0) return 1.0;

    const streakDays = Math.min(streak.current, this.config.maxStreak);
    return 1.0 + (streakDays * 0.05); // 5% bonus per streak day
  }

  getDecayMultiplier(userId, activityType) {
    try {
      const activity = this.activities.get(userId);
      if (!activity) return 1.0;

      const lastActivity = activity[activityType]?.lastActivity || 0;
      const timeSinceActivity = Date.now - lastActivity;

      const reward = this.rewards.get(activityType);
      if (!reward || reward.decayAfter === 0) return 1.0;

      if (timeSinceActivity > reward.decayAfter) {
        const daysSince = timeSinceActivity / (24 * 60 * 60 * 1000);
        const decay = Math.pow(1 - this.config.decayRate, daysSince);
        return Math.max(decay, 0.1); // Minimum 10% of original value
      }

      return 1.0;

    } catch (error) {
      logger.error('Error calculating decay multiplier:', error);
      return 1.0;
    }
  }

  async applyRewards(userId, rewards) {
    try {
      const economyManager = getService('economyManager');
      
      // Apply coin rewards
      if (rewards.coins > 0) {
        await economyManager.addCoins(userId, rewards.coins, 'activity_reward');
      }

      // Apply XP rewards
      if (rewards.xp > 0) {
        // This would integrate with leveling system
        logger.debug(`Added ${rewards.xp} XP to user ${userId} for activity`);
      }

    } catch (error) {
      logger.error('Error applying rewards:', error);
    }
  }

  async updateActivityTracking(userId, activityType, data, rewards) {
    try {
      const activity = this.activities.get(userId) || {
        userId,
        activities: {},
        totalXP: 0,
        totalCoins: 0,
        lastActivity: Date.now,
        dailyXP: 0,
        dailyCoins: 0,
        lastReset: Date.now
      };

      if (!activity.activities[activityType]) {
        activity.activities[activityType] = {
          count: 0,
          totalXP: 0,
          totalCoins: 0,
          lastActivity: null,
          hourlyCount: []
        };
      }

      const typeActivity = activity.activities[activityType];
      typeActivity.count++;
      typeActivity.totalXP += rewards.xp;
      typeActivity.totalCoins += rewards.coins;
      typeActivity.lastActivity = Date.now;

      // Update hourly tracking
      const currentHour = Math.floor(Date.now / 3600000);
      typeActivity.hourlyCount.push(currentHour);
      
      // Clean old hourly entries
      const cutoffHour = currentHour - 24;
      typeActivity.hourlyCount = typeActivity.hourlyCount.filter(hour => hour > cutoffHour);

      // Update totals
      activity.totalXP += rewards.xp;
      activity.totalCoins += rewards.coins;
      activity.lastActivity = Date.now;
      activity.dailyXP += rewards.xp;
      activity.dailyCoins += rewards.coins;

      // Check for daily reset
      const today = new Date().toDateString();
      const lastResetDate = new Date(activity.lastReset).toDateString();
      
      if (today !== lastResetDate) {
        activity.dailyXP = rewards.xp;
        activity.dailyCoins = rewards.coins;
        activity.lastReset = Date.now;
      }

      this.activities.set(userId, activity);

    } catch (error) {
      logger.error('Error updating activity tracking:', error);
    }
  }

  async updateStreaks(userId) {
    try {
      const streak = this.streaks.get(userId) || {
        userId,
        current: 0,
        longest: 0,
        lastActivity: null,
        history: []
      };

      const today = new Date().toDateString();
      const lastActivityDate = streak.lastActivity ? 
        new Date(streak.lastActivity).toDateString() : null;

      if (lastActivityDate === today) {
        // Already active today
        return;
      }

      const yesterday = new Date(Date.now() - 86400000).toDateString();
      
      if (lastActivityDate === yesterday) {
        // Continue streak
        streak.current++;
        streak.longest = Math.max(streak.longest, streak.current);
      } else if (lastActivityDate === null || 
                new Date(lastActivityDate) < new Date(yesterday)) {
        // Streak broken
        streak.current = 1;
      }

      streak.lastActivity = Date.now;
      streak.history.push(today);
      
      // Keep only last 30 days of history
      if (streak.history.length > 30) {
        streak.history = streak.history.slice(-30);
      }

      this.streaks.set(userId, streak);

    } catch (error) {
      logger.error('Error updating streaks:', error);
    }
  }

  isOnCooldown(userId, activityType) {
    try {
      const activity = this.activities.get(userId);
      if (!activity) return false;

      const typeActivity = activity.activities[activityType];
      if (!typeActivity) return false;

      const reward = this.rewards.get(activityType);
      if (!reward || reward.cooldown === 0) return false;

      return Date.now - typeActivity.lastActivity < reward.cooldown;

    } catch (error) {
      logger.error('Error checking cooldown:', error);
      return false;
    }
  }

  setCooldown(userId, activityType) {
    // Cooldown is handled by checking lastActivity timestamp
  }

  exceedsHourlyLimit(userId, activityType) {
    try {
      const activity = this.activities.get(userId);
      if (!activity) return false;

      const typeActivity = activity.activities[activityType];
      if (!typeActivity) return false;

      const reward = this.rewards.get(activityType);
      if (!reward || reward.maxPerHour === 0) return false;

      const currentHour = Math.floor(Date.now / 3600000);
      const hourlyCount = typeActivity.hourlyCount.filter(hour => hour === currentHour).length;

      return hourlyCount >= reward.maxPerHour;

    } catch (error) {
      logger.error('Error checking hourly limit:', error);
      return false;
    }
  }

  addUserMultiplier(userId, value, duration, reason) {
    try {
      if (!this.multipliers.has(userId)) {
        this.multipliers.set(userId, []);
      }

      const multiplier = {
        value,
        expiresAt: Date.now + duration,
        reason,
        createdAt: Date.now
      };

      this.multipliers.get(userId).push(multiplier);

    } catch (error) {
      logger.error('Error adding user multiplier:', error);
    }
  }

  setupIntervals() {
    // Clean up expired multipliers
    setInterval(() => {
      this.cleanupExpiredMultipliers();
    }, 60000); // Every minute

    // Save data periodically
    setInterval(() => {
      this.saveActivityData();
    }, 300000); // Every 5 minutes
  }

  cleanupExpiredMultipliers() {
    try {
      const now = Date.now;
      let cleaned = 0;

      for (const [userId, multipliers] of this.multipliers.entries()) {
        const activeMultipliers = multipliers.filter(m => m.expiresAt > now);
        
        if (activeMultipliers.length !== multipliers.length) {
          this.multipliers.set(userId, activeMultipliers);
          cleaned += multipliers.length - activeMultipliers.length;
        }

        if (activeMultipliers.length === 0) {
          this.multipliers.delete(userId);
        }
      }

      if (cleaned > 0) {
        logger.debug(`Cleaned up ${cleaned} expired multipliers`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired multipliers:', error);
    }
  }

  async saveActivityData() {
    try {
      const jsonStore = getService('jsonStore');
      
      // Save activities
      const activities = {};
      for (const [userId, activity] of this.activities.entries()) {
        activities[userId] = activity;
      }
      await jsonStore.write('activity_tracker_activities', activities);

      // Save streaks
      const streaks = {};
      for (const [userId, streak] of this.streaks.entries()) {
        streaks[userId] = streak;
      }
      await jsonStore.write('activity_streaks', streaks);

    } catch (error) {
      logger.error('Error saving activity data:', error);
    }
  }

  getUserActivity(userId) {
    return this.activities.get(userId) || null;
  }

  getUserStreak(userId) {
    return this.streaks.get(userId) || null;
  }

  getActivityStatistics() {
    const stats = {
      totalUsers: this.activities.size,
      totalXP: 0,
      totalCoins: 0,
      activeStreaks: 0,
      averageStreak: 0
    };

    let totalStreak = 0;
    let activeStreaks = 0;

    for (const activity of this.activities.values()) {
      stats.totalXP += activity.totalXP;
      stats.totalCoins += activity.totalCoins;
    }

    for (const streak of this.streaks.values()) {
      totalStreak += streak.current;
      if (streak.current > 0) {
        activeStreaks++;
      }
    }

    stats.activeStreaks = activeStreaks;
    stats.averageStreak = activeStreaks > 0 ? totalStreak / activeStreaks : 0;

    return stats;
  }

  getStatistics() {
    return {
      totalActivities: this.activities.size,
      totalRewards: this.rewards.size,
      activeMultipliers: this.multipliers.size,
      activeStreaks: this.streaks.size,
      activityStats: this.getActivityStatistics(),
      config: this.config
    };
  }
}

module.exports = { ActivityTracker };
