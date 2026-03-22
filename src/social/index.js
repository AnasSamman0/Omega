/**
 * =============================================================================
 *  Social & Community System Index
 *  User profiles, reputation, polls, giveaways, events, and cross-server features
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { ProfileManager } = require('./profiles');
const { ReputationManager } = require('./reputation');
const { EventManager } = require('./events');
const { PollManager } = require('./polls');
const { GiveawayManager } = require('./giveaways');
const { SocialLeaderboard } = require('./leaderboards');
const { FriendManager } = require('./friends');
const { logger } = require('../shared/logger');

/**
 * Initialize social and community system
 */
async function initializeSocial() {
  try {
    // Register social services
    container.singleton('profileManager', () => new ProfileManager());
    container.singleton('reputationManager', () => new ReputationManager());
    container.singleton('eventManager', () => new EventManager());
    container.singleton('pollManager', () => new PollManager());
    container.singleton('giveawayManager', () => new GiveawayManager());
    container.singleton('socialLeaderboard', () => new SocialLeaderboard());
    container.singleton('friendManager', () => new FriendManager());

    logger.info('Social and community system initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize social and community system:', error);
    throw error;
  }
}

/**
 * Get profile manager service
 * @returns {ProfileManager} Profile manager service
 */
function getProfileManager() {
  return container.resolve('profileManager');
}

/**
 * Get reputation manager service
 * @returns {ReputationManager} Reputation manager service
 */
function getReputationManager() {
  return container.resolve('reputationManager');
}

/**
 * Get event manager service
 * @returns {EventManager} Event manager service
 */
function getEventManager() {
  return container.resolve('eventManager');
}

/**
 * Get poll manager service
 * @returns {PollManager} Poll manager service
 */
function getPollManager() {
  return container.resolve('pollManager');
}

/**
 * Get giveaway manager service
 * @returns {GiveawayManager} Giveaway manager service
 */
function getGiveawayManager() {
  return container.resolve('giveawayManager');
}

/**
 * Get social leaderboard service
 * @returns {SocialLeaderboard} Social leaderboard service
 */
function getSocialLeaderboard() {
  return container.resolve('socialLeaderboard');
}

/**
 * Get friend manager service
 * @returns {FriendManager} Friend manager service
 */
function getFriendManager() {
  return container.resolve('friendManager');
}

module.exports = {
  initializeSocial,
  getProfileManager,
  getReputationManager,
  getEventManager,
  getPollManager,
  getGiveawayManager,
  getSocialLeaderboard,
  getFriendManager
};
