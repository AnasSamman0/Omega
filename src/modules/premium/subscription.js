/**
 * =============================================================================
 *  Subscription Service
 *  Handles subscription management, billing, and payment processing
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class SubscriptionService {
  constructor() {
    this.subscriptions = new Map(); // subscriptionId -> subscription data
    this.paymentMethods = new Map(); // userId -> payment methods
    this.billingHistory = new Map(); // userId -> billing history
    this.invoices = new Map(); // invoiceId -> invoice data
    this.config = {
      enabled: true,
      supportedCurrencies: ['USD', 'EUR', 'GBP'],
      paymentGateways: ['stripe', 'paypal', 'crypto'],
      trialDays: 7,
      gracePeriod: 3,
      autoRetry: true,
      maxRetries: 3
    };
  }

  /**
   * Initialize subscription service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load subscriptions
      await this.loadSubscriptions();
      
      // Load payment methods
      await this.loadPaymentMethods();
      
      // Load billing history
      await this.loadBillingHistory();
      
      // Load invoices
      await this.loadInvoices();
      
      // Start subscription monitoring
      this.startSubscriptionMonitoring();
      
      logger.info('Subscription service initialized');
    } catch (error) {
      logger.error('Failed to initialize subscription service:', error);
      throw error;
    }
  }

  /**
   * Load subscription configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('subscription_config', {
        enabled: true,
        supportedCurrencies: ['USD', 'EUR', 'GBP'],
        paymentGateways: ['stripe', 'paypal', 'crypto'],
        trialDays: 7,
        gracePeriod: 3,
        autoRetry: true,
        maxRetries: 3,
        taxRates: {
          US: 0.0,
          EU: 0.21,
          UK: 0.20,
          CA: 0.05,
          AU: 0.10
        },
        plans: {
          monthly: { multiplier: 1, discount: 0 },
          quarterly: { multiplier: 3, discount: 0.1 },
          yearly: { multiplier: 12, discount: 0.2 }
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Subscription configuration loaded');
    } catch (error) {
      logger.error('Error loading subscription configuration:', error);
    }
  }

  /**
   * Load subscriptions
   */
  async loadSubscriptions() {
    try {
      const jsonStore = getService('jsonStore');
      const subscriptions = await jsonStore.read('subscriptions', {});
      
      for (const [subscriptionId, subscription] of Object.entries(subscriptions)) {
        this.subscriptions.set(subscriptionId, subscription);
      }
      
      logger.debug(`Loaded ${this.subscriptions.size} subscriptions`);
    } catch (error) {
      logger.error('Error loading subscriptions:', error);
    }
  }

  /**
   * Load payment methods
   */
  async loadPaymentMethods() {
    try {
      const jsonStore = getService('jsonStore');
      const paymentMethods = await jsonStore.read('payment_methods', {});
      
      for (const [userId, methods] of Object.entries(paymentMethods)) {
        this.paymentMethods.set(userId, methods);
      }
      
      logger.debug(`Loaded payment methods for ${this.paymentMethods.size} users`);
    } catch (error) {
      logger.error('Error loading payment methods:', error);
    }
  }

  /**
   * Load billing history
   */
  async loadBillingHistory() {
    try {
      const jsonStore = getService('jsonStore');
      const billingHistory = await jsonStore.read('billing_history', {});
      
      for (const [userId, history] of Object.entries(billingHistory)) {
        this.billingHistory.set(userId, history);
      }
      
      logger.debug(`Loaded billing history for ${this.billingHistory.size} users`);
    } catch (error) {
      logger.error('Error loading billing history:', error);
    }
  }

  /**
   * Load invoices
   */
  async loadInvoices() {
    try {
      const jsonStore = getService('jsonStore');
      const invoices = await jsonStore.read('invoices', {});
      
      for (const [invoiceId, invoice] of Object.entries(invoices)) {
        this.invoices.set(invoiceId, invoice);
      }
      
      logger.debug(`Loaded ${this.invoices.size} invoices`);
    } catch (error) {
      logger.error('Error loading invoices:', error);
    }
  }

  /**
   * Create subscription
   * @param {string} userId - User ID
   * @param {string} tier - Premium tier
   * @param {object} subscriptionData - Subscription details
   * @returns {object} Subscription creation result
   */
  async createSubscription(userId, tier, subscriptionData) {
    try {
      const membershipService = getService('membershipService');
      const tierConfig = membershipService.getTierConfig(tier);
      
      if (!tierConfig) {
        return { success: false, reason: 'invalid_tier' };
      }

      // Calculate pricing
      const pricing = this.calculatePricing(tierConfig, subscriptionData);
      
      // Process payment
      const paymentResult = await this.processPayment(subscriptionData.paymentMethod, pricing);
      if (!paymentResult.success) {
        return { success: false, reason: 'payment_failed', error: paymentResult.error };
      }

      // Create subscription
      const subscriptionId = `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const subscription = {
        id: subscriptionId,
        userId,
        tier,
        status: 'active',
        createdAt: Date.now(),
        currentPeriodStart: Date.now(),
        currentPeriodEnd: this.calculatePeriodEnd(subscriptionData.billingCycle),
        billingCycle: subscriptionData.billingCycle || 'monthly',
        paymentMethod: subscriptionData.paymentMethod,
        pricing,
        autoRenew: subscriptionData.autoRenew !== false,
        trial: subscriptionData.trial || false,
        trialEnds: subscriptionData.trial ? Date.now() + (this.config.trialDays * 24 * 60 * 60 * 1000) : null,
        paymentGateway: paymentResult.gateway,
        gatewaySubscriptionId: paymentResult.gatewaySubscriptionId,
        retryCount: 0,
        lastRetry: null,
        cancelledAt: null,
        endedAt: null
      };

      this.subscriptions.set(subscriptionId, subscription);
      await this.saveSubscription(subscriptionId, subscription);

      // Add to billing history
      await this.addBillingEntry(userId, {
        type: 'subscription_created',
        subscriptionId,
        amount: pricing.total,
        currency: pricing.currency,
        timestamp: Date.now(),
        paymentMethod: subscriptionData.paymentMethod,
        gateway: paymentResult.gateway
      });

      // Update premium service
      const premiumService = getService('premiumService');
      await premiumService.upgradeUser(userId, tier, subscriptionData);

      logger.info(`Created subscription ${subscriptionId} for user ${userId}`);

      return { 
        success: true, 
        subscription,
        subscriptionId 
      };

    } catch (error) {
      logger.error('Error creating subscription:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Cancel subscription
   * @param {string} subscriptionId - Subscription ID
   * @param {string} reason - Cancellation reason
   * @param {boolean} immediate - Immediate cancellation
   * @returns {object} Cancellation result
   */
  async cancelSubscription(subscriptionId, reason = 'user_request', immediate = false) {
    try {
      const subscription = this.subscriptions.get(subscriptionId);
      if (!subscription) {
        return { success: false, reason: 'subscription_not_found' };
      }

      if (subscription.status === 'cancelled') {
        return { success: false, reason: 'already_cancelled' };
      }

      // Cancel with payment gateway
      const cancelResult = await this.cancelGatewaySubscription(subscription);
      if (!cancelResult.success && !immediate) {
        return { success: false, reason: 'gateway_cancel_failed', error: cancelResult.error };
      }

      // Update subscription
      subscription.status = 'cancelled';
      subscription.cancelledAt = Date.now();
      subscription.cancellationReason = reason;
      subscription.autoRenew = false;

      if (immediate) {
        subscription.endedAt = Date.now();
        subscription.status = 'ended';
      }

      this.subscriptions.set(subscriptionId, subscription);
      await this.saveSubscription(subscriptionId, subscription);

      // Add to billing history
      await this.addBillingEntry(subscription.userId, {
        type: 'subscription_cancelled',
        subscriptionId,
        timestamp: Date.now(),
        reason,
        immediate
      });

      // Update premium service
      if (immediate) {
        const premiumService = getService('premiumService');
        await premiumService.cancelSubscription(subscription.userId, reason);
      }

      logger.info(`Cancelled subscription ${subscriptionId}: ${reason}`);

      return { success: true };

    } catch (error) {
      logger.error('Error cancelling subscription:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Update subscription
   * @param {string} subscriptionId - Subscription ID
   * @param {object} updates - Subscription updates
   * @returns {object} Update result
   */
  async updateSubscription(subscriptionId, updates) {
    try {
      const subscription = this.subscriptions.get(subscriptionId);
      if (!subscription) {
        return { success: false, reason: 'subscription_not_found' };
      }

      // Apply updates
      Object.assign(subscription, updates);
      subscription.updatedAt = Date.now();

      this.subscriptions.set(subscriptionId, subscription);
      await this.saveSubscription(subscriptionId, subscription);

      logger.info(`Updated subscription ${subscriptionId}`);

      return { success: true, subscription };

    } catch (error) {
      logger.error('Error updating subscription:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Calculate pricing
   * @param {object} tierConfig - Tier configuration
   * @param {object} subscriptionData - Subscription data
   * @returns {object} Pricing details
   */
  calculatePricing(tierConfig, subscriptionData) {
    const billingCycle = subscriptionData.billingCycle || 'monthly';
    const currency = subscriptionData.currency || 'USD';
    const plan = this.config.plans[billingCycle];
    
    if (!plan) {
      throw new Error(`Invalid billing cycle: ${billingCycle}`);
    }

    const basePrice = tierConfig.price;
    const multipliedPrice = basePrice * plan.multiplier;
    const discountedPrice = multipliedPrice * (1 - plan.discount);
    const finalPrice = Math.round(discountedPrice * 100) / 100;

    // Apply tax
    const taxRate = this.config.taxRates[subscriptionData.country] || 0;
    const taxAmount = finalPrice * taxRate;
    const total = finalPrice + taxAmount;

    return {
      base: basePrice,
      multiplied: multipliedPrice,
      discounted: discountedPrice,
      final: finalPrice,
      tax: taxAmount,
      total,
      currency,
      billingCycle,
      discount: plan.discount,
      discountAmount: multipliedPrice - discountedPrice,
      taxRate
    };
  }

  /**
   * Calculate period end date
   * @param {string} billingCycle - Billing cycle
   * @returns {number} Period end timestamp
   */
  calculatePeriodEnd(billingCycle) {
    const now = Date.now();
    
    switch (billingCycle) {
      case 'monthly':
        return now + (30 * 24 * 60 * 60 * 1000);
      case 'quarterly':
        return now + (90 * 24 * 60 * 60 * 1000);
      case 'yearly':
        return now + (365 * 24 * 60 * 60 * 1000);
      default:
        return now + (30 * 24 * 60 * 60 * 1000);
    }
  }

  /**
   * Process payment
   * @param {object} paymentMethod - Payment method details
   * @param {object} pricing - Pricing details
   * @returns {object} Payment result
   */
  async processPayment(paymentMethod, pricing) {
    try {
      // This would integrate with actual payment gateways
      // For now, we'll simulate successful payment
      
      const gateway = paymentMethod.gateway || 'stripe';
      const gatewaySubscriptionId = `gw_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      return {
        success: true,
        gateway,
        gatewaySubscriptionId,
        transactionId: `txn_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        amount: pricing.total,
        currency: pricing.currency
      };

    } catch (error) {
      logger.error('Error processing payment:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Cancel subscription with payment gateway
   * @param {object} subscription - Subscription data
   * @returns {object} Gateway cancellation result
   */
  async cancelGatewaySubscription(subscription) {
    try {
      // This would integrate with actual payment gateways
      // For now, we'll simulate successful cancellation
      
      return {
        success: true,
        gateway: subscription.paymentGateway,
        gatewaySubscriptionId: subscription.gatewaySubscriptionId
      };

    } catch (error) {
      logger.error('Error cancelling gateway subscription:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Add billing entry
   * @param {string} userId - User ID
   * @param {object} entry - Billing entry
   */
  async addBillingEntry(userId, entry) {
    try {
      if (!this.billingHistory.has(userId)) {
        this.billingHistory.set(userId, []);
      }
      
      this.billingHistory.get(userId).push(entry);
      
      // Keep only last 100 entries
      const history = this.billingHistory.get(userId);
      if (history.length > 100) {
        this.billingHistory.set(userId, history.slice(-100));
      }
      
      // Save to database
      await this.saveBillingHistory(userId);

    } catch (error) {
      logger.error('Error adding billing entry:', error);
    }
  }

  /**
   * Get user subscriptions
   * @param {string} userId - User ID
   * @returns {Array} Array of subscriptions
   */
  getUserSubscriptions(userId) {
    return Array.from(this.subscriptions.values())
      .filter(sub => sub.userId === userId)
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  /**
   * Get active subscription
   * @param {string} userId - User ID
   * @returns {object|null} Active subscription
   */
  getActiveSubscription(userId) {
    return Array.from(this.subscriptions.values())
      .find(sub => sub.userId === userId && sub.status === 'active') || null;
  }

  /**
   * Get subscription by ID
   * @param {string} subscriptionId - Subscription ID
   * @returns {object|null} Subscription data
   */
  getSubscription(subscriptionId) {
    return this.subscriptions.get(subscriptionId) || null;
  }

  /**
   * Add payment method
   * @param {string} userId - User ID
   * @param {object} paymentMethod - Payment method details
   */
  async addPaymentMethod(userId, paymentMethod) {
    try {
      if (!this.paymentMethods.has(userId)) {
        this.paymentMethods.set(userId, []);
      }
      
      const method = {
        id: `pm_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
        ...paymentMethod,
        createdAt: Date.now(),
        isDefault: this.paymentMethods.get(userId).length === 0
      };

      this.paymentMethods.get(userId).push(method);
      await this.savePaymentMethods(userId);

      logger.info(`Added payment method for user ${userId}`);

      return method;

    } catch (error) {
      logger.error('Error adding payment method:', error);
      throw error;
    }
  }

  /**
   * Remove payment method
   * @param {string} userId - User ID
   * @param {string} methodId - Payment method ID
   */
  async removePaymentMethod(userId, methodId) {
    try {
      const methods = this.paymentMethods.get(userId);
      if (!methods) return;

      const index = methods.findIndex(m => m.id === methodId);
      if (index === -1) return;

      methods.splice(index, 1);
      await this.savePaymentMethods(userId);

      logger.info(`Removed payment method ${methodId} for user ${userId}`);

    } catch (error) {
      logger.error('Error removing payment method:', error);
    }
  }

  /**
   * Get user payment methods
   * @param {string} userId - User ID
   * @returns {Array} Array of payment methods
   */
  getPaymentMethods(userId) {
    return this.paymentMethods.get(userId) || [];
  }

  /**
   * Get billing history
   * @param {string} userId - User ID
   * @param {number} limit - Number of entries to return
   * @returns {Array} Billing history
   */
  getBillingHistory(userId, limit = 50) {
    const history = this.billingHistory.get(userId) || [];
    return history.slice(-limit).reverse();
  }

  /**
   * Create invoice
   * @param {string} userId - User ID
   * @param {object} invoiceData - Invoice data
   * @returns {object} Invoice creation result
   */
  async createInvoice(userId, invoiceData) {
    try {
      const invoiceId = `inv_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const invoice = {
        id: invoiceId,
        userId,
        ...invoiceData,
        status: 'pending',
        createdAt: Date.now(),
        dueDate: Date.now() + (7 * 24 * 60 * 60 * 1000), // 7 days
        paidAt: null,
        items: invoiceData.items || []
      };

      this.invoices.set(invoiceId, invoice);
      await this.saveInvoice(invoiceId, invoice);

      logger.info(`Created invoice ${invoiceId} for user ${userId}`);

      return { success: true, invoice };

    } catch (error) {
      logger.error('Error creating invoice:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Pay invoice
   * @param {string} invoiceId - Invoice ID
   * @param {object} paymentMethod - Payment method
   * @returns {object} Payment result
   */
  async payInvoice(invoiceId, paymentMethod) {
    try {
      const invoice = this.invoices.get(invoiceId);
      if (!invoice) {
        return { success: false, reason: 'invoice_not_found' };
      }

      if (invoice.status === 'paid') {
        return { success: false, reason: 'already_paid' };
      }

      // Process payment
      const paymentResult = await this.processPayment(paymentMethod, {
        total: invoice.total,
        currency: invoice.currency
      });

      if (!paymentResult.success) {
        return { success: false, reason: 'payment_failed', error: paymentResult.error };
      }

      // Update invoice
      invoice.status = 'paid';
      invoice.paidAt = Date.now();
      invoice.paymentMethod = paymentMethod.gateway;
      invoice.transactionId = paymentResult.transactionId;

      this.invoices.set(invoiceId, invoice);
      await this.saveInvoice(invoiceId, invoice);

      // Add to billing history
      await this.addBillingEntry(invoice.userId, {
        type: 'invoice_paid',
        invoiceId,
        amount: invoice.total,
        currency: invoice.currency,
        timestamp: Date.now(),
        transactionId: paymentResult.transactionId
      });

      logger.info(`Paid invoice ${invoiceId} for user ${invoice.userId}`);

      return { success: true, invoice };

    } catch (error) {
      logger.error('Error paying invoice:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Start subscription monitoring
   */
  startSubscriptionMonitoring() {
    // Check subscriptions every hour
    setInterval(async () => {
      await this.monitorSubscriptions();
    }, 60 * 60 * 1000);
  }

  /**
   * Monitor subscriptions for renewals and expirations
   */
  async monitorSubscriptions() {
    try {
      const now = Date.now();
      const renewalThreshold = 3 * 24 * 60 * 60 * 1000; // 3 days before expiry

      for (const [subscriptionId, subscription] of this.subscriptions.entries()) {
        if (subscription.status !== 'active') continue;

        // Check for upcoming renewal
        if (subscription.currentPeriodEnd - now <= renewalThreshold) {
          await this.handleUpcomingRenewal(subscriptionId, subscription);
        }

        // Check for expiration
        if (now > subscription.currentPeriodEnd) {
          await this.handleSubscriptionExpiration(subscriptionId, subscription);
        }
      }

    } catch (error) {
      logger.error('Error monitoring subscriptions:', error);
    }
  }

  /**
   * Handle upcoming renewal
   * @param {string} subscriptionId - Subscription ID
   * @param {object} subscription - Subscription data
   */
  async handleUpcomingRenewal(subscriptionId, subscription) {
    try {
      if (!subscription.autoRenew) return;

      // Send renewal notification
      await this.sendRenewalNotification(subscription);

      logger.info(`Upcoming renewal for subscription ${subscriptionId}`);

    } catch (error) {
      logger.error('Error handling upcoming renewal:', error);
    }
  }

  /**
   * Handle subscription expiration
   * @param {string} subscriptionId - Subscription ID
   * @param {object} subscription - Subscription data
   */
  async handleSubscriptionExpiration(subscriptionId, subscription) {
    try {
      if (subscription.autoRenew) {
        // Attempt renewal
        const renewalResult = await this.attemptRenewal(subscription);
        if (renewalResult.success) {
          return;
        }
      }

      // Mark as expired
      subscription.status = 'expired';
      subscription.endedAt = Date.now();

      this.subscriptions.set(subscriptionId, subscription);
      await this.saveSubscription(subscriptionId, subscription);

      // Update premium service
      const premiumService = getService('premiumService');
      await premiumService.cancelSubscription(subscription.userId, 'subscription_expired');

      logger.info(`Subscription ${subscriptionId} expired`);

    } catch (error) {
      logger.error('Error handling subscription expiration:', error);
    }
  }

  /**
   * Attempt subscription renewal
   * @param {object} subscription - Subscription data
   * @returns {object} Renewal result
   */
  async attemptRenewal(subscription) {
    try {
      // Process renewal payment
      const renewalResult = await this.processPayment(
        { gateway: subscription.paymentGateway },
        subscription.pricing
      );

      if (!renewalResult.success) {
        // Handle failed renewal
        subscription.retryCount++;
        subscription.lastRetry = Date.now();
        
        if (subscription.retryCount >= this.config.maxRetries) {
          subscription.status = 'failed';
        }
        
        return { success: false, reason: 'payment_failed' };
      }

      // Update subscription
      subscription.currentPeriodStart = Date.now();
      subscription.currentPeriodEnd = this.calculatePeriodEnd(subscription.billingCycle);
      subscription.retryCount = 0;
      subscription.lastRetry = null;

      this.subscriptions.set(subscription.id, subscription);
      await this.saveSubscription(subscription.id, subscription);

      // Add to billing history
      await this.addBillingEntry(subscription.userId, {
        type: 'subscription_renewed',
        subscriptionId: subscription.id,
        amount: subscription.pricing.total,
        currency: subscription.pricing.currency,
        timestamp: Date.now(),
        transactionId: renewalResult.transactionId
      });

      return { success: true };

    } catch (error) {
      logger.error('Error attempting renewal:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Send renewal notification
   * @param {object} subscription - Subscription data
   */
  async sendRenewalNotification(subscription) {
    try {
      const client = getService('bot').getClient();
      const user = await client.users.fetch(subscription.userId).catch(() => null);
      
      if (!user) return;

      const embed = buildEmbed({
        type: 'warning',
        title: '💳 Subscription Renewal',
        description: `Your subscription will renew soon.`,
        fields: [
          {
            name: 'Plan',
            value: subscription.tier,
            inline: true
          },
          {
            name: 'Amount',
            value: `${subscription.pricing.currency} ${subscription.pricing.total}`,
            inline: true
          },
          {
            name: 'Renewal Date',
            value: formatTimestamp(subscription.currentPeriodEnd),
            inline: true
          }
        ],
        timestamp: true
      });

      await user.send({ embeds: [embed] }).catch(() => {});

    } catch (error) {
      logger.error('Error sending renewal notification:', error);
    }
  }

  /**
   * Save subscription to database
   */
  async saveSubscription(subscriptionId, subscription) {
    try {
      const jsonStore = getService('jsonStore');
      const subscriptions = await jsonStore.read('subscriptions', {});
      subscriptions[subscriptionId] = subscription;
      await jsonStore.write('subscriptions', subscriptions);
    } catch (error) {
      logger.error('Error saving subscription:', error);
    }
  }

  /**
   * Save payment methods to database
   */
  async savePaymentMethods(userId) {
    try {
      const jsonStore = getService('jsonStore');
      const paymentMethods = await jsonStore.read('payment_methods', {});
      paymentMethods[userId] = this.paymentMethods.get(userId);
      await jsonStore.write('payment_methods', paymentMethods);
    } catch (error) {
      logger.error('Error saving payment methods:', error);
    }
  }

  /**
   * Save billing history to database
   */
  async saveBillingHistory(userId) {
    try {
      const jsonStore = getService('jsonStore');
      const billingHistory = await jsonStore.read('billing_history', {});
      billingHistory[userId] = this.billingHistory.get(userId);
      await jsonStore.write('billing_history', billingHistory);
    } catch (error) {
      logger.error('Error saving billing history:', error);
    }
  }

  /**
   * Save invoice to database
   */
  async saveInvoice(invoiceId, invoice) {
    try {
      const jsonStore = getService('jsonStore');
      const invoices = await jsonStore.read('invoices', {});
      invoices[invoiceId] = invoice;
      await jsonStore.write('invoices', invoices);
    } catch (error) {
      logger.error('Error saving invoice:', error);
    }
  }

  /**
   * Get subscription statistics
   * @returns {object} Subscription statistics
   */
  getStatistics() {
    const activeSubscriptions = Array.from(this.subscriptions.values())
      .filter(sub => sub.status === 'active');

    const revenue = activeSubscriptions.reduce((sum, sub) => sum + (sub.pricing?.total || 0), 0);

    const statusStats = {};
    for (const subscription of this.subscriptions.values()) {
      statusStats[subscription.status] = (statusStats[subscription.status] || 0) + 1;
    }

    return {
      totalSubscriptions: this.subscriptions.size,
      activeSubscriptions: activeSubscriptions.length,
      revenue,
      statusStats,
      paymentMethods: this.paymentMethods.size,
      invoices: this.invoices.size,
      config: this.config
    };
  }
}

module.exports = { SubscriptionService };
