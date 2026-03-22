/**
 * =============================================================================
 *  Levels Module
 *  Main levels system coordinator and service registration
 * =============================================================================
 */

"use strict";

const { container } = require('../../core/container');
const { LevelsService } = require('./service');
const { XPService } = require('./xp');
const { RewardsService } = require('./rewards');
const { VoiceXPService } = require('./voice_xp');
const { LeaderboardService } = require('./leaderboard');
const { MilestoneService } = require('./milestones');
const { logger } = require('../../shared/logger');

/**
 * Initialize levels module
 */
async function initializeLevelsModule() {
  try {
    // Register levels services
    container.singleton('levelsService', () => new LevelsService());
    container.singleton('xpService', () => new XPService());
    container.singleton('rewardsService', () => new RewardsService());
    container.singleton('voiceXPService', () => new VoiceXPService());
    container.singleton('leaderboardService', () => new LeaderboardService());
    container.singleton('milestoneService', () => new MilestoneService());

    logger.info('Levels module initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize levels module:', error);
    throw error;
  }
}

/**
 * Get levels service
 * @returns {LevelsService} Levels service
 */
function getLevelsService() {
  return container.resolve('levelsService');
}

/**
 * Get XP service
 * @returns {XPService} XP service
 */
function getXPService() {
  return container.resolve('xpService');
}

/**
 * Get rewards service
 * @returns {RewardsService} Rewards service
 */
function getRewardsService() {
  return container.resolve('rewardsService');
}

/**
 * Get voice XP service
 * @returns {VoiceXPService} Voice XP service
 */
function getVoiceXPService() {
  return container.resolve('voiceXPService');
}

/**
 * Get leaderboard service
 * @returns {LeaderboardService} Leaderboard service
 */
function getLeaderboardService() {
  return container.resolve('leaderboardService');
}

/**
 * Get milestone service
 * @returns {MilestoneService} Milestone service
 */
function getMilestoneService() {
  return container.resolve('milestoneService');
}

module.exports = {
  initializeLevelsModule,
  getLevelsService,
  getXPService,
  getRewardsService,
  getVoiceXPService,
  getLeaderboardService,
  getMilestoneService
};
