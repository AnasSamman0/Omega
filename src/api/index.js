/**
 * =============================================================================
 *  API Integration
 *  Main API system coordinator and service registration
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { APIService } = require('./service');
const { RESTServer } = require('./server');
const { AuthenticationService } = require('./auth');
const { RateLimitService } = require('./ratelimit');
const { PremiumAPI } = require('./premium');
const { LevelsAPI } = require('./levels');
const { AnalyticsAPI } = require('./analytics');
const { DocumentationService } = require('./docs');
const { logger } = require('../shared/logger');

/**
 * Initialize API integration
 */
async function initializeAPIIntegration() {
  try {
    // Register API services
    container.singleton('apiService', () => new APIService());
    container.singleton('restServer', () => new RESTServer());
    container.singleton('authenticationService', () => new AuthenticationService());
    container.singleton('rateLimitService', () => new RateLimitService());
    container.singleton('premiumAPI', () => new PremiumAPI());
    container.singleton('levelsAPI', () => new LevelsAPI());
    container.singleton('analyticsAPI', () => new AnalyticsAPI());
    container.singleton('documentationService', () => new DocumentationService());

    logger.info('API integration initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize API integration:', error);
    throw error;
  }
}

/**
 * Get API service
 * @returns {APIService} API service
 */
function getAPIService() {
  return container.resolve('apiService');
}

/**
 * Get REST server
 * @returns {RESTServer} REST server
 */
function getRESTServer() {
  return container.resolve('restServer');
}

/**
 * Get authentication service
 * @returns {AuthenticationService} Authentication service
 */
function getAuthenticationService() {
  return container.resolve('authenticationService');
}

/**
 * Get rate limit service
 * @returns {RateLimitService} Rate limit service
 */
function getRateLimitService() {
  return container.resolve('rateLimitService');
}

/**
 * Get premium API
 * @returns {PremiumAPI} Premium API
 */
function getPremiumAPI() {
  return container.resolve('premiumAPI');
}

/**
 * Get levels API
 * @returns {LevelsAPI} Levels API
 */
function getLevelsAPI() {
  return container.resolve('levelsAPI');
}

/**
 * Get analytics API
 * @returns {AnalyticsAPI} Analytics API
 */
function getAnalyticsAPI() {
  return container.resolve('analyticsAPI');
}

/**
 * Get documentation service
 * @returns {DocumentationService} Documentation service
 */
function getDocumentationService() {
  return container.resolve('documentationService');
}

module.exports = {
  initializeAPIIntegration,
  getAPIService,
  getRESTServer,
  getAuthenticationService,
  getRateLimitService,
  getPremiumAPI,
  getLevelsAPI,
  getAnalyticsAPI,
  getDocumentationService
};
