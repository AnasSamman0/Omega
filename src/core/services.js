/**
 * =============================================================================
 *  Service Registration
 *  Registers all application services in the dependency injection container
 * =============================================================================
 */

"use strict";

const { container } = require('./container');
const { JsonStore } = require('../services/database/json_store');
const { Cache } = require('../services/database/cache');
const { PermissionService } = require('../services/security/permissions');
const { RateLimitService } = require('../services/security/rate_limit');
const { ActivityTracker } = require('../services/analytics/activity_tracker');
const { VoiceTracker } = require('../services/analytics/voice_tracker');
const { logger } = require('../shared/logger');
const { COLORS, RATE_LIMITS, CACHE } = require('../shared/constants');

/**
 * Register all core services
 */
function registerServices() {
  // Logger service
  container.value('logger', logger);
  
  // JSON Store service
  container.singleton('jsonStore', () => new JsonStore('data'));
  
  // Cache service
  container.singleton('cache', () => new Cache({
    maxSize: 1000,
    defaultTTL: 5 * 60 * 1000, // 5 minutes
    cleanupInterval: 60 * 1000  // 1 minute
  }));
  
  // Permission service
  container.singleton('permissionService', () => new PermissionService());
  
  // Rate limit service
  container.singleton('rateLimitService', () => new RateLimitService());
  
  // Activity tracker service
  container.singleton('activityTracker', () => new ActivityTracker());
  
  // Voice tracker service
  container.singleton('voiceTracker', () => new VoiceTracker());
  
  logger.info('Core services registered in container');
}

/**
 * Initialize all services
 */
async function initializeServices() {
  try {
    // Initialize JSON Store
    const jsonStore = container.resolve('jsonStore');
    await jsonStore.initialize();
    
    // Initialize Cache
    const cache = container.resolve('cache');
    await cache.initialize();
    
    // Initialize Permission Service
    const permissionService = container.resolve('permissionService');
    await permissionService.initialize();
    
    // Initialize Rate Limit Service
    const rateLimitService = container.resolve('rateLimitService');
    await rateLimitService.initialize();
    
    // Initialize Activity Tracker Service
    const activityTracker = container.resolve('activityTracker');
    await activityTracker.initialize();
    
    // Initialize Voice Tracker Service
    const voiceTracker = container.resolve('voiceTracker');
    await voiceTracker.initialize();
    
    // Initialize game services (commented out - not implemented yet)
    // const { initializeGames } = require('../games');
    // await initializeGames();
    
    // Initialize smart systems (commented out - not implemented yet)
    // const { initializeSmart } = require('../smart');
    // await initializeSmart();
    
    // Initialize management systems (commented out - not implemented yet)
    // const { initializeManagement } = require('../management');
    // await initializeManagement();
    
    // Initialize social systems (commented out - not implemented yet)
    // const { initializeSocial } = require('../social');
    // await initializeSocial();
    
    // Initialize voice systems (commented out - not implemented yet)
    // const { initializeVoice } = require('../voice');
    // await initializeVoice();
    
    logger.info('All services initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize services:', error);
    throw error;
  }
}

/**
 * Get service instance
 * @param {string} serviceName - Service name
 * @returns {*} Service instance
 */
function getService(serviceName) {
  return container.resolve(serviceName);
}

/**
 * Check if service is registered
 * @param {string} serviceName - Service name
 * @returns {boolean} True if service exists
 */
function hasService(serviceName) {
  return container.has(serviceName);
}

module.exports = {
  registerServices,
  initializeServices,
  getService,
  hasService
};
