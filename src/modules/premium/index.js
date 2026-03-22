/**
 * =============================================================================
 *  Premium Module
 *  Main premium system coordinator and service registration
 * =============================================================================
 */

"use strict";

const { container } = require('../../core/container');
const { PremiumService } = require('./service');
const { MembershipService } = require('./membership');
const { AnalyticsService } = require('./analytics');
const { FeaturesService } = require('./features');
const { SubscriptionService } = require('./subscription');
const { DashboardService } = require('./dashboard');
const { logger } = require('../../shared/logger');

/**
 * Initialize premium module
 */
async function initializePremiumModule() {
  try {
    // Register premium services
    container.singleton('premiumService', () => new PremiumService());
    container.singleton('membershipService', () => new MembershipService());
    container.singleton('analyticsService', () => new AnalyticsService());
    container.singleton('featuresService', () => new FeaturesService());
    container.singleton('subscriptionService', () => new SubscriptionService());
    container.singleton('dashboardService', () => new DashboardService());

    logger.info('Premium module initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize premium module:', error);
    throw error;
  }
}

/**
 * Get premium service
 * @returns {PremiumService} Premium service
 */
function getPremiumService() {
  return container.resolve('premiumService');
}

/**
 * Get membership service
 * @returns {MembershipService} Membership service
 */
function getMembershipService() {
  return container.resolve('membershipService');
}

/**
 * Get analytics service
 * @returns {AnalyticsService} Analytics service
 */
function getAnalyticsService() {
  return container.resolve('analyticsService');
}

/**
 * Get features service
 * @returns {FeaturesService} Features service
 */
function getFeaturesService() {
  return container.resolve('featuresService');
}

/**
 * Get subscription service
 * @returns {SubscriptionService} Subscription service
 */
function getSubscriptionService() {
  return container.resolve('subscriptionService');
}

/**
 * Get dashboard service
 * @returns {DashboardService} Dashboard service
 */
function getDashboardService() {
  return container.resolve('dashboardService');
}

module.exports = {
  initializePremiumModule,
  getPremiumService,
  getMembershipService,
  getAnalyticsService,
  getFeaturesService,
  getSubscriptionService,
  getDashboardService
};
