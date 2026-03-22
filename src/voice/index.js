/**
 * =============================================================================
 *  Voice & Activity System Index
 *  Voice channel tracking, activity rewards, and engagement analytics
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { VoiceTracker } = require('./tracker');
const { VoiceRewards } = require('./rewards');
const { VoiceCommands } = require('./commands');
const { VoiceEvents } = require('./events');
const { ActivityTracker } = require('./activity');
const { EngagementAnalyzer } = require('./analytics');
const { logger } = require('../shared/logger');

/**
 * Initialize voice and activity system
 */
async function initializeVoice() {
  try {
    // Register voice services
    container.singleton('voiceTracker', () => new VoiceTracker());
    container.singleton('voiceRewards', () => new VoiceRewards());
    container.singleton('voiceCommands', () => new VoiceCommands());
    container.singleton('voiceEvents', () => new VoiceEvents());
    container.singleton('activityTracker', () => new ActivityTracker());
    container.singleton('engagementAnalyzer', () => new EngagementAnalyzer());

    logger.info('Voice and activity system initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize voice and activity system:', error);
    throw error;
  }
}

/**
 * Get voice tracker service
 * @returns {VoiceTracker} Voice tracker service
 */
function getVoiceTracker() {
  return container.resolve('voiceTracker');
}

/**
 * Get voice rewards service
 * @returns {VoiceRewards} Voice rewards service
 */
function getVoiceRewards() {
  return container.resolve('voiceRewards');
}

/**
 * Get voice commands service
 * @returns {VoiceCommands} Voice commands service
 */
function getVoiceCommands() {
  return container.resolve('voiceCommands');
}

/**
 * Get voice events service
 * @returns {VoiceEvents} Voice events service
 */
function getVoiceEvents() {
  return container.resolve('voiceEvents');
}

/**
 * Get activity tracker service
 * @returns {ActivityTracker} Activity tracker service
 */
function getActivityTracker() {
  return container.resolve('activityTracker');
}

/**
 * Get engagement analyzer service
 * @returns {EngagementAnalyzer} Engagement analyzer service
 */
function getEngagementAnalyzer() {
  return container.resolve('engagementAnalyzer');
}

module.exports = {
  initializeVoice,
  getVoiceTracker,
  getVoiceRewards,
  getVoiceCommands,
  getVoiceEvents,
  getActivityTracker,
  getEngagementAnalyzer
};
