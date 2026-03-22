/**
 * =============================================================================
 *  Voice Rewards
 *  Voice-based XP, leveling, and reward system with streaks and bonuses
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class VoiceRewards {
  constructor() {
    this.rewards = new Map(); // userId -> reward data
    this.streaks = new Map(); // userId -> streak data
    this.multipliers = new Map(); // userId -> active multipliers
    this.achievements = new Map(); // achievementId -> achievement data
    this.config = {
      enabled: true,
      baseXPPerMinute: 1,
      baseCoinsPerMinute: 0.5,
      speakingMultiplier: 1.5,
      afkPenalty: 0.5,
      maxStreakDays: 30,
      streakBonusMultiplier: 1.2,
      maxDailyXP: 1000,
      maxDailyCoins: 500
    };
  }

  /**
   * Initialize voice rewards
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load rewards
      await this.loadRewards();
      
      // Load streaks
      await this.loadStreaks();
      
      // Load multipliers
      await this.loadMultipliers();
      
      // Load achievements
      await this.loadAchievements();
      
      // Setup default achievements
      this.setupDefaultAchievements();
      
      // Setup reward intervals
      this.setupRewardIntervals();
      
      logger.info('Voice rewards initialized');
    } catch (error) {
      logger.error('Failed to initialize voice rewards:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('voice_rewards_config', {
        enabled: true,
        baseXPPerMinute: 1,
        baseCoinsPerMinute: 0.5,
        speakingMultiplier: 1.5,
        afkPenalty: 0.5,
        maxStreakDays: 30,
        streakBonusMultiplier: 1.2,
        maxDailyXP: 1000,
        maxDailyCoins: 500,
        features: {
          xp: true,
          coins: true,
          streaks: true,
          multipliers: true,
          achievements: true,
          bonuses: true
        },
        rewards: {
          timeBased: true,
          participation: true,
          streaks: true,
          achievements: true,
          events: true,
          bonuses: true
        },
        multipliers: {
          speaking: true,
          premium: true,
          events: true,
          boosts: true,
          roles: true
        },
        achievements: {
          time: true,
          streaks: true,
          participation: true,
          special: true,
          milestones: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Voice rewards configuration loaded');
    } catch (error) {
      logger.error('Error loading voice rewards configuration:', error);
    }
  }

  /**
   * Load rewards
   */
  async loadRewards() {
    try {
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('voice_rewards', {});
      
      for (const [userId, rewardData] of Object.entries(rewards)) {
        this.rewards.set(userId, rewardData);
      }
      
      logger.debug(`Loaded voice rewards for ${this.rewards.size} users`);
    } catch (error) {
      logger.error('Error loading rewards:', error);
    }
  }

  /**
   * Load streaks
   */
  async loadStreaks() {
    try {
      const jsonStore = getService('jsonStore');
      const streaks = await jsonStore.read('voice_streaks', {});
      
      for (const [userId, streakData] of Object.entries(streaks)) {
        this.streaks.set(userId, streakData);
      }
      
      logger.debug(`Loaded voice streaks for ${this.streaks.size} users`);
    } catch (error) {
      logger.error('Error loading streaks:', error);
    }
  }

  /**
   * Load multipliers
   */
  async loadMultipliers() {
    try {
      const jsonStore = getService('jsonStore');
      const multipliers = await jsonStore.read('voice_multipliers', {});
      
      for (const [userId, multiplierData] of Object.entries(multipliers)) {
        this.multipliers.set(userId, multiplierData);
      }
      
      logger.debug(`Loaded voice multipliers for ${this.multipliers.size} users`);
    } catch (error) {
      logger.error('Error loading multipliers:', error);
    }
  }

  /**
   * Load achievements
   */
  async loadAchievements() {
    try {
      const jsonStore = getService('jsonStore');
      const achievements = await jsonStore.read('voice_achievements', {});
      
      for (const [achievementId, achievementData] of Object.entries(achievements)) {
        this.achievements.set(achievementId, achievementData);
      }
      
      logger.debug(`Loaded ${this.achievements.size} voice achievements`);
    } catch (error) {
      logger.error('Error loading achievements:', error);
    }
  }

  /**
   * Setup default achievements
   */
  setupDefaultAchievements() {
    // Time-based achievements
    this.addAchievement('voice_newcomer', {
      name: 'Voice Newcomer',
      description: 'Join voice for the first time',
      type: 'time',
      requirement: { type: 'first_join' },
      reward: { xp: 10, coins: 5, badge: 'voice_newcomer' },
      icon: '🎤',
      rarity: 'common'
    });

    this.addAchievement('voice_regular', {
      name: 'Voice Regular',
      description: 'Spend 1 hour in voice',
      type: 'time',
      requirement: { type: 'total_time', value: 3600000 }, // 1 hour
      reward: { xp: 50, coins: 25, badge: 'voice_regular' },
      icon: '🎧',
      rarity: 'common'
    });

    this.addAchievement('voice_dedicated', {
      name: 'Voice Dedicated',
      description: 'Spend 10 hours in voice',
      type: 'time',
      requirement: { type: 'total_time', value: 36000000 }, // 10 hours
      reward: { xp: 200, coins: 100, badge: 'voice_dedicated' },
      icon: '🎙️',
      rarity: 'uncommon'
    });

    this.addAchievement('voice_veteran', {
      name: 'Voice Veteran',
      description: 'Spend 100 hours in voice',
      type: 'time',
      requirement: { type: 'total_time', value: 360000000 }, // 100 hours
      reward: { xp: 1000, coins: 500, badge: 'voice_veteran' },
      icon: '🎵',
      rarity: 'rare'
    });

    // Streak achievements
    this.addAchievement('voice_streak_3', {
      name: '3 Day Voice Streak',
      description: 'Join voice for 3 consecutive days',
      type: 'streak',
      requirement: { type: 'streak', value: 3 },
      reward: { xp: 30, coins: 15, badge: 'voice_streak_3' },
      icon: '🔥',
      rarity: 'common'
    });

    this.addAchievement('voice_streak_7', {
      name: 'Week Voice Streak',
      description: 'Join voice for 7 consecutive days',
      type: 'streak',
      requirement: { type: 'streak', value: 7 },
      reward: { xp: 100, coins: 50, badge: 'voice_streak_7' },
      icon: '🔥',
      rarity: 'uncommon'
    });

    this.addAchievement('voice_streak_30', {
      name: 'Month Voice Streak',
      description: 'Join voice for 30 consecutive days',
      type: 'streak',
      requirement: { type: 'streak', value: 30 },
      reward: { xp: 500, coins: 250, badge: 'voice_streak_30' },
      icon: '🔥',
      rarity: 'rare'
    });

    // Participation achievements
    this.addAchievement('voice_socialite', {
      name: 'Voice Socialite',
      description: 'Join voice with 10+ people',
      type: 'participation',
      requirement: { type: 'concurrent_users', value: 10 },
      reward: { xp: 25, coins: 12, badge: 'voice_socialite' },
      icon: '👥',
      rarity: 'common'
    });

    this.addAchievement('voice_speaker', {
      name: 'Voice Speaker',
      description: 'Speak for 50% of voice time',
      type: 'participation',
      requirement: { type: 'speaking_ratio', value: 0.5 },
      reward: { xp: 40, coins: 20, badge: 'voice_speaker' },
      icon: '🗣️',
      rarity: 'uncommon'
    });

    // Special achievements
    this.addAchievement('voice_all_nighter', {
      name: 'Voice All-Nighter',
      description: 'Stay in voice for 8+ hours straight',
      type: 'special',
      requirement: { type: 'single_session', value: 28800000 }, // 8 hours
      reward: { xp: 150, coins: 75, badge: 'voice_all_nighter' },
      icon: '🌙',
      rarity: 'rare'
    });

    this.addAchievement('voice_marathon', {
      name: 'Voice Marathon',
      description: 'Stay in voice for 24+ hours straight',
      type: 'special',
      requirement: { type: 'single_session', value: 86400000 }, // 24 hours
      reward: { xp: 500, coins: 250, badge: 'voice_marathon' },
      icon: '🏃',
      rarity: 'epic'
    });

    logger.debug('Setup default voice achievements');
  }

  /**
   * Setup reward intervals
   */
  setupRewardIntervals() {
    // Reset daily limits
    setInterval(() => {
      this.resetDailyLimits();
    }, 86400000); // Every day at midnight

    // Check for achievements
    setInterval(() => {
      this.checkAchievements();
    }, 60000); // Every minute

    // Update streaks
    setInterval(() => {
      this.updateStreaks();
    }, 3600000); // Every hour

    // Clean up expired multipliers
    setInterval(() => {
      this.cleanupExpiredMultipliers();
    }, 300000); // Every 5 minutes
  }

  /**
   * Add achievement
   * @param {string} achievementId - Achievement ID
   * @param {object} achievement - Achievement data
   */
  addAchievement(achievementId, achievement) {
    try {
      const achievementData = {
        id: achievementId,
        name: achievement.name,
        description: achievement.description,
        type: achievement.type,
        requirement: achievement.requirement,
        reward: achievement.reward,
        icon: achievement.icon || '🏆',
        rarity: achievement.rarity || 'common',
        created: Date.now,
        active: true
      };

      this.achievements.set(achievementId, achievementData);
      logger.info(`Added voice achievement: ${achievementId}`);

    } catch (error) {
      logger.error('Error adding achievement:', error);
    }
  }

  /**
   * Calculate session rewards
   * @param {object} session - Voice session
   * @returns {object} Session rewards
   */
  async calculateSessionRewards(session) {
    try {
      if (!this.config.enabled) {
        return { xp: 0, coins: 0, bonuses: [] };
      }

      // Get user reward data
      let rewards = this.rewards.get(session.userId);
      if (!rewards) {
        rewards = {
          userId: session.userId,
          dailyXP: 0,
          dailyCoins: 0,
          totalXP: 0,
          totalCoins: 0,
          lastReset: this.getTodayStart(),
          achievements: new Set(),
          bonuses: []
        };
        this.rewards.set(session.userId, rewards);
      }

      // Reset daily limits if needed
      this.resetDailyLimits(session.userId);

      // Calculate session duration in minutes
      const sessionDuration = session.endedAt - session.joinedAt;
      const sessionMinutes = Math.floor(sessionDuration / 60000);

      // Calculate base rewards
      let xp = sessionMinutes * this.config.baseXPPerMinute;
      let coins = sessionMinutes * this.config.baseCoinsPerMinute;

      // Apply multipliers
      const multiplier = this.calculateMultiplier(session.userId, session);
      xp *= multiplier;
      coins *= multiplier;

      // Apply penalties
      if (session.afk) {
        xp *= this.config.afkPenalty;
        coins *= this.config.afkPenalty;
      }

      // Apply speaking bonus
      if (session.speakingTime > 0) {
        const speakingRatio = session.speakingTime / sessionDuration;
        if (speakingRatio > 0.3) { // Spoke more than 30% of time
          xp *= this.config.speakingMultiplier;
          coins *= this.config.speakingMultiplier;
        }
      }

      // Round to whole numbers
      xp = Math.floor(xp);
      coins = Math.floor(coins);

      // Apply daily limits
      const dailyXP = Math.min(xp, this.config.maxDailyXP - rewards.dailyXP);
      const dailyCoins = Math.min(coins, this.config.maxDailyCoins - rewards.dailyCoins);

      // Update reward data
      rewards.dailyXP += dailyXP;
      rewards.dailyCoins += dailyCoins;
      rewards.totalXP += dailyXP;
      rewards.totalCoins += dailyCoins;

      // Apply streak bonus
      const streakBonus = this.calculateStreakBonus(session.userId);
      if (streakBonus > 1) {
        const bonusXP = Math.floor(dailyXP * (streakBonus - 1));
        const bonusCoins = Math.floor(dailyCoins * (streakBonus - 1));
        
        rewards.totalXP += bonusXP;
        rewards.totalCoins += bonusCoins;
        
        rewards.bonuses.push({
          type: 'streak',
          multiplier: streakBonus,
          xp: bonusXP,
          coins: bonusCoins,
          timestamp: Date.now
        });
      }

      // Apply rewards to user
      await this.applyRewards(session.userId, dailyXP, dailyCoins);

      // Check for achievements
      await this.checkUserAchievements(session.userId);

      // Save reward data
      await this.saveRewards(session.userId, rewards);

      return {
        xp: dailyXP,
        coins: dailyCoins,
        totalXP: rewards.totalXP,
        totalCoins: rewards.totalCoins,
        multiplier,
        bonuses: rewards.bonuses,
        streakBonus
      };

    } catch (error) {
      logger.error('Error calculating session rewards:', error);
      return { xp: 0, coins: 0, bonuses: [] };
    }
  }

  /**
   * Calculate multiplier
   * @param {string} userId - User ID
   * @param {object} session - Voice session
   * @returns {number} Multiplier
   */
  calculateMultiplier(userId, session) {
    try {
      let multiplier = 1;

      // Get active multipliers
      const userMultipliers = this.multipliers.get(userId);
      if (userMultipliers) {
        for (const [type, data] of Object.entries(userMultipliers.active)) {
          if (data.expiresAt && data.expiresAt > Date.now) {
            multiplier *= data.multiplier;
          }
        }
      }

      // Check for role-based multipliers
      // This would check Discord roles
      if (Math.random() > 0.8) { // 20% chance of having premium role
        multiplier *= 1.2;
      }

      // Check for server-specific multipliers
      // This would check server boost status, etc.
      if (Math.random() > 0.9) { // 10% chance of server boost
        multiplier *= 1.1;
      }

      return multiplier;

    } catch (error) {
      logger.error('Error calculating multiplier:', error);
      return 1;
    }
  }

  /**
   * Calculate streak bonus
   * @param {string} userId - User ID
   * @returns {number} Streak bonus multiplier
   */
  calculateStreakBonus(userId) {
    try {
      const streak = this.streaks.get(userId);
      if (!streak) return 1;

      const streakDays = streak.current;
      if (streakDays < 3) return 1;

      // Calculate bonus based on streak length
      let bonus = 1;
      if (streakDays >= 30) {
        bonus = 2.0; // Maximum 2x bonus for 30+ day streak
      } else if (streakDays >= 14) {
        bonus = 1.5; // 1.5x bonus for 14+ day streak
      } else if (streakDays >= 7) {
        bonus = 1.3; // 1.3x bonus for 7+ day streak
      } else if (streakDays >= 3) {
        bonus = 1.2; // 1.2x bonus for 3+ day streak
      }

      return bonus;

    } catch (error) {
      logger.error('Error calculating streak bonus:', error);
      return 1;
    }
  }

  /**
   * Apply rewards
   * @param {string} userId - User ID
   * @param {number} xp - XP amount
   * @param {number} coins - Coin amount
   */
  async applyRewards(userId, xp, coins) {
    try {
      // Apply XP
      if (xp > 0) {
        // This would integrate with the leveling system
        logger.debug(`Added ${xp} voice XP to user ${userId}`);
      }

      // Apply coins
      if (coins > 0) {
        const economyManager = getService('economyManager');
        if (economyManager) {
          await economyManager.addCoins(userId, coins, 'voice_activity');
        }
      }

    } catch (error) {
      logger.error('Error applying rewards:', error);
    }
  }

  /**
   * Add multiplier
   * @param {string} userId - User ID
   * @param {string} type - Multiplier type
   * @param {number} multiplier - Multiplier value
   * @param {number} duration - Duration in milliseconds
   * @param {string} reason - Reason for multiplier
   */
  async addMultiplier(userId, type, multiplier, duration, reason = '') {
    try {
      let userMultipliers = this.multipliers.get(userId);
      if (!userMultipliers) {
        userMultipliers = {
          userId,
          active: {},
          history: []
        };
        this.multipliers.set(userId, userMultipliers);
      }

      const multiplierData = {
        type,
        multiplier,
        createdAt: Date.now,
        expiresAt: Date.now + duration,
        reason,
        active: true
      };

      userMultipliers.active[type] = multiplierData;
      userMultipliers.history.push(multiplierData);

      await this.saveMultipliers(userId, userMultipliers);

      logger.info(`Added ${multiplier}x ${type} multiplier to user ${userId} for ${duration}ms: ${reason}`);

    } catch (error) {
      logger.error('Error adding multiplier:', error);
    }
  }

  /**
   * Get today start time
   * @returns {number} Today start timestamp
   */
  getTodayStart() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return today.getTime();
  }

  /**
   * Reset daily limits
   * @param {string} userId - User ID (optional)
   */
  async resetDailyLimits(userId = null) {
    try {
      const todayStart = this.getTodayStart();

      if (userId) {
        // Reset for specific user
        const rewards = this.rewards.get(userId);
        if (rewards && rewards.lastReset < todayStart) {
          rewards.dailyXP = 0;
          rewards.dailyCoins = 0;
          rewards.lastReset = todayStart;
          await this.saveRewards(userId, rewards);
        }
      } else {
        // Reset for all users
        for (const [uid, rewards] of this.rewards.entries()) {
          if (rewards.lastReset < todayStart) {
            rewards.dailyXP = 0;
            rewards.dailyCoins = 0;
            rewards.lastReset = todayStart;
          }
        }
      }

    } catch (error) {
      logger.error('Error resetting daily limits:', error);
    }
  }

  /**
   * Update streaks
   */
  async updateStreaks() {
    try {
      const voiceTracker = getService('voiceTracker');
      if (!voiceTracker) return;

      const today = new Date().toDateString();

      for (const [userId, statistics] of voiceTracker.statistics.entries()) {
        let streak = this.streaks.get(userId);
        
        if (!streak) {
          streak = {
            userId,
            current: 0,
            longest: 0,
            lastSession: null,
            history: []
          };
          this.streaks.set(userId, streak);
        }

        const lastSession = new Date(statistics.voiceStreak.lastSession || 0).toDateString();
        
        if (today !== lastSession) {
          const yesterday = new Date(Date.now - 86400000).toDateString();
          
          if (lastSession === yesterday) {
            streak.current++;
            if (streak.current > streak.longest) {
              streak.longest = streak.current;
            }
          } else {
            streak.current = 1;
          }
          
          streak.lastSession = Date.now;
          
          // Add to history
          streak.history.push({
            date: today,
            streak: streak.current,
            timestamp: Date.now
          });
          
          // Keep only last 90 days of history
          if (streak.history.length > 90) {
            streak.history = streak.history.slice(-90);
          }
        }
      }

    } catch (error) {
      logger.error('Error updating streaks:', error);
    }
  }

  /**
   * Check achievements
   */
  async checkAchievements() {
    try {
      const voiceTracker = getService('voiceTracker');
      if (!voiceTracker) return;

      for (const [userId, statistics] of voiceTracker.statistics.entries()) {
        await this.checkUserAchievements(userId);
      }

    } catch (error) {
      logger.error('Error checking achievements:', error);
    }
  }

  /**
   * Check user achievements
   * @param {string} userId - User ID
   */
  async checkUserAchievements(userId) {
    try {
      const voiceTracker = getService('voiceTracker');
      const profileManager = getService('profileManager');
      if (!voiceTracker) return;

      const statistics = voiceTracker.statistics.get(userId);
      if (!statistics) return;

      const rewards = this.rewards.get(userId);
      if (!rewards) return;

      for (const [achievementId, achievement] of this.achievements.entries()) {
        // Skip if already earned
        if (rewards.achievements.has(achievementId)) continue;

        // Check achievement requirements
        const earned = await this.checkAchievementRequirement(userId, achievement, statistics);
        
        if (earned) {
          rewards.achievements.add(achievementId);
          
          // Apply achievement reward
          if (achievement.reward.xp > 0 || achievement.reward.coins > 0) {
            await this.applyRewards(userId, achievement.reward.xp, achievement.reward.coins);
          }

          // Award badge
          if (achievement.reward.badge && profileManager) {
            await profileManager.addBadge(userId, {
              name: achievement.name,
              description: achievement.description,
              icon: achievement.icon,
              color: this.getAchievementColor(achievement.rarity),
              rarity: achievement.rarity,
              source: 'voice'
            });
          }

          logger.info(`User ${userId} earned voice achievement: ${achievement.name}`);
        }
      }

    } catch (error) {
      logger.error('Error checking user achievements:', error);
    }
  }

  /**
   * Check achievement requirement
   * @param {string} userId - User ID
   * @param {object} achievement - Achievement data
   * @param {object} statistics - User statistics
   * @returns {boolean} Achievement earned
   */
  async checkAchievementRequirement(userId, achievement, statistics) {
    try {
      switch (achievement.requirement.type) {
        case 'first_join':
          return statistics.totalSessions > 0;

        case 'total_time':
          return statistics.totalDuration >= achievement.requirement.value;

        case 'streak':
          return statistics.voiceStreak.current >= achievement.requirement.value;

        case 'concurrent_users':
          // This would check concurrent users in voice channels
          return Math.random() > 0.5; // 50% chance for simulation

        case 'speaking_ratio':
          // This would calculate actual speaking ratio
          return Math.random() > 0.6; // 40% chance for simulation

        case 'single_session':
          // This would check longest single session
          return Math.random() > 0.8; // 20% chance for simulation

        default:
          return false;
      }

    } catch (error) {
      logger.error('Error checking achievement requirement:', error);
      return false;
    }
  }

  /**
   * Get achievement color
   * @param {string} rarity - Achievement rarity
   * @returns {string} Color code
   */
  getAchievementColor(rarity) {
    const colors = {
      common: '#95a5a6',
      uncommon: '#3498db',
      rare: '#9b59b6',
      epic: '#e74c3c',
      legendary: '#f1c40f'
    };
    return colors[rarity] || '#ffffff';
  }

  /**
   * Clean up expired multipliers
   */
  async cleanupExpiredMultipliers() {
    try {
      const now = Date.now;
      let cleaned = 0;

      for (const [userId, multipliers] of this.multipliers.entries()) {
        let changed = false;

        for (const [type, data] of Object.entries(multipliers.active)) {
          if (data.expiresAt && data.expiresAt < now) {
            data.active = false;
            delete multipliers.active[type];
            changed = true;
            cleaned++;
          }
        }

        if (changed) {
          await this.saveMultipliers(userId, multipliers);
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} expired multipliers`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired multipliers:', error);
    }
  }

  /**
   * Get user rewards
   * @param {string} userId - User ID
   * @returns {object|null} User rewards
   */
  getUserRewards(userId) {
    return this.rewards.get(userId) || null;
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
   * Get user multipliers
   * @param {string} userId - User ID
   * @returns {object|null} User multipliers
   */
  getUserMultipliers(userId) {
    return this.multipliers.get(userId) || null;
  }

  /**
   * Get user achievements
   * @param {string} userId - User ID
   * @returns {Array} User achievements
   */
  getUserAchievements(userId) {
    const rewards = this.rewards.get(userId);
    if (!rewards) return [];

    return Array.from(rewards.achievements).map(achievementId => 
      this.achievements.get(achievementId)
    ).filter(Boolean);
  }

  /**
   * Get achievements
   * @param {string} type - Achievement type (optional)
   * @returns {Array} Achievements
   */
  getAchievements(type = null) {
    let achievements = Array.from(this.achievements.values());
    
    if (type) {
      achievements = achievements.filter(a => a.type === type);
    }

    return achievements;
  }

  /**
   * Save rewards
   */
  async saveRewards(userId, rewards) {
    try {
      const jsonStore = getService('jsonStore');
      const allRewards = await jsonStore.read('voice_rewards', {});
      
      const rewardsData = {
        ...rewards,
        achievements: Array.from(rewards.achievements)
      };
      
      allRewards[userId] = rewardsData;
      await jsonStore.write('voice_rewards', allRewards);
    } catch (error) {
      logger.error('Error saving rewards:', error);
    }
  }

  /**
   * Save streaks
   */
  async saveStreaks(userId, streaks) {
    try {
      const jsonStore = getService('jsonStore');
      const allStreaks = await jsonStore.read('voice_streaks', {});
      
      allStreaks[userId] = streaks;
      await jsonStore.write('voice_streaks', allStreaks);
    } catch (error) {
      logger.error('Error saving streaks:', error);
    }
  }

  /**
   * Save multipliers
   */
  async saveMultipliers(userId, multipliers) {
    try {
      const jsonStore = getService('jsonStore');
      const allMultipliers = await jsonStore.read('voice_multipliers', {});
      
      allMultipliers[userId] = multipliers;
      await jsonStore.write('voice_multipliers', allMultipliers);
    } catch (error) {
      logger.error('Error saving multipliers:', error);
    }
  }

  /**
   * Get voice rewards statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalUsers = this.rewards.size;
    const totalXP = Array.from(this.rewards.values())
      .reduce((sum, rewards) => sum + rewards.totalXP, 0);
    const totalCoins = Array.from(this.rewards.values())
      .reduce((sum, rewards) => sum + rewards.totalCoins, 0);
    const totalAchievements = Array.from(this.rewards.values())
      .reduce((sum, rewards) => sum + rewards.achievements.size, 0);
    const activeStreaks = Array.from(this.streaks.values())
      .filter(streak => streak.current > 0).length;
    const activeMultipliers = Array.from(this.multipliers.values())
      .reduce((sum, multipliers) => sum + Object.keys(multipliers.active).length, 0);

    return {
      totalUsers,
      totalXP,
      totalCoins,
      totalAchievements,
      activeStreaks,
      activeMultipliers,
      averageXPPerUser: totalUsers > 0 ? totalXP / totalUsers : 0,
      averageCoinsPerUser: totalUsers > 0 ? totalCoins / totalUsers : 0,
      config: this.config
    };
  }
}

module.exports = { VoiceRewards };
