/**
 * =============================================================================
 *  Game Service
 *  Core game system coordination and management
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class GameService {
  constructor() {
    this.gameStates = new Map(); // userId -> game state
    this.activeSessions = new Map(); // sessionId -> session data
    this.gameStats = new Map(); // userId -> statistics
    this.config = {
      enabled: true,
      maxActiveGames: 1000,
      sessionTimeout: 300000, // 5 minutes
      saveInterval: 60000, // 1 minute
      rewardMultiplier: 1.0,
      dailyQuestsEnabled: true,
      achievementsEnabled: true,
      leaderboardsEnabled: true
    };
  }

  /**
   * Initialize game service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load game states
      await this.loadGameStates();
      
      // Load active sessions
      await this.loadActiveSessions();
      
      // Load game statistics
      await this.loadGameStats();
      
      // Setup game intervals
      this.setupGameIntervals();
      
      // Setup event handlers
      this.setupEventHandlers();
      
      logger.info('Game service initialized');
    } catch (error) {
      logger.error('Failed to initialize game service:', error);
      throw error;
    }
  }

  /**
   * Load game configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('game_service_config', {
        enabled: true,
        maxActiveGames: 1000,
        sessionTimeout: 300000,
        saveInterval: 60000,
        rewardMultiplier: 1.0,
        dailyQuestsEnabled: true,
        achievementsEnabled: true,
        leaderboardsEnabled: true,
        features: {
          minigames: true,
          economy: true,
          quests: true,
          achievements: true,
          leaderboards: true,
          statistics: true
        },
        games: {
          guessing: true,
          trivia: true,
          math: true,
          word: true,
          reaction: true,
          memory: true,
          puzzle: true
        },
        rewards: {
          coins: true,
          xp: true,
          items: true,
          badges: true,
          titles: true
        },
        limits: {
          maxDailyQuests: 5,
          maxActiveGamesPerUser: 3,
          maxRewardsPerDay: 10000,
          maxSessionTime: 1800000 // 30 minutes
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Game service configuration loaded');
    } catch (error) {
      logger.error('Error loading game service configuration:', error);
    }
  }

  /**
   * Load game states
   */
  async loadGameStates() {
    try {
      const jsonStore = getService('jsonStore');
      const gameStates = await jsonStore.read('game_states', {});
      
      for (const [userId, stateData] of Object.entries(gameStates)) {
        this.gameStates.set(userId, stateData);
      }
      
      logger.debug(`Loaded ${this.gameStates.size} game states`);
    } catch (error) {
      logger.error('Error loading game states:', error);
    }
  }

  /**
   * Load active sessions
   */
  async loadActiveSessions() {
    try {
      const jsonStore = getService('jsonStore');
      const activeSessions = await jsonStore.read('active_game_sessions', {});
      
      for (const [sessionId, sessionData] of Object.entries(activeSessions)) {
        // Clean up expired sessions
        if (Date.now() - sessionData.startTime < this.config.sessionTimeout) {
          this.activeSessions.set(sessionId, sessionData);
        }
      }
      
      logger.debug(`Loaded ${this.activeSessions.size} active game sessions`);
    } catch (error) {
      logger.error('Error loading active game sessions:', error);
    }
  }

  /**
   * Load game statistics
   */
  async loadGameStats() {
    try {
      const jsonStore = getService('jsonStore');
      const gameStats = await jsonStore.read('game_statistics', {});
      
      for (const [userId, statsData] of Object.entries(gameStats)) {
        this.gameStats.set(userId, statsData);
      }
      
      logger.debug(`Loaded ${this.gameStats.size} user game statistics`);
    } catch (error) {
      logger.error('Error loading game statistics:', error);
    }
  }

  /**
   * Setup game intervals
   */
  setupGameIntervals() {
    // Save game states periodically
    setInterval(() => {
      this.saveGameStates();
    }, this.config.saveInterval);

    // Clean up expired sessions
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, 60000); // Every minute

    // Update daily quests
    setInterval(() => {
      this.updateDailyQuests();
    }, 3600000); // Every hour

    // Process achievement checks
    setInterval(() => {
      this.processAchievements();
    }, 300000); // Every 5 minutes
  }

  /**
   * Setup event handlers
   */
  setupEventHandlers() {
    // This would setup event handlers for game events
    // In a real implementation, this would handle game completion, rewards, etc.
  }

  /**
   * Start game session
   * @param {string} userId - User ID
   * @param {string} gameType - Game type
   * @param {object} gameData - Game-specific data
   * @returns {object} Session result
   */
  async startGameSession(userId, gameType, gameData = {}) {
    try {
      // Check if user can start a new game
      const canStart = await this.canStartGame(userId, gameType);
      if (!canStart.allowed) {
        return { success: false, error: canStart.reason };
      }

      // Create session
      const sessionId = this.generateSessionId();
      const session = {
        id: sessionId,
        userId,
        gameType,
        gameData,
        startTime: Date.now(),
        endTime: null,
        state: 'active',
        score: 0,
        rewards: {
          coins: 0,
          xp: 0,
          items: []
        },
        metadata: {
          difficulty: gameData.difficulty || 'normal',
          serverId: gameData.serverId,
          channelId: gameData.channelId
        }
      };

      // Store session
      this.activeSessions.set(sessionId, session);

      // Update user game state
      await this.updateUserGameState(userId, {
        currentSessions: (this.getUserGameState(userId).currentSessions || 0) + 1,
        lastPlayed: Date.now(),
        gamesPlayed: (this.getUserGameState(userId).gamesPlayed || 0) + 1
      });

      logger.info(`Started game session ${sessionId} for user ${userId} (${gameType})`);
      return { success: true, sessionId };

    } catch (error) {
      logger.error('Error starting game session:', error);
      return { success: false, error: 'Failed to start game session' };
    }
  }

  /**
   * End game session
   * @param {string} sessionId - Session ID
   * @param {object} results - Game results
   * @returns {object} End result
   */
  async endGameSession(sessionId, results) {
    try {
      const session = this.activeSessions.get(sessionId);
      
      if (!session) {
        return { success: false, error: 'Session not found' };
      }

      // Update session with results
      session.endTime = Date.now();
      session.state = 'completed';
      session.score = results.score || 0;
      session.results = results;

      // Calculate rewards
      const rewards = await this.calculateRewards(session, results);
      session.rewards = rewards;

      // Apply rewards
      await this.applyRewards(session.userId, rewards);

      // Update statistics
      await this.updateGameStatistics(session.userId, session);

      // Check achievements
      if (this.config.achievementsEnabled) {
        await this.checkAchievements(session.userId, session);
      }

      // Update leaderboards
      if (this.config.leaderboardsEnabled) {
        await this.updateLeaderboards(session.userId, session);
      }

      // Move to completed sessions
      this.activeSessions.delete(sessionId);

      // Update user game state
      await this.updateUserGameState(session.userId, {
        currentSessions: Math.max(0, (this.getUserGameState(session.userId).currentSessions || 0) - 1),
        lastCompleted: Date.now(),
        gamesCompleted: (this.getUserGameState(session.userId).gamesCompleted || 0) + 1
      });

      logger.info(`Completed game session ${sessionId} for user ${session.userId}`);
      return { success: true, rewards };

    } catch (error) {
      logger.error('Error ending game session:', error);
      return { success: false, error: 'Failed to end game session' };
    }
  }

  /**
   * Check if user can start a game
   * @param {string} userId - User ID
   * @param {string} gameType - Game type
   * @returns {object} Can start result
   */
  async canStartGame(userId, gameType) {
    try {
      // Check if game is enabled
      if (!this.config.games[gameType]) {
        return { allowed: false, reason: 'Game type not enabled' };
      }

      // Check max active games per user
      const userActiveSessions = Array.from(this.activeSessions.values())
        .filter(session => session.userId === userId && session.state === 'active');
      
      if (userActiveSessions.length >= this.config.limits.maxActiveGamesPerUser) {
        return { allowed: false, reason: 'Maximum active games reached' };
      }

      // Check daily reward limit
      const userStats = this.getGameStatistics(userId);
      if (userStats.dailyRewards >= this.config.limits.maxRewardsPerDay) {
        return { allowed: false, reason: 'Daily reward limit reached' };
      }

      // Check if user has completed daily quests
      if (this.config.dailyQuestsEnabled) {
        const questManager = getService('questManager');
        const hasCompletedDailyQuests = await questManager.hasCompletedDailyQuests(userId);
        if (!hasCompletedDailyQuests && userActiveSessions.length > 0) {
          return { allowed: false, reason: 'Complete daily quests first' };
        }
      }

      return { allowed: true };

    } catch (error) {
      logger.error('Error checking if user can start game:', error);
      return { allowed: false, reason: 'System error' };
    }
  }

  /**
   * Calculate rewards for game session
   * @param {object} session - Game session
   * @param {object} results - Game results
   * @returns {object} Calculated rewards
   */
  async calculateRewards(session, results) {
    try {
      const baseRewards = {
        coins: 10,
        xp: 5,
        items: []
      };

      // Apply score multiplier
      const scoreMultiplier = Math.min(5.0, 1.0 + (results.score || 0) / 100);
      
      // Apply difficulty multiplier
      const difficultyMultiplier = {
        easy: 0.5,
        normal: 1.0,
        hard: 1.5,
        expert: 2.0
      }[session.metadata.difficulty] || 1.0;

      // Apply time bonus
      const sessionTime = session.endTime - session.startTime;
      const timeBonus = Math.max(0, 1.0 - (sessionTime / 300000)); // 5 minutes max

      // Calculate final rewards
      const finalMultiplier = this.config.rewardMultiplier * scoreMultiplier * difficultyMultiplier * timeBonus;
      
      const rewards = {
        coins: Math.floor(baseRewards.coins * finalMultiplier),
        xp: Math.floor(baseRewards.xp * finalMultiplier),
        items: await this.calculateItemRewards(session, results),
        bonus: {
          scoreBonus: scoreMultiplier,
          difficultyBonus: difficultyMultiplier,
          timeBonus: timeBonus
        }
      };

      return rewards;

    } catch (error) {
      logger.error('Error calculating rewards:', error);
      return { coins: 0, xp: 0, items: [] };
    }
  }

  /**
   * Calculate item rewards
   * @param {object} session - Game session
   * @param {object} results - Game results
   * @returns {Array} Item rewards
   */
  async calculateItemRewards(session, results) {
    try {
      const items = [];
      
      // Rare item chance based on performance
      const rareChance = Math.min(0.1, (results.score || 0) / 1000);
      
      if (Math.random() < rareChance) {
        items.push({
          id: 'rare_gem',
          name: 'Rare Gem',
          rarity: 'rare',
          value: 100
        });
      }

      // Common item chance
      if (Math.random() < 0.3) {
        items.push({
          id: 'common_coin',
          name: 'Lucky Coin',
          rarity: 'common',
          value: 25
        });
      }

      return items;

    } catch (error) {
      logger.error('Error calculating item rewards:', error);
      return [];
    }
  }

  /**
   * Apply rewards to user
   * @param {string} userId - User ID
   * @param {object} rewards - Rewards to apply
   */
  async applyRewards(userId, rewards) {
    try {
      const economyManager = getService('economyManager');
      
      // Apply coins
      if (rewards.coins > 0) {
        await economyManager.addCoins(userId, rewards.coins, 'game_reward');
      }

      // Apply XP (this would integrate with the leveling system)
      if (rewards.xp > 0) {
        await this.addXP(userId, rewards.xp);
      }

      // Apply items
      if (rewards.items && rewards.items.length > 0) {
        await economyManager.addItems(userId, rewards.items);
      }

      logger.info(`Applied rewards to user ${userId}: ${JSON.stringify(rewards)}`);

    } catch (error) {
      logger.error('Error applying rewards:', error);
    }
  }

  /**
   * Add XP to user
   * @param {string} userId - User ID
   * @param {number} amount - XP amount
   */
  async addXP(userId, amount) {
    try {
      // This would integrate with the existing leveling system
      const levels = require('../../systems/levels');
      // Add XP logic here
      
      logger.debug(`Added ${amount} XP to user ${userId}`);
    } catch (error) {
      logger.error('Error adding XP:', error);
    }
  }

  /**
   * Update game statistics
   * @param {string} userId - User ID
   * @param {object} session - Game session
   */
  async updateGameStatistics(userId, session) {
    try {
      const stats = this.getGameStatistics(userId);
      
      // Update basic stats
      stats.totalGames = (stats.totalGames || 0) + 1;
      stats.totalScore = (stats.totalScore || 0) + session.score;
      stats.totalTime = (stats.totalTime || 0) + (session.endTime - session.startTime);
      stats.totalCoins = (stats.totalCoins || 0) + session.rewards.coins;
      stats.totalXP = (stats.totalXP || 0) + session.rewards.xp;
      stats.dailyRewards = (stats.dailyRewards || 0) + session.rewards.coins;

      // Update game-specific stats
      if (!stats.gameStats) {
        stats.gameStats = {};
      }
      
      if (!stats.gameStats[session.gameType]) {
        stats.gameStats[session.gameType] = {
          games: 0,
          highScore: 0,
          totalTime: 0,
          totalCoins: 0
        };
      }

      const gameStats = stats.gameStats[session.gameType];
      gameStats.games++;
      gameStats.highScore = Math.max(gameStats.highScore, session.score);
      gameStats.totalTime += session.endTime - session.startTime;
      gameStats.totalCoins += session.rewards.coins;

      // Update last played
      stats.lastPlayed = Date.now();

      // Save statistics
      this.gameStats.set(userId, stats);
      await this.saveGameStatistics(userId, stats);

    } catch (error) {
      logger.error('Error updating game statistics:', error);
    }
  }

  /**
   * Check achievements
   * @param {string} userId - User ID
   * @param {object} session - Game session
   */
  async checkAchievements(userId, session) {
    try {
      const achievementManager = getService('achievementManager');
      await achievementManager.checkAchievements(userId, session);
    } catch (error) {
      logger.error('Error checking achievements:', error);
    }
  }

  /**
   * Update leaderboards
   * @param {string} userId - User ID
   * @param {object} session - Game session
   */
  async updateLeaderboards(userId, session) {
    try {
      const leaderboardManager = getService('leaderboardManager');
      await leaderboardManager.updateLeaderboards(userId, session);
    } catch (error) {
      logger.error('Error updating leaderboards:', error);
    }
  }

  /**
   * Update daily quests
   */
  async updateDailyQuests() {
    try {
      if (!this.config.dailyQuestsEnabled) {
        return;
      }

      const questManager = getService('questManager');
      await questManager.updateDailyQuests();
    } catch (error) {
      logger.error('Error updating daily quests:', error);
    }
  }

  /**
   * Process achievements
   */
  async processAchievements() {
    try {
      if (!this.config.achievementsEnabled) {
        return;
      }

      const achievementManager = getService('achievementManager');
      await achievementManager.processAchievements();
    } catch (error) {
      logger.error('Error processing achievements:', error);
    }
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions() {
    try {
      const now = Date.now();
      const expiredSessions = [];

      for (const [sessionId, session] of this.activeSessions.entries()) {
        if (now - session.startTime > this.config.sessionTimeout) {
          expiredSessions.push(sessionId);
        }
      }

      for (const sessionId of expiredSessions) {
        const session = this.activeSessions.get(sessionId);
        this.activeSessions.delete(sessionId);
        
        // Update user state
        const userState = this.getUserGameState(session.userId);
        userState.currentSessions = Math.max(0, (userState.currentSessions || 0) - 1);
        
        logger.info(`Cleaned up expired session ${sessionId}`);
      }

      if (expiredSessions.length > 0) {
        logger.debug(`Cleaned up ${expiredSessions.length} expired game sessions`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired sessions:', error);
    }
  }

  /**
   * Get user game state
   * @param {string} userId - User ID
   * @returns {object} User game state
   */
  getUserGameState(userId) {
    return this.gameStates.get(userId) || {
      currentSessions: 0,
      gamesPlayed: 0,
      gamesCompleted: 0,
      lastPlayed: null,
      lastCompleted: null
    };
  }

  /**
   * Update user game state
   * @param {string} userId - User ID
   * @param {object} updates - State updates
   */
  async updateUserGameState(userId, updates) {
    try {
      const currentState = this.getUserGameState(userId);
      const updatedState = { ...currentState, ...updates };
      
      this.gameStates.set(userId, updatedState);
      await this.saveGameState(userId, updatedState);
    } catch (error) {
      logger.error('Error updating user game state:', error);
    }
  }

  /**
   * Get game statistics
   * @param {string} userId - User ID
   * @returns {object} Game statistics
   */
  getGameStatistics(userId) {
    return this.gameStats.get(userId) || {
      totalGames: 0,
      totalScore: 0,
      totalTime: 0,
      totalCoins: 0,
      totalXP: 0,
      dailyRewards: 0,
      gameStats: {},
      lastPlayed: null
    };
  }

  /**
   * Get active session
   * @param {string} sessionId - Session ID
   * @returns {object|null} Active session
   */
  getActiveSession(sessionId) {
    return this.activeSessions.get(sessionId) || null;
  }

  /**
   * Get user active sessions
   * @param {string} userId - User ID
   * @returns {Array} Active sessions
   */
  getUserActiveSessions(userId) {
    return Array.from(this.activeSessions.values())
      .filter(session => session.userId === userId && session.state === 'active');
  }

  /**
   * Generate session ID
   * @returns {string} Session ID
   */
  generateSessionId() {
    return `game_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Save game state
   */
  async saveGameState(userId, state) {
    try {
      const jsonStore = getService('jsonStore');
      const gameStates = await jsonStore.read('game_states', {});
      
      gameStates[userId] = state;
      await jsonStore.write('game_states', gameStates);
    } catch (error) {
      logger.error('Error saving game state:', error);
    }
  }

  /**
   * Save game statistics
   */
  async saveGameStatistics(userId, stats) {
    try {
      const jsonStore = getService('jsonStore');
      const gameStats = await jsonStore.read('game_statistics', {});
      
      gameStats[userId] = stats;
      await jsonStore.write('game_statistics', gameStats);
    } catch (error) {
      logger.error('Error saving game statistics:', error);
    }
  }

  /**
   * Save game states
   */
  async saveGameStates() {
    try {
      const jsonStore = getService('jsonStore');
      const gameStates = {};
      
      for (const [userId, state] of this.gameStates.entries()) {
        gameStates[userId] = state;
      }
      
      await jsonStore.write('game_states', gameStates);
    } catch (error) {
      logger.error('Error saving game states:', error);
    }
  }

  /**
   * Get game service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalGameStates: this.gameStates.size,
      activeSessions: this.activeSessions.size,
      totalStatistics: this.gameStats.size,
      config: this.config
    };
  }
}

module.exports = { GameService };
