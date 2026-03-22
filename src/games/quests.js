/**
 * =============================================================================
 *  Quest Manager
 *  Daily/weekly quests, missions, and achievement system
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class QuestManager {
  constructor() {
    this.quests = new Map(); // questId -> quest data
    this.userQuests = new Map(); // userId -> user quests
    this.questProgress = new Map(); // userId -> progress data
    this.questRewards = new Map(); // questId -> reward data
    this.config = {
      enabled: true,
      maxDailyQuests: 5,
      maxWeeklyQuests: 3,
      dailyResetHour: 0, // Midnight UTC
      weeklyResetDay: 1, // Monday
      questRefreshInterval: 3600000, // 1 hour
      difficultyScaling: true
    };
  }

  /**
   * Initialize quest manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load quests
      await this.loadQuests();
      
      // Load user quests
      await this.loadUserQuests();
      
      // Load quest progress
      await this.loadQuestProgress();
      
      // Load quest rewards
      await this.loadQuestRewards();
      
      // Setup default quests
      this.setupDefaultQuests();
      
      // Setup quest intervals
      this.setupQuestIntervals();
      
      // Check for quest resets
      await this.checkQuestResets();
      
      logger.info('Quest manager initialized');
    } catch (error) {
      logger.error('Failed to initialize quest manager:', error);
      throw error;
    }
  }

  /**
   * Load quest configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('quest_manager_config', {
        enabled: true,
        maxDailyQuests: 5,
        maxWeeklyQuests: 3,
        dailyResetHour: 0,
        weeklyResetDay: 1,
        questRefreshInterval: 3600000,
        difficultyScaling: true,
        features: {
          daily: true,
          weekly: true,
          special: true,
          seasonal: true,
          achievements: true
        },
        quests: {
          games: true,
          social: true,
          economy: true,
          moderation: true,
          custom: true
        },
        rewards: {
          coins: true,
          xp: true,
          items: true,
          titles: true,
          badges: true
        },
        difficulty: {
          easy: { multiplier: 1.0, weight: 40 },
          normal: { multiplier: 1.5, weight: 35 },
          hard: { multiplier: 2.0, weight: 20 },
          expert: { multiplier: 3.0, weight: 5 }
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Quest manager configuration loaded');
    } catch (error) {
      logger.error('Error loading quest manager configuration:', error);
    }
  }

  /**
   * Load quests
   */
  async loadQuests() {
    try {
      const jsonStore = getService('jsonStore');
      const quests = await jsonStore.read('quest_manager_quests', {});
      
      for (const [questId, questData] of Object.entries(quests)) {
        this.quests.set(questId, questData);
      }
      
      logger.debug(`Loaded ${this.quests.size} quests`);
    } catch (error) {
      logger.error('Error loading quests:', error);
    }
  }

  /**
   * Load user quests
   */
  async loadUserQuests() {
    try {
      const jsonStore = getService('jsonStore');
      const userQuests = await jsonStore.read('user_quests', {});
      
      for (const [userId, questData] of Object.entries(userQuests)) {
        this.userQuests.set(userId, questData);
      }
      
      logger.debug(`Loaded ${this.userQuests.size} user quest assignments`);
    } catch (error) {
      logger.error('Error loading user quests:', error);
    }
  }

  /**
   * Load quest progress
   */
  async loadQuestProgress() {
    try {
      const jsonStore = getService('jsonStore');
      const questProgress = await jsonStore.read('quest_progress', {});
      
      for (const [userId, progressData] of Object.entries(questProgress)) {
        this.questProgress.set(userId, progressData);
      }
      
      logger.debug(`Loaded ${this.questProgress.size} user quest progress records`);
    } catch (error) {
      logger.error('Error loading quest progress:', error);
    }
  }

  /**
   * Load quest rewards
   */
  async loadQuestRewards() {
    try {
      const jsonStore = getService('jsonStore');
      const questRewards = await jsonStore.read('quest_rewards', {});
      
      for (const [questId, rewardData] of Object.entries(questRewards)) {
        this.questRewards.set(questId, rewardData);
      }
      
      logger.debug(`Loaded ${this.questRewards.size} quest reward configurations`);
    } catch (error) {
      logger.error('Error loading quest rewards:', error);
    }
  }

  /**
   * Setup default quests
   */
  setupDefaultQuests() {
    // Daily quests
    this.addQuest('daily_games_3', {
      name: 'Gaming Enthusiast',
      description: 'Play 3 mini-games today',
      type: 'daily',
      category: 'games',
      difficulty: 'easy',
      requirements: {
        gamesPlayed: 3
      },
      rewards: {
        coins: 50,
        xp: 25
      },
      timeLimit: 86400000, // 24 hours
      repeatable: true
    });

    this.addQuest('daily_messages_50', {
      name: 'Chatty',
      description: 'Send 50 messages today',
      type: 'daily',
      category: 'social',
      difficulty: 'easy',
      requirements: {
        messagesSent: 50
      },
      rewards: {
        coins: 30,
        xp: 15
      },
      timeLimit: 86400000,
      repeatable: true
    });

    this.addQuest('daily_coins_100', {
      name: 'Coin Collector',
      description: 'Earn 100 coins today',
      type: 'daily',
      category: 'economy',
      difficulty: 'normal',
      requirements: {
        coinsEarned: 100
      },
      rewards: {
        coins: 75,
        xp: 35
      },
      timeLimit: 86400000,
      repeatable: true
    });

    this.addQuest('daily_reactions_100', {
      name: 'Emoji Master',
      description: 'React to 100 messages today',
      type: 'daily',
      category: 'social',
      difficulty: 'normal',
      requirements: {
        reactions: 100
      },
      rewards: {
        coins: 40,
        xp: 20
      },
      timeLimit: 86400000,
      repeatable: true
    });

    this.addQuest('daily_voice_30', {
      name: 'Voice Chat',
      description: 'Spend 30 minutes in voice channels today',
      type: 'daily',
      category: 'social',
      difficulty: 'normal',
      requirements: {
        voiceTime: 1800000 // 30 minutes in ms
      },
      rewards: {
        coins: 60,
        xp: 30
      },
      timeLimit: 86400000,
      repeatable: true
    });

    // Weekly quests
    this.addQuest('weekly_games_20', {
      name: 'Game Master',
      description: 'Play 20 mini-games this week',
      type: 'weekly',
      category: 'games',
      difficulty: 'hard',
      requirements: {
        gamesPlayed: 20
      },
      rewards: {
        coins: 300,
        xp: 150,
        items: ['lucky_coin']
      },
      timeLimit: 604800000, // 7 days
      repeatable: true
    });

    this.addQuest('weekly_level_5', {
      name: 'Level Up',
      description: 'Gain 5 levels this week',
      type: 'weekly',
      category: 'games',
      difficulty: 'hard',
      requirements: {
        levelsGained: 5
      },
      rewards: {
        coins: 500,
        xp: 250,
        items: ['xp_boost']
      },
      timeLimit: 604800000,
      repeatable: true
    });

    this.addQuest('weekly_coins_1000', {
      name: 'Rich Collector',
      description: 'Earn 1000 coins this week',
      type: 'weekly',
      category: 'economy',
      difficulty: 'hard',
      requirements: {
        coinsEarned: 1000
      },
      rewards: {
        coins: 400,
        xp: 200,
        items: ['coin_boost']
      },
      timeLimit: 604800000,
      repeatable: true
    });

    // Special quests
    this.addQuest('special_perfect_game', {
      name: 'Perfect Game',
      description: 'Complete any mini-game with a perfect score',
      type: 'special',
      category: 'games',
      difficulty: 'expert',
      requirements: {
        perfectGame: 1
      },
      rewards: {
        coins: 1000,
        xp: 500,
        items: ['golden_ticket'],
        title: 'Perfectionist'
      },
      timeLimit: 0, // No time limit
      repeatable: false
    });

    this.addQuest('special_helpful_100', {
      name: 'Helpful Hero',
      description: 'Help 100 other users (answer questions, assist with commands)',
      type: 'special',
      category: 'social',
      difficulty: 'hard',
      requirements: {
        helpfulActions: 100
      },
      rewards: {
        coins: 750,
        xp: 350,
        badge: 'helper'
      },
      timeLimit: 604800000,
      repeatable: true
    });

    logger.debug('Setup default quests');
  }

  /**
   * Setup quest intervals
   */
  setupQuestIntervals() {
    // Check for quest completions
    setInterval(() => {
      this.checkQuestCompletions();
    }, 60000); // Every minute

    // Refresh quests
    setInterval(() => {
      this.refreshQuests();
    }, this.config.questRefreshInterval);

    // Daily reset check
    setInterval(() => {
      this.checkDailyReset();
    }, 300000); // Every 5 minutes

    // Weekly reset check
    setInterval(() => {
      this.checkWeeklyReset();
    }, 3600000); // Every hour
  }

  /**
   * Add quest
   * @param {string} questId - Quest ID
   * @param {object} quest - Quest data
   */
  addQuest(questId, quest) {
    try {
      const questData = {
        id: questId,
        name: quest.name,
        description: quest.description,
        type: quest.type,
        category: quest.category,
        difficulty: quest.difficulty,
        requirements: quest.requirements,
        rewards: quest.rewards,
        timeLimit: quest.timeLimit,
        repeatable: quest.repeatable || false,
        created: Date.now,
        active: true
      };

      this.quests.set(questId, questData);
      logger.info(`Added quest: ${questId}`);

    } catch (error) {
      logger.error('Error adding quest:', error);
    }
  }

  /**
   * Assign quests to user
   * @param {string} userId - User ID
   * @param {string} type - Quest type (daily/weekly/special)
   * @returns {object} Assignment result
   */
  async assignQuests(userId, type = 'daily') {
    try {
      const userQuests = this.getUserQuests(userId);
      const availableQuests = this.getAvailableQuests(type);
      const maxQuests = type === 'daily' ? this.config.maxDailyQuests : this.config.maxWeeklyQuests;

      // Filter quests user doesn't already have
      const newQuests = availableQuests.filter(quest => 
        !userQuests.assigned.some(assigned => assigned.questId === quest.id)
      );

      // Select random quests based on difficulty weights
      const selectedQuests = this.selectQuestsByDifficulty(newQuests, maxQuests);

      // Assign quests to user
      for (const quest of selectedQuests) {
        const assignment = {
          questId: quest.id,
          userId,
          type,
          assignedAt: Date.now,
          expiresAt: Date.now + quest.timeLimit,
          progress: {},
          completed: false,
          rewardsClaimed: false
        };

        userQuests.assigned.push(assignment);
      }

      // Update user quests
      this.userQuests.set(userId, userQuests);
      await this.saveUserQuests(userId, userQuests);

      logger.info(`Assigned ${selectedQuests.length} ${type} quests to user ${userId}`);
      return { success: true, quests: selectedQuests };

    } catch (error) {
      logger.error('Error assigning quests:', error);
      return { success: false, error: 'Failed to assign quests' };
    }
  }

  /**
   * Update quest progress
   * @param {string} userId - User ID
   * @param {string} action - Action type
   * @param {number} value - Action value
   */
  async updateQuestProgress(userId, action, value) {
    try {
      const userQuests = this.getUserQuests(userId);
      const progress = this.getQuestProgress(userId);

      // Update progress for relevant quests
      for (const assignment of userQuests.assigned) {
        if (assignment.completed) continue;

        const quest = this.quests.get(assignment.questId);
        if (!quest) continue;

        // Check if this action affects this quest
        for (const [requirement, target] of Object.entries(quest.requirements)) {
          if (this.actionMatchesRequirement(action, requirement)) {
            // Update progress
            assignment.progress[requirement] = (assignment.progress[requirement] || 0) + value;
            
            // Cap at target
            assignment.progress[requirement] = Math.min(assignment.progress[requirement], target);
          }
        }
      }

      // Update user quests
      this.userQuests.set(userId, userQuests);
      await this.saveUserQuests(userId, userQuests);

      // Check for completions
      await this.checkQuestCompletions(userId);

    } catch (error) {
      logger.error('Error updating quest progress:', error);
    }
  }

  /**
   * Check if action matches quest requirement
   * @param {string} action - Action type
   * @param {string} requirement - Requirement type
   * @returns {boolean} Match result
   */
  actionMatchesRequirement(action, requirement) {
    const mappings = {
      'gamesPlayed': ['game_completed'],
      'messagesSent': ['message_sent'],
      'coinsEarned': ['coins_earned'],
      'reactions': ['reaction_added'],
      'voiceTime': ['voice_time'],
      'levelsGained': ['level_up'],
      'perfectGame': ['perfect_game'],
      'helpfulActions': ['helpful_action']
    };

    return mappings[requirement]?.includes(action) || false;
  }

  /**
   * Select quests by difficulty
   * @param {Array} quests - Available quests
   * @param {number} count - Number of quests to select
   * @returns {Array} Selected quests
   */
  selectQuestsByDifficulty(quests, count) {
    if (quests.length <= count) {
      return quests;
    }

    const selected = [];
    const weights = this.config.difficulty;

    // Create weighted pool
    const weightedPool = [];
    for (const quest of quests) {
      const weight = weights[quest.difficulty]?.weight || 1;
      for (let i = 0; i < weight; i++) {
        weightedPool.push(quest);
      }
    }

    // Select random quests
    while (selected.length < count && weightedPool.length > 0) {
      const randomIndex = Math.floor(Math.random() * weightedPool.length);
      const quest = weightedPool[randomIndex];
      
      if (!selected.includes(quest)) {
        selected.push(quest);
      }
      
      // Remove all instances of this quest from pool
      weightedPool.splice(0, weightedPool.length, ...weightedPool.filter(q => q.id !== quest.id));
    }

    return selected;
  }

  /**
   * Check quest completions
   * @param {string} userId - User ID (optional, checks all users if not provided)
   */
  async checkQuestCompletions(userId = null) {
    try {
      const usersToCheck = userId ? [userId] : Array.from(this.userQuests.keys());

      for (const uid of usersToCheck) {
        const userQuests = this.getUserQuests(uid);
        const completedQuests = [];

        // Check each assigned quest
        for (const assignment of userQuests.assigned) {
          if (assignment.completed || assignment.rewardsClaimed) continue;

          const quest = this.quests.get(assignment.questId);
          if (!quest) continue;

          // Check if all requirements are met
          let allCompleted = true;
          for (const [requirement, target] of Object.entries(quest.requirements)) {
            if ((assignment.progress[requirement] || 0) < target) {
              allCompleted = false;
              break;
            }
          }

          if (allCompleted) {
            assignment.completed = true;
            assignment.completedAt = Date.now;
            completedQuests.push(assignment);
          }
        }

        // Update user quests
        if (completedQuests.length > 0) {
          this.userQuests.set(uid, userQuests);
          await this.saveUserQuests(uid, userQuests);

          // Process rewards
          for (const completed of completedQuests) {
            await this.processQuestRewards(uid, completed);
          }
        }
      }

    } catch (error) {
      logger.error('Error checking quest completions:', error);
    }
  }

  /**
   * Process quest rewards
   * @param {string} userId - User ID
   * @param {object} assignment - Quest assignment
   */
  async processQuestRewards(userId, assignment) {
    try {
      const quest = this.quests.get(assignment.questId);
      if (!quest) return;

      const economyManager = getService('economyManager');
      
      // Apply coin rewards
      if (quest.rewards.coins) {
        await economyManager.addCoins(userId, quest.rewards.coins, `quest_completion:${quest.id}`);
      }

      // Apply XP rewards (this would integrate with leveling system)
      if (quest.rewards.xp) {
        // Add XP logic here
        logger.debug(`Added ${quest.rewards.xp} XP to user ${userId} for quest ${quest.id}`);
      }

      // Apply item rewards
      if (quest.rewards.items && quest.rewards.items.length > 0) {
        for (const itemId of quest.rewards.items) {
          const item = this.getShopItem(itemId);
          if (item) {
            await economyManager.addItemToInventory(userId, item, 1);
          }
        }
      }

      // Apply title rewards
      if (quest.rewards.title) {
        await this.grantTitle(userId, quest.rewards.title);
      }

      // Apply badge rewards
      if (quest.rewards.badge) {
        await this.grantBadge(userId, quest.rewards.badge);
      }

      logger.info(`Processed rewards for quest ${quest.id} for user ${userId}`);

    } catch (error) {
      logger.error('Error processing quest rewards:', error);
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
   * @param {string} badge - Badge to grant
   */
  async grantBadge(userId, badge) {
    try {
      // This would integrate with achievement system
      logger.info(`Granted badge "${badge}" to user ${userId}`);
    } catch (error) {
      logger.error('Error granting badge:', error);
    }
  }

  /**
   * Check daily reset
   */
  async checkDailyReset() {
    try {
      const now = new Date();
      const resetHour = this.config.dailyResetHour;
      
      if (now.getHours() === resetHour && now.getMinutes() === 0) {
        await this.resetDailyQuests();
      }
    } catch (error) {
      logger.error('Error checking daily reset:', error);
    }
  }

  /**
   * Check weekly reset
   */
  async checkWeeklyReset() {
    try {
      const now = new Date();
      const resetDay = this.config.weeklyResetDay;
      
      if (now.getDay() === resetDay && now.getHours() === 0 && now.getMinutes() === 0) {
        await this.resetWeeklyQuests();
      }
    } catch (error) {
      logger.error('Error checking weekly reset:', error);
    }
  }

  /**
   * Check quest resets
   */
  async checkQuestResets() {
    try {
      await this.checkDailyReset();
      await this.checkWeeklyReset();
    } catch (error) {
      logger.error('Error checking quest resets:', error);
    }
  }

  /**
   * Reset daily quests
   */
  async resetDailyQuests() {
    try {
      // Clear completed daily quests from all users
      for (const [userId, userQuests] of this.userQuests.entries()) {
        userQuests.assigned = userQuests.assigned.filter(assignment => 
          assignment.type !== 'daily' || !assignment.completed
        );
        
        this.userQuests.set(userId, userQuests);
        await this.saveUserQuests(userId, userQuests);
      }

      logger.info('Daily quests reset completed');
    } catch (error) {
      logger.error('Error resetting daily quests:', error);
    }
  }

  /**
   * Reset weekly quests
   */
  async resetWeeklyQuests() {
    try {
      // Clear completed weekly quests from all users
      for (const [userId, userQuests] of this.userQuests.entries()) {
        userQuests.assigned = userQuests.assigned.filter(assignment => 
          assignment.type !== 'weekly' || !assignment.completed
        );
        
        this.userQuests.set(userId, userQuests);
        await this.saveUserQuests(userId, userQuests);
      }

      logger.info('Weekly quests reset completed');
    } catch (error) {
      logger.error('Error resetting weekly quests:', error);
    }
  }

  /**
   * Refresh quests
   */
  async refreshQuests() {
    try {
      // This would refresh special/seasonal quests
      logger.debug('Quest refresh completed');
    } catch (error) {
      logger.error('Error refreshing quests:', error);
    }
  }

  /**
   * Get user quests
   * @param {string} userId - User ID
   * @returns {object} User quests
   */
  getUserQuests(userId) {
    return this.userQuests.get(userId) || {
      userId,
      assigned: [],
      lastReset: Date.now
    };
  }

  /**
   * Get quest progress
   * @param {string} userId - User ID
   * @returns {object} Quest progress
   */
  getQuestProgress(userId) {
    return this.questProgress.get(userId) || {
      userId,
      dailyCompleted: 0,
      weeklyCompleted: 0,
      totalCompleted: 0,
      lastUpdated: Date.now
    };
  }

  /**
   * Get available quests
   * @param {string} type - Quest type
   * @returns {Array} Available quests
   */
  getAvailableQuests(type = 'daily') {
    return Array.from(this.quests.values())
      .filter(quest => quest.type === type && quest.active);
  }

  /**
   * Get shop item (helper method)
   * @param {string} itemId - Item ID
   * @returns {object|null} Shop item
   */
  getShopItem(itemId) {
    const economyManager = getService('economyManager');
    return economyManager.getShopItems().find(item => item.id === itemId) || null;
  }

  /**
   * Has user completed daily quests
   * @param {string} userId - User ID
   * @returns {boolean} Completion status
   */
  async hasCompletedDailyQuests(userId) {
    try {
      const userQuests = this.getUserQuests(userId);
      const dailyQuests = userQuests.assigned.filter(assignment => 
        assignment.type === 'daily' && assignment.completed
      );
      
      return dailyQuests.length >= this.config.maxDailyQuests;
    } catch (error) {
      logger.error('Error checking daily quest completion:', error);
      return false;
    }
  }

  /**
   * Update daily quests
   */
  async updateDailyQuests() {
    try {
      // This would update daily quests for all active users
      logger.debug('Daily quests update completed');
    } catch (error) {
      logger.error('Error updating daily quests:', error);
    }
  }

  /**
   * Save user quests
   */
  async saveUserQuests(userId, userQuests) {
    try {
      const jsonStore = getService('jsonStore');
      const allUserQuests = await jsonStore.read('user_quests', {});
      
      allUserQuests[userId] = userQuests;
      await jsonStore.write('user_quests', allUserQuests);
    } catch (error) {
      logger.error('Error saving user quests:', error);
    }
  }

  /**
   * Get quest manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalAssigned = Array.from(this.userQuests.values())
      .reduce((sum, userQuests) => sum + userQuests.assigned.length, 0);

    const totalCompleted = Array.from(this.userQuests.values())
      .reduce((sum, userQuests) => sum + userQuests.assigned.filter(q => q.completed).length, 0);

    return {
      totalQuests: this.quests.size,
      totalUserQuests: this.userQuests.size,
      totalAssigned,
      totalCompleted,
      config: this.config
    };
  }
}

module.exports = { QuestManager };
