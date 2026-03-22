/**
 * =============================================================================
 *  Payment Gateways
 *  Payment processing and subscription management
 * =============================================================================
 */

"use strict";

const crypto = require('crypto');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class PaymentGateways {
  constructor() {
    this.gateways = new Map(); // gatewayId -> gateway configuration
    this.transactions = new Map(); // transactionId -> transaction data
    this.subscriptions = new Map(); // subscriptionId -> subscription data
    this.customers = new Map(); // customerId -> customer data
    this.config = {
      enabled: true,
      defaultCurrency: 'USD',
      webhookSecret: null,
      maxRetries: 3,
      retryDelay: 5000,
      timeout: 30000,
      testMode: true
    };
  }

  /**
   * Initialize payment gateways
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load gateways
      await this.loadGateways();
      
      // Load transactions
      await this.loadTransactions();
      
      // Load subscriptions
      await this.loadSubscriptions();
      
      // Load customers
      await this.loadCustomers();
      
      // Register default gateways
      this.registerDefaultGateways();
      
      // Setup webhook handling
      this.setupWebhookHandling();
      
      // Start monitoring
      this.startMonitoring();
      
      logger.info('Payment gateways initialized');
    } catch (error) {
      logger.error('Failed to initialize payment gateways:', error);
      throw error;
    }
  }

  /**
   * Load payment configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('payment_gateways_config', {
        enabled: true,
        defaultCurrency: 'USD',
        webhookSecret: null,
        maxRetries: 3,
        retryDelay: 5000,
        timeout: 30000,
        testMode: true,
        gateways: {
          stripe: true,
          paypal: true,
          square: false,
          braintree: false,
          razorpay: false
        },
        features: {
          subscriptions: true,
          oneTimePayments: true,
          refunds: true,
          disputes: true,
          invoicing: true,
          multiCurrency: true
        },
        security: {
          webhookVerification: true,
          encryption: true,
          fraudDetection: true,
          pciCompliance: true
        },
        notifications: {
          paymentSuccess: true,
          paymentFailure: true,
          subscriptionCreated: true,
          subscriptionCancelled: true,
          refundProcessed: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Payment gateways configuration loaded');
    } catch (error) {
      logger.error('Error loading payment gateways configuration:', error);
    }
  }

  /**
   * Load gateways
   */
  async loadGateways() {
    try {
      const jsonStore = getService('jsonStore');
      const gateways = await jsonStore.read('payment_gateways', {});
      
      for (const [gatewayId, gatewayData] of Object.entries(gateways)) {
        this.gateways.set(gatewayId, gatewayData);
      }
      
      logger.debug(`Loaded ${this.gateways.size} payment gateways`);
    } catch (error) {
      logger.error('Error loading payment gateways:', error);
    }
  }

  /**
   * Load transactions
   */
  async loadTransactions() {
    try {
      const jsonStore = getService('jsonStore');
      const transactions = await jsonStore.read('payment_transactions', {});
      
      for (const [transactionId, transactionData] of Object.entries(transactions)) {
        this.transactions.set(transactionId, transactionData);
      }
      
      logger.debug(`Loaded ${this.transactions.size} payment transactions`);
    } catch (error) {
      logger.error('Error loading payment transactions:', error);
    }
  }

  /**
   * Load subscriptions
   */
  async loadSubscriptions() {
    try {
      const jsonStore = getService('jsonStore');
      const subscriptions = await jsonStore.read('payment_subscriptions', {});
      
      for (const [subscriptionId, subscriptionData] of Object.entries(subscriptions)) {
        this.subscriptions.set(subscriptionId, subscriptionData);
      }
      
      logger.debug(`Loaded ${this.subscriptions.size} payment subscriptions`);
    } catch (error) {
      logger.error('Error loading payment subscriptions:', error);
    }
  }

  /**
   * Load customers
   */
  async loadCustomers() {
    try {
      const jsonStore = getService('jsonStore');
      const customers = await jsonStore.read('payment_customers', {});
      
      for (const [customerId, customerData] of Object.entries(customers)) {
        this.customers.set(customerId, customerData);
      }
      
      logger.debug(`Loaded ${this.customers.size} payment customers`);
    } catch (error) {
      logger.error('Error loading payment customers:', error);
    }
  }

  /**
   * Register default gateways
   */
  registerDefaultGateways() {
    // Stripe gateway
    this.registerGateway('stripe', {
      name: 'Stripe',
      displayName: 'Stripe',
      description: 'Stripe payment gateway',
      version: '2023-10-16',
      apiUrl: 'https://api.stripe.com/v1',
      testUrl: 'https://api.stripe.com/v1',
      enabled: true,
      testMode: true,
      supportedCurrencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'],
      features: {
        oneTimePayments: true,
        subscriptions: true,
        refunds: true,
        disputes: true,
        invoicing: true,
        connect: false
      },
      credentials: {
        publishableKey: null,
        secretKey: null,
        webhookSecret: null
      },
      fees: {
        percentage: 2.9,
        fixed: 0.30,
        international: 3.4
      }
    });

    // PayPal gateway
    this.registerGateway('paypal', {
      name: 'PayPal',
      displayName: 'PayPal',
      description: 'PayPal payment gateway',
      version: '2.0',
      apiUrl: 'https://api-m.paypal.com/v1',
      testUrl: 'https://api-m.sandbox.paypal.com/v1',
      enabled: true,
      testMode: true,
      supportedCurrencies: ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'JPY'],
      features: {
        oneTimePayments: true,
        subscriptions: true,
        refunds: true,
        disputes: true,
        invoicing: true,
        connect: true
      },
      credentials: {
        clientId: null,
        clientSecret: null,
        webhookId: null
      },
      fees: {
        percentage: 2.9,
        fixed: 0.30,
        international: 3.4
      }
    });

    // Square gateway
    this.registerGateway('square', {
      name: 'Square',
      displayName: 'Square',
      description: 'Square payment gateway',
      version: '2023-10-25',
      apiUrl: 'https://connect.squareup.com/v2',
      testUrl: 'https://connect.squareupsandbox.com/v2',
      enabled: false,
      testMode: true,
      supportedCurrencies: ['USD', 'CAD', 'JPY', 'GBP', 'EUR', 'AUD'],
      features: {
        oneTimePayments: true,
        subscriptions: false,
        refunds: true,
        disputes: true,
        invoicing: true,
        connect: false
      },
      credentials: {
        applicationId: null,
        accessToken: null,
        locationId: null
      },
      fees: {
        percentage: 2.6,
        fixed: 0.10,
        international: 4.0
      }
    });

    logger.debug('Registered default payment gateways');
  }

  /**
   * Register payment gateway
   * @param {string} gatewayId - Gateway ID
   * @param {object} config - Gateway configuration
   */
  registerGateway(gatewayId, config) {
    try {
      const gateway = {
        id: gatewayId,
        name: config.name,
        displayName: config.displayName,
        description: config.description,
        version: config.version,
        apiUrl: config.apiUrl,
        testUrl: config.testUrl,
        enabled: config.enabled !== false,
        testMode: config.testMode !== false,
        supportedCurrencies: config.supportedCurrencies || ['USD'],
        features: config.features || {},
        credentials: config.credentials || {},
        fees: config.fees || {},
        created: Date.now()
      };

      this.gateways.set(gatewayId, gateway);
      logger.info(`Registered payment gateway: ${gatewayId}`);

    } catch (error) {
      logger.error('Error registering payment gateway:', error);
    }
  }

  /**
   * Process payment
   * @param {string} gatewayId - Gateway ID
   * @param {object} paymentData - Payment data
   * @returns {object} Payment result
   */
  async processPayment(gatewayId, paymentData) {
    try {
      const gateway = this.gateways.get(gatewayId);
      
      if (!gateway || !gateway.enabled) {
        return { success: false, error: 'Payment gateway not available' };
      }

      // Validate payment data
      const validation = this.validatePaymentData(paymentData, gateway);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Create transaction record
      const transactionId = this.generateTransactionId();
      const transaction = {
        id: transactionId,
        gatewayId,
        type: 'payment',
        status: 'processing',
        amount: paymentData.amount,
        currency: paymentData.currency || this.config.defaultCurrency,
        customerId: paymentData.customerId,
        paymentMethod: paymentData.paymentMethod,
        description: paymentData.description,
        metadata: paymentData.metadata || {},
        createdAt: Date.now,
        updatedAt: Date.now
      };

      this.transactions.set(transactionId, transaction);
      await this.saveTransaction(transactionId, transaction);

      // Process payment with gateway
      const result = await this.processGatewayPayment(gateway, transaction);

      // Update transaction status
      transaction.status = result.success ? 'completed' : 'failed';
      transaction.gatewayResponse = result.response;
      transaction.error = result.error;
      transaction.updatedAt = Date.now();

      this.transactions.set(transactionId, transaction);
      await this.saveTransaction(transactionId, transaction);

      // Send notifications
      if (result.success) {
        await this.sendNotification('payment_success', transaction);
      } else {
        await this.sendNotification('payment_failure', transaction);
      }

      logger.info(`Payment ${transaction.status}: ${transactionId} via ${gateway.name}`);
      return {
        success: result.success,
        transactionId,
        status: transaction.status,
        response: result.response
      };

    } catch (error) {
      logger.error('Error processing payment:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process gateway payment
   * @param {object} gateway - Gateway configuration
   * @param {object} transaction - Transaction data
   * @returns {object} Gateway result
   */
  async processGatewayPayment(gateway, transaction) {
    try {
      // This would process the actual payment with the gateway
      // In a real implementation, this would use the gateway's SDK or API
      
      // Simulate payment processing
      await new Promise(resolve => setTimeout(resolve, 1000));

      // Simulate random success/failure for demo
      const success = Math.random() > 0.1; // 90% success rate

      if (success) {
        return {
          success: true,
          response: {
            id: this.generateGatewayTransactionId(),
            status: 'succeeded',
            amount: transaction.amount,
            currency: transaction.currency,
            paidAt: Date.now()
          }
        };
      } else {
        return {
          success: false,
          error: 'Payment declined',
          response: {
            status: 'failed',
            decline_code: 'generic_decline'
          }
        };
      }

    } catch (error) {
      logger.error('Error processing gateway payment:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create subscription
   * @param {string} gatewayId - Gateway ID
   * @param {object} subscriptionData - Subscription data
   * @returns {object} Subscription result
   */
  async createSubscription(gatewayId, subscriptionData) {
    try {
      const gateway = this.gateways.get(gatewayId);
      
      if (!gateway || !gateway.enabled) {
        return { success: false, error: 'Payment gateway not available' };
      }

      if (!gateway.features.subscriptions) {
        return { success: false, error: 'Subscriptions not supported by gateway' };
      }

      // Validate subscription data
      const validation = this.validateSubscriptionData(subscriptionData, gateway);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Create subscription record
      const subscriptionId = this.generateSubscriptionId();
      const subscription = {
        id: subscriptionId,
        gatewayId,
        customerId: subscriptionData.customerId,
        planId: subscriptionData.planId,
        status: 'active',
        amount: subscriptionData.amount,
        currency: subscriptionData.currency || this.config.defaultCurrency,
        interval: subscriptionData.interval || 'month',
        trialPeriodDays: subscriptionData.trialPeriodDays || 0,
        metadata: subscriptionData.metadata || {},
        createdAt: Date.now(),
        updatedAt: Date.now,
        currentPeriodStart: Date.now(),
        currentPeriodEnd: this.calculatePeriodEnd(Date.now(), subscriptionData.interval || 'month')
      };

      this.subscriptions.set(subscriptionId, subscription);
      await this.saveSubscription(subscriptionId, subscription);

      // Create subscription with gateway
      const result = await this.createGatewaySubscription(gateway, subscription);

      // Update subscription status
      subscription.status = result.success ? 'active' : 'failed';
      subscription.gatewayResponse = result.response;
      subscription.error = result.error;
      subscription.updatedAt = Date.now();

      this.subscriptions.set(subscriptionId, subscription);
      await this.saveSubscription(subscriptionId, subscription);

      // Send notifications
      if (result.success) {
        await this.sendNotification('subscription_created', subscription);
      }

      logger.info(`Subscription ${subscription.status}: ${subscriptionId} via ${gateway.name}`);
      return {
        success: result.success,
        subscriptionId,
        status: subscription.status,
        response: result.response
      };

    } catch (error) {
      logger.error('Error creating subscription:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create gateway subscription
   * @param {object} gateway - Gateway configuration
   * @param {object} subscription - Subscription data
   * @returns {object} Gateway result
   */
  async createGatewaySubscription(gateway, subscription) {
    try {
      // This would create the actual subscription with the gateway
      // In a real implementation, this would use the gateway's SDK or API
      
      // Simulate subscription creation
      await new Promise(resolve => setTimeout(resolve, 1500));

      return {
        success: true,
        response: {
          id: this.generateGatewaySubscriptionId(),
          status: 'active',
          current_period_start: subscription.currentPeriodStart,
          current_period_end: subscription.currentPeriodEnd,
          created: Date.now()
        }
      };

    } catch (error) {
      logger.error('Error creating gateway subscription:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Cancel subscription
   * @param {string} subscriptionId - Subscription ID
   * @param {string} reason - Cancellation reason
   * @returns {object} Cancellation result
   */
  async cancelSubscription(subscriptionId, reason = 'User requested') {
    try {
      const subscription = this.subscriptions.get(subscriptionId);
      
      if (!subscription) {
        return { success: false, error: 'Subscription not found' };
      }

      const gateway = this.gateways.get(subscription.gatewayId);
      
      if (!gateway || !gateway.enabled) {
        return { success: false, error: 'Payment gateway not available' };
      }

      // Cancel subscription with gateway
      const result = await this.cancelGatewaySubscription(gateway, subscription);

      // Update subscription status
      subscription.status = result.success ? 'cancelled' : 'active';
      subscription.cancelledAt = result.success ? Date.now() : null;
      subscription.cancellationReason = result.success ? reason : null;
      subscription.gatewayResponse = result.response;
      subscription.error = result.error;
      subscription.updatedAt = Date.now();

      this.subscriptions.set(subscriptionId, subscription);
      await this.saveSubscription(subscriptionId, subscription);

      // Send notifications
      if (result.success) {
        await this.sendNotification('subscription_cancelled', subscription);
      }

      logger.info(`Subscription ${subscription.status}: ${subscriptionId}`);
      return {
        success: result.success,
        status: subscription.status
      };

    } catch (error) {
      logger.error('Error cancelling subscription:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Cancel gateway subscription
   * @param {object} gateway - Gateway configuration
   * @param {object} subscription - Subscription data
   * @returns {object} Gateway result
   */
  async cancelGatewaySubscription(gateway, subscription) {
    try {
      // This would cancel the actual subscription with the gateway
      // In a real implementation, this would use the gateway's SDK or API
      
      // Simulate subscription cancellation
      await new Promise(resolve => setTimeout(resolve, 1000));

      return {
        success: true,
        response: {
          status: 'canceled',
          canceled_at: Date.now()
        }
      };

    } catch (error) {
      logger.error('Error cancelling gateway subscription:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process refund
   * @param {string} transactionId - Transaction ID
   * @param {number} amount - Refund amount
   * @param {string} reason - Refund reason
   * @returns {object} Refund result
   */
  async processRefund(transactionId, amount, reason = 'Customer requested') {
    try {
      const transaction = this.transactions.get(transactionId);
      
      if (!transaction) {
        return { success: false, error: 'Transaction not found' };
      }

      if (transaction.status !== 'completed') {
        return { success: false, error: 'Transaction cannot be refunded' };
      }

      const gateway = this.gateways.get(transaction.gatewayId);
      
      if (!gateway || !gateway.enabled) {
        return { success: false, error: 'Payment gateway not available' };
      }

      if (!gateway.features.refunds) {
        return { success: false, error: 'Refunds not supported by gateway' };
      }

      // Validate refund amount
      if (amount > transaction.amount) {
        return { success: false, error: 'Refund amount cannot exceed transaction amount' };
      }

      // Create refund record
      const refundId = this.generateRefundId();
      const refund = {
        id: refundId,
        transactionId,
        amount,
        reason,
        status: 'processing',
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

      // Process refund with gateway
      const result = await this.processGatewayRefund(gateway, transaction, refund);

      // Update refund status
      refund.status = result.success ? 'succeeded' : 'failed';
      refund.gatewayResponse = result.response;
      refund.error = result.error;
      refund.updatedAt = Date.now();

      // Update transaction
      transaction.refunds = transaction.refunds || [];
      transaction.refunds.push(refund);
      transaction.updatedAt = Date.now();

      this.transactions.set(transactionId, transaction);
      await this.saveTransaction(transactionId, transaction);

      // Send notifications
      if (result.success) {
        await this.sendNotification('refund_processed', { transaction, refund });
      }

      logger.info(`Refund ${refund.status}: ${refundId} for transaction ${transactionId}`);
      return {
        success: result.success,
        refundId,
        status: refund.status
      };

    } catch (error) {
      logger.error('Error processing refund:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Process gateway refund
   * @param {object} gateway - Gateway configuration
   * @param {object} transaction - Transaction data
   * @param {object} refund - Refund data
   * @returns {object} Gateway result
   */
  async processGatewayRefund(gateway, transaction, refund) {
    try {
      // This would process the actual refund with the gateway
      // In a real implementation, this would use the gateway's SDK or API
      
      // Simulate refund processing
      await new Promise(resolve => setTimeout(resolve, 500));

      return {
        success: true,
        response: {
          id: this.generateGatewayRefundId(),
          status: 'succeeded',
          amount: refund.amount,
          currency: transaction.currency,
          created: Date.now()
        }
      };

    } catch (error) {
      logger.error('Error processing gateway refund:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Validate payment data
   * @param {object} paymentData - Payment data
   * @param {object} gateway - Gateway configuration
   * @returns {object} Validation result
   */
  validatePaymentData(paymentData, gateway) {
    try {
      // Check required fields
      if (!paymentData.amount || paymentData.amount <= 0) {
        return { valid: false, error: 'Invalid amount' };
      }

      if (!paymentData.customerId) {
        return { valid: false, error: 'Customer ID required' };
      }

      if (!paymentData.paymentMethod) {
        return { valid: false, error: 'Payment method required' };
      }

      // Check currency
      const currency = paymentData.currency || this.config.defaultCurrency;
      if (!gateway.supportedCurrencies.includes(currency)) {
        return { valid: false, error: `Currency ${currency} not supported` };
      }

      return { valid: true };

    } catch (error) {
      logger.error('Error validating payment data:', error);
      return { valid: false, error: 'Validation failed' };
    }
  }

  /**
   * Validate subscription data
   * @param {object} subscriptionData - Subscription data
   * @param {object} gateway - Gateway configuration
   * @returns {object} Validation result
   */
  validateSubscriptionData(subscriptionData, gateway) {
    try {
      // Check required fields
      if (!subscriptionData.customerId) {
        return { valid: false, error: 'Customer ID required' };
      }

      if (!subscriptionData.planId) {
        return { valid: false, error: 'Plan ID required' };
      }

      if (!subscriptionData.amount || subscriptionData.amount <= 0) {
        return { valid: false, error: 'Invalid amount' };
      }

      // Check interval
      const validIntervals = ['day', 'week', 'month', 'year'];
      if (subscriptionData.interval && !validIntervals.includes(subscriptionData.interval)) {
        return { valid: false, error: 'Invalid interval' };
      }

      // Check currency
      const currency = subscriptionData.currency || this.config.defaultCurrency;
      if (!gateway.supportedCurrencies.includes(currency)) {
        return { valid: false, error: `Currency ${currency} not supported` };
      }

      return { valid: true };

    } catch (error) {
      logger.error('Error validating subscription data:', error);
      return { valid: false, error: 'Validation failed' };
    }
  }

  /**
   * Calculate period end
   * @param {number} startTime - Start time
   * @param {string} interval - Interval type
   * @returns {number} Period end time
   */
  calculatePeriodEnd(startTime, interval) {
    const periodLengths = {
      day: 24 * 60 * 60 * 1000,
      week: 7 * 24 * 60 * 60 * 1000,
      month: 30 * 24 * 60 * 60 * 1000,
      year: 365 * 24 * 60 * 60 * 1000
    };

    return startTime + periodLengths[interval];
  }

  /**
   * Setup webhook handling
   */
  setupWebhookHandling() {
    // This would setup webhook event handlers
    // In a real implementation, this would listen for webhook events from payment gateways
  }

  /**
   * Start monitoring
   */
  startMonitoring() {
    // Monitor subscription renewals
    setInterval(() => {
      this.checkSubscriptionRenewals();
    }, 60 * 60 * 1000); // Check every hour

    // Monitor failed transactions
    setInterval(() => {
      this.retryFailedTransactions();
    }, 5 * 60 * 1000); // Check every 5 minutes
  }

  /**
   * Check subscription renewals
   */
  checkSubscriptionRenewals() {
    try {
      const now = Date.now();
      const renewalsNeeded = [];

      for (const [subscriptionId, subscription] of this.subscriptions.entries()) {
        if (subscription.status === 'active' && now >= subscription.currentPeriodEnd) {
          renewalsNeeded.push(subscription);
        }
      }

      if (renewalsNeeded.length > 0) {
        logger.info(`Found ${renewalsNeeded.length} subscriptions needing renewal`);
        // Process renewals
      }

    } catch (error) {
      logger.error('Error checking subscription renewals:', error);
    }
  }

  /**
   * Retry failed transactions
   */
  retryFailedTransactions() {
    try {
      const failedTransactions = Array.from(this.transactions.values())
        .filter(t => t.status === 'failed' && Date.now() - t.updatedAt < 300000); // Last 5 minutes

      if (failedTransactions.length > 0) {
        logger.info(`Found ${failedTransactions.length} failed transactions to retry`);
        // Process retries
      }

    } catch (error) {
      logger.error('Error retrying failed transactions:', error);
    }
  }

  /**
   * Send notification
   * @param {string} type - Notification type
   * @param {object} data - Notification data
   */
  async sendNotification(type, data) {
    try {
      if (!this.config.notifications || !this.config.notifications[type]) {
        return;
      }

      // This would send notifications via various channels
      // In a real implementation, this would use email, SMS, push notifications, etc.
      
      logger.info(`Payment notification: ${type}`);

    } catch (error) {
      logger.error('Error sending notification:', error);
    }
  }

  /**
   * Generate transaction ID
   * @returns {string} Transaction ID
   */
  generateTransactionId() {
    return `txn_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate subscription ID
   * @returns {string} Subscription ID
   */
  generateSubscriptionId() {
    return `sub_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate refund ID
   * @returns {string} Refund ID
   */
  generateRefundId() {
    return `ref_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate gateway transaction ID
   * @returns {string} Gateway transaction ID
   */
  generateGatewayTransactionId() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Generate gateway subscription ID
   * @returns {string} Gateway subscription ID
   */
  generateGatewaySubscriptionId() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Generate gateway refund ID
   * @returns {string} Gateway refund ID
   */
  generateGatewayRefundId() {
    return crypto.randomBytes(16).toString('hex');
  }

  /**
   * Save transaction to database
   */
  async saveTransaction(transactionId, transaction) {
    try {
      const jsonStore = getService('jsonStore');
      const transactions = await jsonStore.read('payment_transactions', {});
      
      if (transaction) {
        transactions[transactionId] = transaction;
      } else {
        delete transactions[transactionId];
      }
      
      await jsonStore.write('payment_transactions', transactions);
    } catch (error) {
      logger.error('Error saving payment transaction:', error);
    }
  }

  /**
   * Save subscription to database
   */
  async saveSubscription(subscriptionId, subscription) {
    try {
      const jsonStore = getService('jsonStore');
      const subscriptions = await jsonStore.read('payment_subscriptions', {});
      
      if (subscription) {
        subscriptions[subscriptionId] = subscription;
      } else {
        delete subscriptions[subscriptionId];
      }
      
      await jsonStore.write('payment_subscriptions', subscriptions);
    } catch (error) {
      logger.error('Error saving payment subscription:', error);
    }
  }

  /**
   * Get payment gateway
   * @param {string} gatewayId - Gateway ID
   * @returns {object|null} Gateway configuration
   */
  getGateway(gatewayId) {
    return this.gateways.get(gatewayId) || null;
  }

  /**
   * Get all gateways
   * @param {object} filters - Gateway filters
   * @returns {Array} Array of gateways
   */
  getAllGateways(filters = {}) {
    let gateways = Array.from(this.gateways.values());

    // Apply filters
    if (filters.enabled !== undefined) {
      gateways = gateways.filter(g => g.enabled === filters.enabled);
    }

    if (filters.testMode !== undefined) {
      gateways = gateways.filter(g => g.testMode === filters.testMode);
    }

    return gateways;
  }

  /**
   * Get payment gateways statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalGateways: this.gateways.size,
      enabledGateways: Array.from(this.gateways.values()).filter(g => g.enabled).length,
      totalTransactions: this.transactions.size,
      completedTransactions: Array.from(this.transactions.values()).filter(t => t.status === 'completed').length,
      failedTransactions: Array.from(this.transactions.values()).filter(t => t.status === 'failed').length,
      totalSubscriptions: this.subscriptions.size,
      activeSubscriptions: Array.from(this.subscriptions.values()).filter(s => s.status === 'active').length,
      config: this.config
    };
  }
}

module.exports = { PaymentGateways };
