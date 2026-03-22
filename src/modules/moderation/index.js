/**
 * =============================================================================
 *  Moderation Module
 *  Main moderation system coordinator and service registration
 * =============================================================================
 */

"use strict";

const { container } = require('../../core/container');
const { ModerationService } = require('./service');
const { DetectionService } = require('./detection');
const { PenaltyService } = require('./penalties');
const { RecordsService } = require('./records');
const { logger } = require('../../shared/logger');

/**
 * Initialize moderation module
 */
async function initializeModerationModule() {
  try {
    // Register moderation services
    container.singleton('moderationService', () => new ModerationService());
    container.singleton('detectionService', () => new DetectionService());
    container.singleton('penaltyService', () => new PenaltyService());
    container.singleton('recordsService', () => new RecordsService());

    logger.info('Moderation module initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize moderation module:', error);
    throw error;
  }
}

/**
 * Get moderation service
 * @returns {ModerationService} Moderation service
 */
function getModerationService() {
  return container.resolve('moderationService');
}

/**
 * Get detection service
 * @returns {DetectionService} Detection service
 */
function getDetectionService() {
  return container.resolve('detectionService');
}

/**
 * Get penalty service
 * @returns {PenaltyService} Penalty service
 */
function getPenaltyService() {
  return container.resolve('penaltyService');
}

/**
 * Get records service
 * @returns {RecordsService} Records service
 */
function getRecordsService() {
  return container.resolve('recordsService');
}

module.exports = {
  initializeModerationModule,
  getModerationService,
  getDetectionService,
  getPenaltyService,
  getRecordsService
};
