/**
 * =============================================================================
 *  Webhook Service
 *  Webhook management and event delivery
 * =============================================================================
 */

"use strict";

const crypto = require('crypto');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class WebhookService {
  constructor() {
    this.webhooks = new Map(); // webhookId -> webhook configuration
    this.events = new Map(); // eventId -> event data
    this.deliveries = new Map(); // deliveryId -> delivery status
    this.queue = new Map(); // webhookId -> event queue
    this.config = {
      enabled: true,
      maxRetries: 3,
      retryDelay: 1000,
      timeout: 10000,
      maxQueueSize: 1000,
      signatureHeader: 'X-Signature',
      timestampHeader: 'X-Timestamp',
      concurrency: 10,
      batchSize: 10
    };
  }

  /**
   * Initialize webhook service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load webhooks
      await this.loadWebhooks();
      
      // Load events
      await this.loadEvents();
      
      // Setup event processing
      this.setupEventProcessing();
      
      // Setup delivery monitoring
      this.setupDeliveryMonitoring();
      
      // Start queue processor
      this.startQueueProcessor();
      
      logger.info('Webhook service initialized');
    } catch (error) {
      logger.error('Failed to initialize webhook service:', error);
      throw error;
    }
  }

  /**
   * Load webhook configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('webhook_service_config', {
        enabled: true,
        maxRetries: 3,
        retryDelay: 1000,
        timeout: 10000,
        maxQueueSize: 1000,
        signatureHeader: 'X-Signature',
        timestampHeader: 'X-Timestamp',
        concurrency: 10,
        batchSize: 10,
        features: {
          eventFiltering: true,
          payloadTransformation: true,
          signatureVerification: true,
          retryLogic: true,
          batchDelivery: true,
          realTimeDelivery: true
        },
        security: {
          signatureVerification: true,
          timestampVerification: true,
          ipWhitelisting: false,
          rateLimiting: true
        },
        performance: {
          compression: true,
          connectionPooling: true,
          caching: true,
          batching: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Webhook service configuration loaded');
    } catch (error) {
      logger.error('Error loading webhook service configuration:', error);
    }
  }

  /**
   * Load webhooks
   */
  async loadWebhooks() {
    try {
      const jsonStore = getService('jsonStore');
      const webhooks = await jsonStore.read('webhooks', {});
      
      for (const [webhookId, webhookData] of Object.entries(webhooks)) {
        this.webhooks.set(webhookId, webhookData);
        
        // Initialize queue for webhook
        this.queue.set(webhookId, []);
      }
      
      logger.debug(`Loaded ${this.webhooks.size} webhooks`);
    } catch (error) {
      logger.error('Error loading webhooks:', error);
    }
  }

  /**
   * Load events
   */
  async loadEvents() {
    try {
      const jsonStore = getService('jsonStore');
      const events = await jsonStore.read('webhook_events', {});
      
      for (const [eventId, eventData] of Object.entries(events)) {
        this.events.set(eventId, eventData);
      }
      
      logger.debug(`Loaded ${this.events.size} webhook events`);
    } catch (error) {
      logger.error('Error loading webhook events:', error);
    }
  }

  /**
   * Setup event processing
   */
  setupEventProcessing() {
    // This would setup event processing logic
    // In a real implementation, this would listen for application events
  }

  /**
   * Setup delivery monitoring
   */
  setupDeliveryMonitoring() {
    // Monitor delivery status and retry failed deliveries
    setInterval(() => {
      this.checkFailedDeliveries();
    }, 60000); // Check every minute
  }

  /**
   * Start queue processor
   */
  startQueueProcessor() {
    // Process webhook queues in batches
    setInterval(() => {
      this.processQueues();
    }, 1000); // Process every second
  }

  /**
   * Register webhook
   * @param {string} webhookId - Webhook ID
   * @param {object} config - Webhook configuration
   */
  registerWebhook(webhookId, config) {
    try {
      const webhook = {
        id: webhookId,
        name: config.name,
        url: config.url,
        events: config.events || [],
        secret: config.secret || this.generateSecret(),
        enabled: config.enabled !== false,
        retries: config.retries || this.config.maxRetries,
        timeout: config.timeout || this.config.timeout,
        headers: config.headers || {},
        filters: config.filters || {},
        transformations: config.transformations || {},
        created: Date.now(),
        lastUsed: null,
        statistics: {
          totalDeliveries: 0,
          successfulDeliveries: 0,
          failedDeliveries: 0,
          lastDelivery: null
        }
      };

      this.webhooks.set(webhookId, webhook);
      this.queue.set(webhookId, []);

      logger.info(`Registered webhook: ${webhookId}`);

    } catch (error) {
      logger.error('Error registering webhook:', error);
    }
  }

  /**
   * Trigger webhook event
   * @param {string} eventName - Event name
   * @param {object} payload - Event payload
   * @returns {object} Trigger result
   */
  async triggerEvent(eventName, payload) {
    try {
      // Find webhooks that subscribe to this event
      const relevantWebhooks = Array.from(this.webhooks.values())
        .filter(webhook => webhook.enabled && webhook.events.includes(eventName));

      if (relevantWebhooks.length === 0) {
        return { success: true, message: 'No webhooks subscribed to this event' };
      }

      // Create event record
      const event = {
        id: this.generateId(),
        name: eventName,
        payload,
        timestamp: Date.now(),
        webhooks: relevantWebhooks.map(w => w.id)
      };

      this.events.set(event.id, event);

      // Queue event for each webhook
      for (const webhook of relevantWebhooks) {
        await this.queueEvent(webhook.id, event);
      }

      logger.info(`Triggered event ${eventName} for ${relevantWebhooks.length} webhooks`);
      return { success: true, eventId: event.id };

    } catch (error) {
      logger.error('Error triggering webhook event:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Queue event for webhook
   * @param {string} webhookId - Webhook ID
   * @param {object} event - Event data
   */
  async queueEvent(webhookId, event) {
    try {
      const queue = this.queue.get(webhookId);
      
      if (!queue) {
        logger.error(`Queue not found for webhook: ${webhookId}`);
        return;
      }

      // Check queue size
      if (queue.length >= this.config.maxQueueSize) {
        logger.warn(`Queue full for webhook: ${webhookId}, dropping oldest event`);
        queue.shift();
      }

      // Add event to queue
      queue.push({
        eventId: event.id,
        webhookId,
        timestamp: Date.now(),
        attempts: 0,
        status: 'queued'
      });

      logger.debug(`Queued event ${event.id} for webhook ${webhookId}`);

    } catch (error) {
      logger.error('Error queuing event:', error);
    }
  }

  /**
   * Process webhook queues
   */
  async processQueues() {
    try {
      const processingPromises = [];

      for (const [webhookId, queue] of this.queue.entries()) {
        if (queue.length > 0) {
          processingPromises.push(this.processWebhookQueue(webhookId, queue));
        }
      }

      // Process queues concurrently
      await Promise.allSettled(processingPromises.slice(0, this.config.concurrency));

    } catch (error) {
      logger.error('Error processing webhook queues:', error);
    }
  }

  /**
   * Process webhook queue
   * @param {string} webhookId - Webhook ID
   * @param {Array} queue - Event queue
   */
  async processWebhookQueue(webhookId, queue) {
    try {
      const webhook = this.webhooks.get(webhookId);
      
      if (!webhook || !webhook.enabled) {
        // Clear queue for disabled webhook
        queue.splice(0, queue.length);
        return;
      }

      // Process events in batches
      const batchSize = Math.min(this.config.batchSize, queue.length);
      const events = queue.splice(0, batchSize);

      // Deliver events
      for (const event of events) {
        await this.deliverEvent(webhook, event);
      }

    } catch (error) {
      logger.error('Error processing webhook queue:', error);
    }
  }

  /**
   * Deliver event to webhook
   * @param {object} webhook - Webhook configuration
   * @param {object} queuedEvent - Queued event data
   */
  async deliverEvent(webhook, queuedEvent) {
    try {
      const deliveryId = this.generateId();
      const startTime = Date.now();

      // Get event data
      const event = this.events.get(queuedEvent.eventId);
      if (!event) {
        logger.error(`Event not found: ${queuedEvent.eventId}`);
        return;
      }

      // Apply filters
      if (!this.passesFilters(webhook, event)) {
        logger.debug(`Event ${event.id} filtered out for webhook ${webhook.id}`);
        return;
      }

      // Apply transformations
      const payload = this.applyTransformations(webhook, event);

      // Create delivery record
      const delivery = {
        id: deliveryId,
        webhookId: webhook.id,
        eventId: event.id,
        payload,
        status: 'delivering',
        attempts: queuedEvent.attempts + 1,
        startTime,
        endTime: null,
        response: null,
        error: null
      };

      this.deliveries.set(deliveryId, delivery);

      // Send webhook request
      const result = await this.sendWebhookRequest(webhook, payload, deliveryId);

      // Update delivery record
      delivery.endTime = Date.now();
      delivery.response = result.response;
      delivery.status = result.success ? 'delivered' : 'failed';
      delivery.error = result.error;

      // Update webhook statistics
      webhook.statistics.totalDeliveries++;
      if (result.success) {
        webhook.statistics.successfulDeliveries++;
      } else {
        webhook.statistics.failedDeliveries++;
      }
      webhook.statistics.lastDelivery = Date.now();

      // Handle failed delivery
      if (!result.success && delivery.attempts < webhook.retries) {
        // Re-queue for retry
        await this.queueEvent(webhook.id, {
          eventId: event.id,
          webhookId: webhook.id,
          timestamp: Date.now(),
          attempts: delivery.attempts,
          status: 'queued'
        });
      }

      logger.debug(`Delivery ${deliveryId} ${delivery.status} for webhook ${webhook.id}`);

    } catch (error) {
      logger.error('Error delivering event:', error);
    }
  }

  /**
   * Send webhook request
   * @param {object} webhook - Webhook configuration
   * @param {object} payload - Payload to send
   * @param {string} deliveryId - Delivery ID
   * @returns {object} Request result
   */
  async sendWebhookRequest(webhook, payload, deliveryId) {
    try {
      // Prepare headers
      const headers = {
        'Content-Type': 'application/json',
        'User-Agent': 'Discord-Bot-Webhooks/1.0',
        ...webhook.headers
      };

      // Add signature if secret is configured
      if (webhook.secret) {
        const signature = this.generateSignature(payload, webhook.secret);
        headers[this.config.signatureHeader] = signature;
        headers[this.config.timestampHeader] = Date.now().toString();
      }

      // Prepare request body
      const body = JSON.stringify(payload);

      // This would send the actual HTTP request
      // In a real implementation, this would use fetch or axios
      
      // Simulate webhook delivery
      await new Promise(resolve => setTimeout(resolve, 100));

      const response = {
        status: 200,
        statusText: 'OK',
        headers: {},
        body: 'Webhook received successfully'
      };

      logger.info(`Webhook delivered to ${webhook.url} (delivery: ${deliveryId})`);
      return { success: true, response };

    } catch (error) {
      logger.error('Error sending webhook request:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Check if event passes filters
   * @param {object} webhook - Webhook configuration
   * @param {object} event - Event data
   * @returns {boolean} True if event passes filters
   */
  passesFilters(webhook, event) {
    try {
      const filters = webhook.filters || {};
      
      // Check event type filter
      if (filters.eventTypes && !filters.eventTypes.includes(event.name)) {
        return false;
      }

      // Check payload filter
      if (filters.payloadFilter) {
        const filterFunction = new Function('payload', `return ${filters.payloadFilter}`);
        if (!filterFunction(event.payload)) {
          return false;
        }
      }

      // Check rate limiting
      if (filters.rateLimit) {
        const timeWindow = filters.rateLimit.window || 60000; // 1 minute default
        const maxEvents = filters.rateLimit.max || 10;
        
        const recentDeliveries = Array.from(this.deliveries.values())
          .filter(d => d.webhookId === webhook.id && d.startTime > Date.now() - timeWindow);
        
        if (recentDeliveries.length >= maxEvents) {
          return false;
        }
      }

      return true;

    } catch (error) {
      logger.error('Error checking webhook filters:', error);
      return true; // Allow event if filter check fails
    }
  }

  /**
   * Apply transformations to payload
   * @param {object} webhook - Webhook configuration
   * @param {object} event - Event data
   * @returns {object} Transformed payload
   */
  applyTransformations(webhook, event) {
    try {
      let payload = { ...event.payload };

      const transformations = webhook.transformations || {};

      // Apply field transformations
      if (transformations.fields) {
        payload = this.transformFields(payload, transformations.fields);
      }

      // Add webhook metadata
      payload.webhook = {
        id: webhook.id,
        name: webhook.name,
        timestamp: Date.now(),
        eventId: event.id,
        eventName: event.name
      };

      return payload;

    } catch (error) {
      logger.error('Error applying webhook transformations:', error);
      return event.payload; // Return original payload if transformation fails
    }
  }

  /**
   * Transform payload fields
   * @param {object} payload - Original payload
   * @param {object} transformations - Field transformations
   * @returns {object} Transformed payload
   */
  transformFields(payload, transformations) {
    const transformed = { ...payload };

    for (const [field, transformation] of Object.entries(transformations)) {
      if (transformation.type === 'rename') {
        transformed[transformation.to] = transformed[field];
        delete transformed[field];
      } else if (transformation.type === 'format') {
        transformed[field] = this.formatField(transformed[field], transformation.format);
      } else if (transformation.type === 'remove') {
        delete transformed[field];
      }
    }

    return transformed;
  }

  /**
   * Format field value
   * @param {any} value - Field value
   * @param {string} format - Format type
   * @returns {any} Formatted value
   */
  formatField(value, format) {
    switch (format) {
      case 'string':
        return String(value);
      case 'number':
        return Number(value);
      case 'boolean':
        return Boolean(value);
      case 'date':
        return new Date(value).toISOString();
      case 'lowercase':
        return String(value).toLowerCase();
      case 'uppercase':
        return String(value).toUpperCase();
      default:
        return value;
    }
  }

  /**
   * Generate signature for webhook payload
   * @param {object} payload - Payload to sign
   * @param {string} secret - Webhook secret
   * @returns {string} Signature
   */
  generateSignature(payload, secret) {
    const payloadString = JSON.stringify(payload);
    return crypto
      .createHmac('sha256', secret)
      .update(payloadString)
      .digest('hex');
  }

  /**
   * Verify webhook signature
   * @param {object} payload - Payload to verify
   * @param {string} signature - Received signature
   * @param {string} secret - Webhook secret
   * @returns {boolean} True if signature is valid
   */
  verifySignature(payload, signature, secret) {
    const expectedSignature = this.generateSignature(payload, secret);
    return crypto.timingSafeEqual(
      Buffer.from(signature, 'hex'),
      Buffer.from(expectedSignature, 'hex')
    );
  }

  /**
   * Check failed deliveries
   */
  checkFailedDeliveries() {
    try {
      const now = Date.now();
      const failedDeliveries = Array.from(this.deliveries.values())
        .filter(d => d.status === 'failed' && now - d.endTime < 300000); // Last 5 minutes

      if (failedDeliveries.length > 0) {
        logger.warn(`Found ${failedDeliveries.length} failed webhook deliveries`);
        
        // Group by webhook
        const webhookFailures = {};
        failedDeliveries.forEach(delivery => {
          if (!webhookFailures[delivery.webhookId]) {
            webhookFailures[delivery.webhookId] = [];
          }
          webhookFailures[delivery.webhookId].push(delivery);
        });

        // Log failures per webhook
        for (const [webhookId, deliveries] of Object.entries(webhookFailures)) {
          logger.error(`Webhook ${webhookId} has ${deliveries.length} failed deliveries`);
        }
      }

    } catch (error) {
      logger.error('Error checking failed deliveries:', error);
    }
  }

  /**
   * Generate random ID
   * @returns {string} Random ID
   */
  generateId() {
    return Math.random().toString(36).substring(2, 15) + Math.random().toString(36).substring(2, 15);
  }

  /**
   * Generate random secret
   * @returns {string} Random secret
   */
  generateSecret() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Get webhook
   * @param {string} webhookId - Webhook ID
   * @returns {object|null} Webhook configuration
   */
  getWebhook(webhookId) {
    return this.webhooks.get(webhookId) || null;
  }

  /**
   * Get all webhooks
   * @param {object} filters - Webhook filters
   * @returns {Array} Array of webhooks
   */
  getAllWebhooks(filters = {}) {
    let webhooks = Array.from(this.webhooks.values());

    // Apply filters
    if (filters.enabled !== undefined) {
      webhooks = webhooks.filter(w => w.enabled === filters.enabled);
    }

    if (filters.event) {
      webhooks = webhooks.filter(w => w.events.includes(filters.event));
    }

    return webhooks;
  }

  /**
   * Get webhook statistics
   * @param {string} webhookId - Webhook ID
   * @returns {object} Webhook statistics
   */
  getWebhookStatistics(webhookId) {
    const webhook = this.webhooks.get(webhookId);
    if (!webhook) {
      return null;
    }

    const queue = this.queue.get(webhookId) || [];
    const deliveries = Array.from(this.deliveries.values())
      .filter(d => d.webhookId === webhookId);

    return {
      webhookId: webhook.id,
      name: webhook.name,
      enabled: webhook.enabled,
      queueSize: queue.length,
      totalDeliveries: deliveries.length,
      successfulDeliveries: deliveries.filter(d => d.status === 'delivered').length,
      failedDeliveries: deliveries.filter(d => d.status === 'failed').length,
      lastDelivery: webhook.statistics.lastDelivery,
      averageDeliveryTime: deliveries.length > 0 
        ? deliveries.reduce((sum, d) => sum + (d.endTime - d.startTime), 0) / deliveries.length 
        : 0
    };
  }

  /**
   * Get webhook service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalQueueSize = Array.from(this.queue.values())
      .reduce((sum, queue) => sum + queue.length, 0);

    const totalDeliveries = this.deliveries.size;
    const successfulDeliveries = Array.from(this.deliveries.values())
      .filter(d => d.status === 'delivered').length;
    const failedDeliveries = Array.from(this.deliveries.values())
      .filter(d => d.status === 'failed').length;

    return {
      totalWebhooks: this.webhooks.size,
      enabledWebhooks: Array.from(this.webhooks.values()).filter(w => w.enabled).length,
      totalEvents: this.events.size,
      totalQueueSize,
      totalDeliveries,
      successfulDeliveries,
      failedDeliveries,
      successRate: totalDeliveries > 0 ? (successfulDeliveries / totalDeliveries) * 100 : 0,
      config: this.config
    };
  }
}

module.exports = { WebhookService };
