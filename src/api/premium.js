/**
 * =============================================================================
 *  Premium API
 *  Premium management API endpoints
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class PremiumAPI {
  constructor() {
    this.endpoints = new Map();
  }

  /**
   * Register premium API endpoints
   * @param {APIService} apiService - API service instance
   */
  async registerEndpoints(apiService) {
    // Premium status endpoints
    apiService.registerEndpoint('GET', '/premium/status', this.getPremiumStatus.bind(this), {
      description: 'Get user premium status',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium']
    });

    apiService.registerEndpoint('GET', '/premium/tiers', this.getPremiumTiers.bind(this), {
      description: 'Get available premium tiers',
      auth: false,
      rateLimit: true,
      tags: ['premium']
    });

    apiService.registerEndpoint('GET', '/premium/features', this.getPremiumFeatures.bind(this), {
      description: 'Get premium features',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium']
    });

    // Subscription management endpoints
    apiService.registerEndpoint('GET', '/premium/subscription', this.getSubscription.bind(this), {
      description: 'Get user subscription details',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium', 'subscription']
    });

    apiService.registerEndpoint('POST', '/premium/subscription', this.createSubscription.bind(this), {
      description: 'Create new subscription',
      auth: true,
      rateLimit: true,
      permissions: ['premium.write'],
      tags: ['premium', 'subscription']
    });

    apiService.registerEndpoint('PUT', '/premium/subscription', this.updateSubscription.bind(this), {
      description: 'Update subscription',
      auth: true,
      rateLimit: true,
      permissions: ['premium.write'],
      tags: ['premium', 'subscription']
    });

    apiService.registerEndpoint('DELETE', '/premium/subscription', this.cancelSubscription.bind(this), {
      description: 'Cancel subscription',
      auth: true,
      rateLimit: true,
      permissions: ['premium.write'],
      tags: ['premium', 'subscription']
    });

    // Trial endpoints
    apiService.registerEndpoint('POST', '/premium/trial', this.startTrial.bind(this), {
      description: 'Start premium trial',
      auth: true,
      rateLimit: true,
      permissions: ['premium.write'],
      tags: ['premium', 'trial']
    });

    apiService.registerEndpoint('GET', '/premium/trial/status', this.getTrialStatus.bind(this), {
      description: 'Get trial status',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium', 'trial']
    });

    // Billing endpoints
    apiService.registerEndpoint('GET', '/premium/billing/history', this.getBillingHistory.bind(this), {
      description: 'Get billing history',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium', 'billing']
    });

    apiService.registerEndpoint('GET', '/premium/billing/invoices', this.getInvoices.bind(this), {
      description: 'Get invoices',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium', 'billing']
    });

    apiService.registerEndpoint('POST', '/premium/billing/payment-method', this.addPaymentMethod.bind(this), {
      description: 'Add payment method',
      auth: true,
      rateLimit: true,
      permissions: ['premium.write'],
      tags: ['premium', 'billing']
    });

    // Analytics endpoints
    apiService.registerEndpoint('GET', '/premium/analytics', this.getPremiumAnalytics.bind(this), {
      description: 'Get premium analytics',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium', 'analytics']
    });

    apiService.registerEndpoint('GET', '/premium/analytics/revenue', this.getRevenueAnalytics.bind(this), {
      description: 'Get revenue analytics',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium', 'analytics']
    });

    // Guild premium endpoints
    apiService.registerEndpoint('GET', '/premium/guilds/:guildId/status', this.getGuildPremiumStatus.bind(this), {
      description: 'Get guild premium status',
      auth: true,
      rateLimit: true,
      permissions: ['premium.read'],
      tags: ['premium', 'guild']
    });

    apiService.registerEndpoint('POST', '/premium/guilds/:guildId/upgrade', this.upgradeGuild.bind(this), {
      description: 'Upgrade guild to premium',
      auth: true,
      rateLimit: true,
      permissions: ['premium.write'],
      tags: ['premium', 'guild']
    });

    logger.info('Premium API endpoints registered');
  }

  /**
   * Get user premium status
   */
  async getPremiumStatus(req, res) {
    try {
      const premiumService = getService('premiumService');
      const userId = req.user.id;

      const isPremium = premiumService.isUserPremium(userId);
      const tier = premiumService.getUserTier(userId);
      const features = premiumService.getUserFeatures(userId);
      const subscription = premiumService.getUserSubscription(userId);

      const status = {
        isPremium,
        tier,
        features,
        subscription,
        expiresAt: subscription?.currentPeriodEnd || null,
        autoRenew: subscription?.autoRenew || false
      };

      req.apiService.sendSuccess(res, status);

    } catch (error) {
      logger.error('Error getting premium status:', error);
      req.apiService.sendError(res, 500, 'Failed to get premium status', error);
    }
  }

  /**
   * Get available premium tiers
   */
  async getPremiumTiers(req, res) {
    try {
      const membershipService = getService('membershipService');
      const tiers = membershipService.getAllTiers();

      const tierData = tiers.map(tier => ({
        id: tier.id,
        name: tier.name,
        description: tier.description,
        price: tier.price,
        currency: tier.currency || 'USD',
        billingCycles: tier.billingCycles || ['monthly'],
        features: tier.features,
        limits: tier.limits,
        color: tier.color,
        icon: tier.icon,
        popular: tier.popular || false
      }));

      req.apiService.sendSuccess(res, {
        tiers: tierData,
        defaultCurrency: 'USD',
        supportedCurrencies: ['USD', 'EUR', 'GBP']
      });

    } catch (error) {
      logger.error('Error getting premium tiers:', error);
      req.apiService.sendError(res, 500, 'Failed to get premium tiers', error);
    }
  }

  /**
   * Get premium features
   */
  async getPremiumFeatures(req, res) {
    try {
      const featuresService = getService('featuresService');
      const userId = req.user.id;
      const guildId = req.query.guildId;

      const accessibleFeatures = featuresService.getUserAccessibleFeatures(userId, guildId);

      const featureData = accessibleFeatures.map(feature => ({
        id: feature.id,
        name: feature.name,
        description: feature.description,
        category: feature.category,
        enabled: feature.enabled,
        usage: feature.usage,
        limits: feature.limits,
        icon: feature.icon,
        premiumOnly: feature.premiumOnly
      }));

      req.apiService.sendSuccess(res, {
        features: featureData,
        total: featureData.length
      });

    } catch (error) {
      logger.error('Error getting premium features:', error);
      req.apiService.sendError(res, 500, 'Failed to get premium features', error);
    }
  }

  /**
   * Get user subscription
   */
  async getSubscription(req, res) {
    try {
      const subscriptionService = getService('subscriptionService');
      const userId = req.user.id;

      const subscription = subscriptionService.getActiveSubscription(userId);

      if (!subscription) {
        req.apiService.sendSuccess(res, {
          hasSubscription: false,
          message: 'No active subscription found'
        });
        return;
      }

      const subscriptionData = {
        id: subscription.id,
        tier: subscription.tier,
        status: subscription.status,
        billingCycle: subscription.billingCycle,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        autoRenew: subscription.autoRenew,
        pricing: subscription.pricing,
        trial: subscription.trial,
        trialEnds: subscription.trialEnds,
        createdAt: subscription.createdAt
      };

      req.apiService.sendSuccess(res, {
        hasSubscription: true,
        subscription: subscriptionData
      });

    } catch (error) {
      logger.error('Error getting subscription:', error);
      req.apiService.sendError(res, 500, 'Failed to get subscription', error);
    }
  }

  /**
   * Create new subscription
   */
  async createSubscription(req, res) {
    try {
      const subscriptionService = getService('subscriptionService');
      const { tier, billingCycle, paymentMethod } = req.body;
      const userId = req.user.id;

      if (!tier || !billingCycle) {
        req.apiService.sendError(res, 400, 'Tier and billing cycle are required');
        return;
      }

      const subscriptionData = {
        tier,
        billingCycle,
        paymentMethod,
        autoRenew: true,
        trial: false
      };

      const result = await subscriptionService.createSubscription(userId, tier, subscriptionData);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          subscriptionId: result.subscriptionId,
          message: 'Subscription created successfully'
        }, 201);
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to create subscription');
      }

    } catch (error) {
      logger.error('Error creating subscription:', error);
      req.apiService.sendError(res, 500, 'Failed to create subscription', error);
    }
  }

  /**
   * Update subscription
   */
  async updateSubscription(req, res) {
    try {
      const subscriptionService = getService('subscriptionService');
      const userId = req.user.id;
      const updates = req.body;

      const subscription = subscriptionService.getActiveSubscription(userId);
      if (!subscription) {
        req.apiService.sendError(res, 404, 'No active subscription found');
        return;
      }

      const result = await subscriptionService.updateSubscription(subscription.id, updates);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          subscription: result.subscription,
          message: 'Subscription updated successfully'
        });
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to update subscription');
      }

    } catch (error) {
      logger.error('Error updating subscription:', error);
      req.apiService.sendError(res, 500, 'Failed to update subscription', error);
    }
  }

  /**
   * Cancel subscription
   */
  async cancelSubscription(req, res) {
    try {
      const subscriptionService = getService('subscriptionService');
      const userId = req.user.id;
      const { reason, immediate } = req.body;

      const subscription = subscriptionService.getActiveSubscription(userId);
      if (!subscription) {
        req.apiService.sendError(res, 404, 'No active subscription found');
        return;
      }

      const result = await subscriptionService.cancelSubscription(
        subscription.id, 
        reason || 'user_request', 
        immediate || false
      );

      if (result.success) {
        req.apiService.sendSuccess(res, {
          message: 'Subscription cancelled successfully'
        });
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to cancel subscription');
      }

    } catch (error) {
      logger.error('Error cancelling subscription:', error);
      req.apiService.sendError(res, 500, 'Failed to cancel subscription', error);
    }
  }

  /**
   * Start premium trial
   */
  async startTrial(req, res) {
    try {
      const premiumService = getService('premiumService');
      const userId = req.user.id;

      const result = await premiumService.activateTrial(userId);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          trialActive: true,
          expiresAt: result.expiresAt,
          message: 'Trial activated successfully'
        }, 201);
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to activate trial');
      }

    } catch (error) {
      logger.error('Error starting trial:', error);
      req.apiService.sendError(res, 500, 'Failed to start trial', error);
    }
  }

  /**
   * Get trial status
   */
  async getTrialStatus(req, res) {
    try {
      const premiumService = getService('premiumService');
      const userId = req.user.id;

      const trialStatus = premiumService.getTrialStatus(userId);

      req.apiService.sendSuccess(res, trialStatus);

    } catch (error) {
      logger.error('Error getting trial status:', error);
      req.apiService.sendError(res, 500, 'Failed to get trial status', error);
    }
  }

  /**
   * Get billing history
   */
  async getBillingHistory(req, res) {
    try {
      const subscriptionService = getService('subscriptionService');
      const userId = req.user.id;
      const { limit = 50, offset = 0 } = req.query;

      const billingHistory = subscriptionService.getBillingHistory(userId, parseInt(limit));

      const paginatedHistory = billingHistory.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

      req.apiService.sendSuccess(res, {
        billingHistory: paginatedHistory,
        total: billingHistory.length,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });

    } catch (error) {
      logger.error('Error getting billing history:', error);
      req.apiService.sendError(res, 500, 'Failed to get billing history', error);
    }
  }

  /**
   * Get invoices
   */
  async getInvoices(req, res) {
    try {
      const subscriptionService = getService('subscriptionService');
      const userId = req.user.id;
      const { limit = 20, offset = 0, status } = req.query;

      // This would get invoices from the subscription service
      const invoices = subscriptionService.getUserInvoices(userId, parseInt(limit));

      let filteredInvoices = invoices;
      if (status) {
        filteredInvoices = invoices.filter(invoice => invoice.status === status);
      }

      const paginatedInvoices = filteredInvoices.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

      req.apiService.sendSuccess(res, {
        invoices: paginatedInvoices,
        total: filteredInvoices.length,
        limit: parseInt(limit),
        offset: parseInt(offset)
      });

    } catch (error) {
      logger.error('Error getting invoices:', error);
      req.apiService.sendError(res, 500, 'Failed to get invoices', error);
    }
  }

  /**
   * Add payment method
   */
  async addPaymentMethod(req, res) {
    try {
      const subscriptionService = getService('subscriptionService');
      const userId = req.user.id;
      const paymentMethod = req.body;

      if (!paymentMethod.type || !paymentMethod.token) {
        req.apiService.sendError(res, 400, 'Payment method type and token are required');
        return;
      }

      const result = await subscriptionService.addPaymentMethod(userId, paymentMethod);

      if (result) {
        req.apiService.sendSuccess(res, {
          paymentMethod: {
            id: result.id,
            type: result.type,
            last4: result.last4,
            brand: result.brand,
            isDefault: result.isDefault
          },
          message: 'Payment method added successfully'
        }, 201);
      } else {
        req.apiService.sendError(res, 400, 'Failed to add payment method');
      }

    } catch (error) {
      logger.error('Error adding payment method:', error);
      req.apiService.sendError(res, 500, 'Failed to add payment method', error);
    }
  }

  /**
   * Get premium analytics
   */
  async getPremiumAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const { timeframe = 'week', guildId } = req.query;

      const dashboardData = await dashboardService.getDashboardData(userId);
      const analytics = analyticsService.getUserAnalytics(userId, timeframe);

      req.apiService.sendSuccess(res, {
        timeframe,
        overview: dashboardData.overview,
        analytics,
        generatedAt: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error getting premium analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get analytics', error);
    }
  }

  /**
   * Get revenue analytics
   */
  async getRevenueAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { timeframe = 'month', guildId } = req.query;

      const revenueData = analyticsService.getRevenueAnalytics(timeframe, guildId);

      req.apiService.sendSuccess(res, {
        timeframe,
        revenue: revenueData,
        generatedAt: new Date().toISOString()
      });

    } catch (error) {
      logger.error('Error getting revenue analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get revenue analytics', error);
    }
  }

  /**
   * Get guild premium status
   */
  async getGuildPremiumStatus(req, res) {
    try {
      const premiumService = getService('premiumService');
      const { guildId } = req.params;

      // Check if user has permission to view guild data
      if (!await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const isPremium = premiumService.isGuildPremium(guildId);
      const tier = premiumService.getGuildTier(guildId);
      const features = premiumService.getGuildFeatures(guildId);

      const status = {
        guildId,
        isPremium,
        tier,
        features,
        subscription: premiumService.getGuildSubscription(guildId)
      };

      req.apiService.sendSuccess(res, status);

    } catch (error) {
      logger.error('Error getting guild premium status:', error);
      req.apiService.sendError(res, 500, 'Failed to get guild premium status', error);
    }
  }

  /**
   * Upgrade guild to premium
   */
  async upgradeGuild(req, res) {
    try {
      const premiumService = getService('premiumService');
      const { guildId } = req.params;
      const { tier, billingCycle, paymentMethod } = req.body;
      const userId = req.user.id;

      // Check if user has permission to upgrade guild
      if (!await this.hasGuildPermission(userId, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const upgradeData = {
        tier,
        billingCycle,
        paymentMethod,
        autoRenew: true
      };

      const result = await premiumService.upgradeGuild(guildId, userId, upgradeData);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          subscriptionId: result.subscriptionId,
          message: 'Guild upgraded successfully'
        }, 201);
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to upgrade guild');
      }

    } catch (error) {
      logger.error('Error upgrading guild:', error);
      req.apiService.sendError(res, 500, 'Failed to upgrade guild', error);
    }
  }

  /**
   * Check if user has permission for guild
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {boolean} True if has permission
   */
  async hasGuildPermission(userId, guildId) {
    try {
      // This would check if user is admin/owner of the guild
      // For now, we'll return true for demonstration
      const client = getService('bot').getClient();
      const guild = client.guilds.cache.get(guildId);
      
      if (!guild) {
        return false;
      }

      const member = guild.members.cache.get(userId);
      return member && member.permissions.has('Administrator');

    } catch (error) {
      logger.error('Error checking guild permission:', error);
      return false;
    }
  }
}

module.exports = { PremiumAPI };
