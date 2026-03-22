/**
 * =============================================================================
 *  Achievement Manager
 *  Achievement system with badges, rewards, and progression tracking
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class AchievementManager {
  constructor() {
    this.achievements = new Map(); // achievementId -> achievement data
    this.userAchievements = new Map(); // userId -> user achievements
    this.achievementProgress = new Map(); // userId -> progress data
    this.badges = new Map(); // badgeId -> badge data
    this.config = {
      enabled: true,
      autoAward: true,
      notificationEnabled: true,
      progressTracking: true,
      maxAchievementsPerUser: 200
    };
  }

  /**
   * Initialize achievement manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load achievements
      await this.loadAchievements();
      
      // Load user achievements
      await this.loadUserAchievements();
      
      // Load achievement progress
      await this.loadAchievementProgress();
      
      // Load badges
      await this.loadBadges();
      
      // Setup default achievements
      this.setupDefaultAchievements();
      
      // Setup default badges
      this.setupDefaultBadges();
      
      // Setup achievement intervals
      this.setupAchievementIntervals();
      
      logger.info('Achievement manager initialized');
    } catch (error) {
      logger.error('Failed to initialize achievement manager:', error);
      throw error;
    }
  }

  /**
   * Load achievement configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('achievement_manager_config', {
        enabled: true,
        autoAward: true,
        notificationEnabled: true,
        progressTracking: true,
        maxAchievementsPerUser: 200,
        features: {
          achievements: true,
          badges: true,
          progression: true,
          rewards: true,
          notifications: true
        },
        categories: {
          games: true,
          social: true,
          economy: true,
          moderation: true,
          special: true,
          seasonal: true
        },
        rewards: {
          coins: true,
          xp: true,
          titles: true,
          colors: true,
          roles: true
        },
        difficulty: {
          bronze: { points: 10, color: '#CD7F32' },
          silver: { points: 25, color: '#C0C0C0' },
          gold: { points: 50, color: '#FFD700' },
          platinum: { points: 100, color: '#E5E4E2' },
          diamond: { points: 200, color: '#B9F2FF' }
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Achievement manager configuration loaded');
    } catch (error) {
      logger.error('Error loading achievement manager configuration:', error);
    }
  }

  /**
   * Load achievements
   */
  async loadAchievements() {
    try {
      const jsonStore = getService('jsonStore');
      const achievements = await jsonStore.read('achievement_manager_achievements', {});
      
      for (const [achievementId, achievementData] of Object.entries(achievements)) {
        this.achievements.set(achievementId, achievementData);
      }
      
      logger.debug(`Loaded ${this.achievements.size} achievements`);
    } catch (error) {
      logger.error('Error loading achievements:', error);
    }
  }

  /**
   * Load user achievements
   */
  async loadUserAchievements() {
    try {
      const jsonStore = getService('jsonStore');
      const userAchievements = await jsonStore.read('user_achievements', {});
      
      for (const [userId, achievementData] of Object.entries(userAchievements)) {
        this.userAchievements.set(userId, achievementData);
      }
      
      logger.debug(`Loaded ${this.userAchievements.size} user achievement records`);
    } catch (error) {
      logger.error('Error loading user achievements:', error);
    }
  }

  /**
   * Load achievement progress
   */
  async loadAchievementProgress() {
    try {
      const jsonStore = getService('jsonStore');
      const achievementProgress = await jsonStore.read('achievement_progress', {});
      
      for (const [userId, progressData] of Object.entries(achievementProgress)) {
        this.achievementProgress.set(userId, progressData);
      }
      
      logger.debug(`Loaded ${this.achievementProgress.size} user achievement progress records`);
    } catch (error) {
      logger.error('Error loading achievement progress:', error);
    }
  }

  /**
   * Load badges
   */
  async loadBadges() {
    try {
      const jsonStore = getService('jsonStore');
      const badges = await jsonStore.read('achievement_badges', {});
      
      for (const [badgeId, badgeData] of Object.entries(badges)) {
        this.badges.set(badgeId, badgeData);
      }
      
      logger.debug(`Loaded ${this.badges.size} badges`);
    } catch (error) {
      logger.error('Error loading badges:', error);
    }
  }

  /**
   * Setup default achievements
   */
  setupDefaultAchievements() {
    // Game achievements
    this.addAchievement('first_game', {
      name: 'First Steps',
      description: 'Play your first mini-game',
      category: 'games',
      difficulty: 'bronze',
      type: 'milestone',
      requirements: {
        gamesPlayed: 1
      },
      rewards: {
        coins: 50,
        xp: 25,
        badge: 'gamer'
      },
      hidden: false,
      secret: false
    });

    this.addAchievement('game_master_100', {
      name: 'Game Master',
      description: 'Play 100 mini-games',
      category: 'games',
      difficulty: 'silver',
      type: 'milestone',
      requirements: {
        gamesPlayed: 100
      },
      rewards: {
        coins: 500,
        xp: 250,
        title: 'Game Master'
      },
      hidden: false,
      secret: false
    });

    this.addAchievement('perfect_score_10', {
      name: 'Perfectionist',
      description: 'Get a perfect score in 10 different games',
      category: 'games',
      difficulty: 'gold',
      type: 'milestone',
      requirements: {
        perfectScores: 10
      },
      rewards: {
        coins: 1000,
        xp: 500,
        badge: 'perfectionist'
      },
      hidden: false,
      secret: false
    });

    // Social achievements
    this.addAchievement('social_butterfly', {
      name: 'Social Butterfly',
      description: 'Send 1000 messages',
      category: 'social',
      difficulty: 'bronze',
      type: 'milestone',
      requirements: {
        messagesSent: 1000
      },
      rewards: {
        coins: 100,
        xp: 50,
        badge: 'social'
      },
      hidden: false,
      secret: false
    });

    this.addAchievement('voice_champion', {
      name: 'Voice Champion',
      description: 'Spend 100 hours in voice channels',
      category: 'social',
      difficulty: 'gold',
      type: 'milestone',
      requirements: {
        voiceTime: 360000000 // 100 hours in ms
      },
      rewards: {
        coins: 2000,
        xp: 1000,
        title: 'Voice Champion'
      },
      hidden: false,
      secret: false
    });

    // Economy achievements
    this.addAchievement('coin_collector_1000', {
      name: 'Coin Collector',
      description: 'Earn 1000 coins',
      category: 'economy',
      difficulty: 'bronze',
      type: 'milestone',
      requirements: {
        coinsEarned: 1000
      },
      rewards: {
        coins: 200,
        xp: 100,
        badge: 'collector'
      },
      hidden: false,
      secret: false
    });

    this.addAchievement('wealthy_10000', {
      name: 'Wealthy',
      description: 'Earn 10000 coins',
      category: 'economy',
      difficulty: 'silver',
      type: 'milestone',
      requirements: {
        coinsEarned: 10000
      },
      rewards: {
        coins: 1000,
        xp: 500,
        title: 'Wealthy'
      },
      hidden: false,
      secret: false
    });

    this.addAchievement('millionaire', {
      name: 'Millionaire',
      description: 'Have 1,000,000 coins at once',
      category: 'economy',
      difficulty: 'diamond',
      type: 'milestone',
      requirements: {
        maxBalance: 1000000
      },
      rewards: {
        coins: 10000,
        xp: 5000,
        badge: 'millionaire',
        title: 'Millionaire'
      },
      hidden: false,
      secret: false
    });

    // Special achievements
    this.addAchievement('early_adopter', {
      name: 'Early Adopter',
      description: 'Join the bot within the first week of launch',
      category: 'special',
      difficulty: 'gold',
      type: 'special',
      requirements: {
        joinDate: 'early'
      },
      rewards: {
        coins: 500,
        xp: 250,
        badge: 'early_adopter',
        title: 'Early Adopter'
      },
      hidden: false,
      secret: false
    });

    this.addAchievement('quest_master', {
      name: 'Quest Master',
      description: 'Complete 100 quests',
      category: 'special',
      difficulty: 'platinum',
      type: 'milestone',
      requirements: {
        questsCompleted: 100
      },
      rewards: {
        coins: 5000,
        xp: 2500,
        badge: 'quest_master',
        title: 'Quest Master'
      },
      hidden: false,
      secret: false
    });

    // Secret achievements
    this.addAchievement('easter_egg', {
      name: 'Easter Egg Hunter',
      description: 'Find a secret command',
      category: 'special',
      difficulty: 'silver',
      type: 'secret',
      requirements: {
        secretCommand: 1
      },
      rewards: {
        coins: 300,
        xp: 150,
        badge: 'secret_hunter'
      },
      hidden: true,
      secret: true
    });

    logger.debug('Setup default achievements');
  }

  /**
   * Setup default badges
   */
  setupDefaultBadges() {
    this.addBadge('gamer', {
      name: 'Gamer',
      description: 'Awarded for playing your first game',
      icon: '🎮',
      color: '#00ff00',
      rarity: 'common'
    });

    this.addBadge('perfectionist', {
      name: 'Perfectionist',
      description: 'Awarded for achieving perfection',
      icon: '⭐',
      color: '#ffd700',
      rarity: 'rare'
    });

    this.addBadge('social', {
      name: 'Social',
      description: 'Awarded for being social',
      icon: '💬',
      color: '#00bfff',
      rarity: 'common'
    });

    this.addBadge('collector', {
      name: 'Collector',
      description: 'Awarded for collecting coins',
      icon: '💰',
      color: '#ffa500',
      rarity: 'common'
    });

    this.addBadge('millionaire', {
      name: 'Millionaire',
      description: 'Awarded for becoming a millionaire',
      icon: '💎',
      color: '#ff1493',
      rarity: 'legendary'
    });

    this.addBadge('early_adopter', {
      name: 'Early Adopter',
      description: 'Awarded to early supporters',
      icon: '🌟',
      color: '#ff69b4',
      rarity: 'epic'
    });

    this.addBadge('quest_master', {
      name: 'Quest Master',
      description: 'Awarded for completing many quests',
      icon: '🏆',
      color: '#9370db',
      rarity: 'epic'
    });

    this.addBadge('secret_hunter', {
      name: 'Secret Hunter',
      description: 'Awarded for finding secrets',
      icon: '🔍',
      color: '#8b4513',
      rarity: 'rare'
    });

    logger.debug('Setup default badges');
  }

  /**
   * Setup achievement intervals
   */
  setupAchievementIntervals() {
    // Check for achievements periodically
    setInterval(() => {
      this.processAchievements();
    }, 60000); // Every minute

    // Save progress periodically
    setInterval(() => {
      this.saveAchievementProgress();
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
        category: achievement.category,
        difficulty: achievement.difficulty,
        type: achievement.type,
        requirements: achievement.requirements,
        rewards: achievement.rewards,
        hidden: achievement.hidden || false,
        secret: achievement.secret || false,
        created: Date.now,
        active: true
      };

      this.achievements.set(achievementId, achievementData);
      logger.info(`Added achievement: ${achievementId}`);

    } catch (error) {
      logger.error('Error adding achievement:', error);
    }
  }

  /**
   * Add badge
   * @param {string} badgeId - Badge ID
   * @param {object} badge - Badge data
   */
  addBadge(badgeId, badge) {
    try {
      const badgeData = {
        id: badgeId,
        name: badge.name,
        description: badge.description,
        icon: badge.icon,
        color: badge.color,
        rarity: badge.rarity,
        created: Date.now,
        active: true
      };

      this.badges.set(badgeId, badgeData);
      logger.info(`Added badge: ${badgeId}`);

    } catch (error) {
      logger.error('Error adding badge:', error);
    }
  }

  /**
   * Check achievements for user
   * @param {string} userId - User ID
   * @param {object} session - Game session data
   */
  async checkAchievements(userId, session) {
    try {
      const userAchievements = this.getUserAchievements(userId);
      const progress = this.getAchievementProgress(userId);

      // Check each achievement
      for (const [achievementId, achievement] of this.achievements.entries()) {
        // Skip if already earned
        if (userAchievements.earned?.includes(achievementId)) {
          continue;
        }

        // Check if this session could trigger this achievement
        if (this.canTriggerAchievement(achievement, session)) {
          await this.updateAchievementProgress(userId, achievementId, session);
        }
      }

    } catch (error) {
      logger.error('Error checking achievements:', error);
    }
  }

  /**
   * Check if session can trigger achievement
   * @param {object} achievement - Achievement data
   * @param {object} session - Game session data
   * @returns {boolean} Can trigger
   */
  canTriggerAchievement(achievement, session) {
    const triggers = {
      'gamesPlayed': ['game_completed'],
      'perfectScores': ['perfect_game'],
      'messagesSent': ['message_sent'],
      'voiceTime': ['voice_time'],
      'coinsEarned': ['coins_earned'],
      'questsCompleted': ['quest_completed'],
      'secretCommand': ['secret_command']
    };

    for (const [requirement, actions] of Object.entries(triggers)) {
      if (achievement.requirements[requirement] && actions.includes(session.action)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Update achievement progress
   * @param {string} userId - User ID
   * @param {string} achievementId - Achievement ID
   * @param {object} session - Game session data
   */
  async updateAchievementProgress(userId, achievementId, session) {
    try {
      const achievement = this.achievements.get(achievementId);
      if (!achievement) return;

      const progress = this.getAchievementProgress(userId);
      
      // Initialize progress for this achievement
      if (!progress[achievementId]) {
        progress[achievementId] = {
          started: Date.now,
          current: {},
          completed: false
        };
      }

      const achievementProgress = progress[achievementId];

      // Update progress based on session
      for (const [requirement, target] of Object.entries(achievement.requirements)) {
        if (this.sessionMatchesRequirement(session, requirement)) {
          const increment = this.getProgressIncrement(session, requirement);
          achievementProgress.current[requirement] = 
            (achievementProgress.current[requirement] || 0) + increment;
        }
      }

      // Check if achievement is completed
      let completed = true;
      for (const [requirement, target] of Object.entries(achievement.requirements)) {
        if ((achievementProgress.current[requirement] || 0) < target) {
          completed = false;
          break;
        }
      }

      if (completed && !achievementProgress.completed) {
        achievementProgress.completed = true;
        achievementProgress.completedAt = Date.now;
        
        // Award achievement
        await this.awardAchievement(userId, achievementId);
      }

      // Save progress
      this.achievementProgress.set(userId, progress);

    } catch (error) {
      logger.error('Error updating achievement progress:', error);
    }
  }

  /**
   * Check if session matches requirement
   * @param {object} session - Game session data
   * @param {string} requirement - Requirement type
   * @returns {boolean} Match result
   */
  sessionMatchesRequirement(session, requirement) {
    const mappings = {
      'gamesPlayed': session.action === 'game_completed',
      'perfectScores': session.action === 'perfect_game',
      'messagesSent': session.action === 'message_sent',
      'voiceTime': session.action === 'voice_time',
      'coinsEarned': session.action === 'coins_earned',
      'questsCompleted': session.action === 'quest_completed',
      'secretCommand': session.action === 'secret_command'
    };

    return mappings[requirement] || false;
  }

  /**
   * Get progress increment
   * @param {object} session - Game session data
   * @param {string} requirement - Requirement type
   * @returns {number} Progress increment
   */
  getProgressIncrement(session, requirement) {
    const increments = {
      'gamesPlayed': 1,
      'perfectScores': session.perfect ? 1 : 0,
      'messagesSent': 1,
      'voiceTime': session.voiceTime || 0,
      'coinsEarned': session.coins || 0,
      'questsCompleted': 1,
      'secretCommand': 1
    };

    return increments[requirement] || 0;
  }

  /**
   * Award achievement to user
   * @param {string} userId - User ID
   * @param {string} achievementId - Achievement ID
   */
  async awardAchievement(userId, achievementId) {
    try {
      const achievement = this.achievements.get(achievementId);
      if (!achievement) return;

      const userAchievements = this.getUserAchievements(userId);
      
      // Add to earned achievements
      if (!userAchievements.earned) {
        userAchievements.earned = [];
      }
      
      if (!userAchievements.earned.includes(achievementId)) {
        userAchievements.earned.push(achievementId);
        userAchievements.totalEarned = (userAchievements.totalEarned || 0) + 1;
        userAchievements.lastEarned = Date.now;
        userAchievements.points = (userAchievements.points || 0) + 
          this.config.difficulty[achievement.difficulty]?.points || 0;
      }

      // Update user achievements
      this.userAchievements.set(userId, userAchievements);
      await this.saveUserAchievements(userId, userAchievements);

      // Process rewards
      await this.processAchievementRewards(userId, achievement);

      // Send notification
      if (this.config.notificationEnabled) {
        await this.sendAchievementNotification(userId, achievement);
      }

      logger.info(`Awarded achievement ${achievementId} to user ${userId}`);

    } catch (error) {
      logger.error('Error awarding achievement:', error);
    }
  }

  /**
   * Process achievement rewards
   * @param {string} userId - User ID
   * @param {object} achievement - Achievement data
   */
  async processAchievementRewards(userId, achievement) {
    try {
      const economyManager = getService('economyManager');
      
      // Apply coin rewards
      if (achievement.rewards.coins) {
        await economyManager.addCoins(userId, achievement.rewards.coins, `achievement:${achievement.id}`);
      }

      // Apply XP rewards
      if (achievement.rewards.xp) {
        // Add XP logic here
        logger.debug(`Added ${achievement.rewards.xp} XP to user ${userId} for achievement ${achievement.id}`);
      }

      // Apply title rewards
      if (achievement.rewards.title) {
        await this.grantTitle(userId, achievement.rewards.title);
      }

      // Apply badge rewards
      if (achievement.rewards.badge) {
        await this.grantBadge(userId, achievement.rewards.badge);
      }

    } catch (error) {
      logger.error('Error processing achievement rewards:', error);
    }
  }

  /**
   * Send achievement notification
   * @param {string} userId - User ID
   * @param {object} achievement - Achievement data
   */
  async sendAchievementNotification(userId, achievement) {
    try {
      // This would send a notification to the user
      // In a real implementation, this would send a Discord message or notification
      logger.info(`Achievement notification sent to user ${userId}: ${achievement.name}`);
    } catch (error) {
      logger.error('Error sending achievement notification:', error);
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
   * Grant badge to user
   * @param {string} userId - User ID
   * @param {string} badgeId - Badge ID
   */
  async grantBadge(userId, badgeId) {
    try {
      const userAchievements = this.getUserAchievements(userId);
      
      if (!userAchievements.badges) {
        userAchievements.badges = [];
      }
      
      if (!userAchievements.badges.includes(badgeId)) {
        userAchievements.badges.push(badgeId);
        await this.saveUserAchievements(userId, userAchievements);
      }

      logger.info(`Granted badge "${badgeId}" to user ${userId}`);
    } catch (error) {
      logger.error('Error granting badge:', error);
    }
  }

  /**
   * Process achievements for all users
   */
  async processAchievements() {
    try {
      if (!this.config.autoAward) {
        return;
      }

      // This would process achievements for all active users
      logger.debug('Achievement processing completed');
    } catch (error) {
      logger.error('Error processing achievements:', error);
    }
  }

  /**
   * Get user achievements
   * @param {string} userId - User ID
   * @returns {object} User achievements
   */
  getUserAchievements(userId) {
    return this.userAchievements.get(userId) || {
      userId,
      earned: [],
      badges: [],
      totalEarned: 0,
      points: 0,
      lastEarned: null
    };
  }

  /**
   * Get achievement progress
   * @param {string} userId - User ID
   * @returns {object} Achievement progress
   */
  getAchievementProgress(userId) {
    return this.achievementProgress.get(userId) || {};
  }

  /**
   * Get all achievements
   * @param {object} filters - Achievement filters
   * @returns {Array} Achievements
   */
  getAllAchievements(filters = {}) {
    let achievements = Array.from(this.achievements.values());

    // Apply filters
    if (filters.category) {
      achievements = achievements.filter(a => a.category === filters.category);
    }

    if (filters.difficulty) {
      achievements = achievements.filter(a => a.difficulty === filters.difficulty);
    }

    if (filters.type) {
      achievements = achievements.filter(a => a.type === filters.type);
    }

    if (filters.hidden !== undefined) {
      achievements = achievements.filter(a => a.hidden === filters.hidden);
    }

    return achievements;
  }

  /**
   * Get user earned achievements
   * @param {string} userId - User ID
   * @returns {Array} Earned achievements
   */
  getUserEarnedAchievements(userId) {
    const userAchievements = this.getUserAchievements(userId);
    const earnedIds = userAchievements.earned || [];
    
    return Array.from(this.achievements.values())
      .filter(achievement => earnedIds.includes(achievement.id));
  }

  /**
   * Get achievement statistics
   * @param {string} userId - User ID
   * @returns {object} Achievement statistics
   */
  getAchievementStatistics(userId) {
    const userAchievements = this.getUserAchievements(userId);
    const earnedAchievements = this.getUserEarnedAchievements(userId);
    
    const categoryStats = {};
    const difficultyStats = {};
    
    for (const achievement of earnedAchievements) {
      categoryStats[achievement.category] = (categoryStats[achievement.category] || 0) + 1;
      difficultyStats[achievement.difficulty] = (difficultyStats[achievement.difficulty] || 0) + 1;
    }

    return {
      totalEarned: userAchievements.totalEarned || 0,
      totalPoints: userAchievements.points || 0,
      categoryStats,
      difficultyStats,
      completionRate: (userAchievements.totalEarned / this.achievements.size) * 100
    };
  }

  /**
   * Save user achievements
   */
  async saveUserAchievements(userId, userAchievements) {
    try {
      const jsonStore = getService('jsonStore');
      const allUserAchievements = await jsonStore.read('user_achievements', {});
      
      allUserAchievements[userId] = userAchievements;
      await jsonStore.write('user_achievements', allUserAchievements);
    } catch (error) {
      logger.error('Error saving user achievements:', error);
    }
  }

  /**
   * Save achievement progress
   */
  async saveAchievementProgress() {
    try {
      const jsonStore = getService('jsonStore');
      const allProgress = {};
      
      for (const [userId, progress] of this.achievementProgress.entries()) {
        allProgress[userId] = progress;
      }
      
      await jsonStore.write('achievement_progress', allProgress);
    } catch (error) {
      logger.error('Error saving achievement progress:', error);
    }
  }

  /**
   * Get achievement manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalEarned = Array.from(this.userAchievements.values())
      .reduce((sum, userAch) => sum + (userAch.totalEarned || 0), 0);

    return {
      totalAchievements: this.achievements.size,
      totalBadges: this.badges.size,
      totalUserAchievements: this.userAchievements.size,
      totalEarned,
      averageAchievementsPerUser: this.userAchievements.size > 0 ? 
        totalEarned / this.userAchievements.size : 0,
      config: this.config
    };
  }
}

module.exports = { AchievementManager };
