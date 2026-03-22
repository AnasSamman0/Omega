/**
 * =============================================================================
 *  Third-party Integrations
 *  External service integrations and API connections
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { IntegrationService } = require('./service');
const { DiscordIntegration } = require('./discord');
const { WebhookService } = require('./webhooks');
const { OAuthProviders } = require('./oauth');
const { PaymentGateways } = require('./payments');
const { AnalyticsIntegrations } = require('./analytics');
const { MonitoringIntegrations } = require('./monitoring');
const { logger } = require('../shared/logger');

/**
 * Initialize third-party integrations
 */
async function initializeIntegrations() {
  try {
    // Register integration services
    container.singleton('integrationService', () => new IntegrationService());
    container.singleton('discordIntegration', () => new DiscordIntegration());
    container.singleton('webhookService', () => new WebhookService());
    container.singleton('oauthProviders', () => new OAuthProviders());
    container.singleton('paymentGateways', () => new PaymentGateways());
    container.singleton('analyticsIntegrations', () => new AnalyticsIntegrations());
    container.singleton('monitoringIntegrations', () => new MonitoringIntegrations());

    logger.info('Third-party integrations initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize third-party integrations:', error);
    throw error;
  }
}

/**
 * Get integration service
 * @returns {IntegrationService} Integration service
 */
function getIntegrationService() {
  return container.resolve('integrationService');
}

/**
 * Get Discord integration
 * @returns {DiscordIntegration} Discord integration
 */
function getDiscordIntegration() {
  return container.resolve('discordIntegration');
}

/**
 * Get webhook service
 * @returns {WebhookService} Webhook service
 */
function getWebhookService() {
  return container.resolve('webhookService');
}

/**
 * Get OAuth providers
 * @returns {OAuthProviders} OAuth providers
 */
function getOAuthProviders() {
  return container.resolve('oauthProviders');
}

/**
 * Get payment gateways
 * @returns {PaymentGateways} Payment gateways
 */
function getPaymentGateways() {
  return container.resolve('paymentGateways');
}

/**
 * Get analytics integrations
 * @returns {AnalyticsIntegrations} Analytics integrations
 */
function getAnalyticsIntegrations() {
  return container.resolve('analyticsIntegrations');
}

/**
 * Get monitoring integrations
 * @returns {MonitoringIntegrations} Monitoring integrations
 */
function getMonitoringIntegrations() {
  return container.resolve('monitoringIntegrations');
}

module.exports = {
  initializeIntegrations,
  getIntegrationService,
  getDiscordIntegration,
  getWebhookService,
  getOAuthProviders,
  getPaymentGateways,
  getAnalyticsIntegrations,
  getMonitoringIntegrations
};
