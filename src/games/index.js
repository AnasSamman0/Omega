/**
 * =============================================================================
 *  Games System Index
 *  Complete game system with economy, quests, achievements, and engagement
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { GameService } = require('./service');
const { EconomyManager } = require('./economy');
const { QuestManager } = require('./quests');
const { AchievementManager } = require('./achievements');
const { LeaderboardManager } = require('./leaderboards');
const { MiniGameManager } = require('./minigames');
const { logger } = require('../shared/logger');

/**
 * Initialize games system
 */
async function initializeGames() {
  try {
    // Register game services
    container.singleton('gameService', () => new GameService());
    container.singleton('economyManager', () => new EconomyManager());
    container.singleton('questManager', () => new QuestManager());
    container.singleton('achievementManager', () => new AchievementManager());
    container.singleton('leaderboardManager', () => new LeaderboardManager());
    container.singleton('miniGameManager', () => new MiniGameManager());

    logger.info('Games system initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize games system:', error);
    throw error;
  }
}

/**
 * Get game service
 * @returns {GameService} Game service
 */
function getGameService() {
  return container.resolve('gameService');
}

/**
 * Get economy manager
 * @returns {EconomyManager} Economy manager
 */
function getEconomyManager() {
  return container.resolve('economyManager');
}

/**
 * Get quest manager
 * @returns {QuestManager} Quest manager
 */
function getQuestManager() {
  return container.resolve('questManager');
}

/**
 * Get achievement manager
 * @returns {AchievementManager} Achievement manager
 */
function getAchievementManager() {
  return container.resolve('achievementManager');
}

/**
 * Get leaderboard manager
 * @returns {LeaderboardManager} Leaderboard manager
 */
function getLeaderboardManager() {
  return container.resolve('leaderboardManager');
}

/**
 * Get mini game manager
 * @returns {MiniGameManager} Mini game manager
 */
function getMiniGameManager() {
  return container.resolve('miniGameManager');
}

module.exports = {
  initializeGames,
  getGameService,
  getEconomyManager,
  getQuestManager,
  getAchievementManager,
  getLeaderboardManager,
  getMiniGameManager
};
