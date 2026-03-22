/**
 * =============================================================================
 *  Smart Systems Index
 *  AI-like behavior using rule-based logic without external AI APIs
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { SmartModeration } = require('./moderation');
const { AutoResponder } = require('./autoresponder');
const { ActivityTracker } = require('./activity');
const { ServerInsights } = require('./insights');
const { PatternDetector } = require('./patterns');
const { RuleEngine } = require('./rules');
const { logger } = require('../shared/logger');

/**
 * Initialize smart systems
 */
async function initializeSmart() {
  try {
    // Register smart services
    container.singleton('smartModeration', () => new SmartModeration());
    container.singleton('autoResponder', () => new AutoResponder());
    container.singleton('activityTracker', () => new ActivityTracker());
    container.singleton('serverInsights', () => new ServerInsights());
    container.singleton('patternDetector', () => new PatternDetector());
    container.singleton('ruleEngine', () => new RuleEngine());

    logger.info('Smart systems initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize smart systems:', error);
    throw error;
  }
}

/**
 * Get smart moderation service
 * @returns {SmartModeration} Smart moderation service
 */
function getSmartModeration() {
  return container.resolve('smartModeration');
}

/**
 * Get auto responder service
 * @returns {AutoResponder} Auto responder service
 */
function getAutoResponder() {
  return container.resolve('autoResponder');
}

/**
 * Get activity tracker service
 * @returns {ActivityTracker} Activity tracker service
 */
function getActivityTracker() {
  return container.resolve('activityTracker');
}

/**
 * Get server insights service
 * @returns {ServerInsights} Server insights service
 */
function getServerInsights() {
  return container.resolve('serverInsights');
}

/**
 * Get pattern detector service
 * @returns {PatternDetector} Pattern detector service
 */
function getPatternDetector() {
  return container.resolve('patternDetector');
}

/**
 * Get rule engine service
 * @returns {RuleEngine} Rule engine service
 */
function getRuleEngine() {
  return container.resolve('ruleEngine');
}

module.exports = {
  initializeSmart,
  getSmartModeration,
  getAutoResponder,
  getActivityTracker,
  getServerInsights,
  getPatternDetector,
  getRuleEngine
};
