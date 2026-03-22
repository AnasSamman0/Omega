/**
 * =============================================================================
 *  Alert Manager
 *  Alert management, notification, and escalation
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class AlertManager {
  constructor() {
    this.alerts = new Map(); // alertId -> alert data
    this.rules = new Map(); // ruleId -> alert rule
    this.escalations = new Map(); // escalationId -> escalation policy
    this.notifications = new Map(); // notificationId -> notification data
    this.config = {
      enabled: true,
      defaultSeverity: 'medium',
      autoResolve: true,
      resolveTimeout: 300000, // 5 minutes
      maxAlerts: 1000,
      notificationChannels: ['email', 'slack', 'webhook'],
      escalationEnabled: true
    };
  }

  /**
   * Initialize alert manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load alerts
      await this.loadAlerts();
      
      // Load rules
      await this.loadRules();
      
      // Load escalations
      await this.loadEscalations();
      
      // Load notifications
      await this.loadNotifications();
      
      // Register default rules
      this.registerDefaultRules();
      
      // Setup alert processing
      this.setupAlertProcessing();
      
      // Start cleanup intervals
      this.startCleanupIntervals();
      
      logger.info('Alert manager initialized');
    } catch (error) {
      logger.error('Failed to initialize alert manager:', error);
      throw error;
    }
  }

  /**
   * Load alert configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('alert_manager_config', {
        enabled: true,
        defaultSeverity: 'medium',
        autoResolve: true,
        resolveTimeout: 300000,
        maxAlerts: 1000,
        notificationChannels: ['email', 'slack', 'webhook'],
        escalationEnabled: true,
        features: {
          alerting: true,
          escalation: true,
          autoResolution: true,
          deduplication: true,
          grouping: true,
          suppression: true
        },
        notifications: {
          email: true,
          slack: true,
          webhook: true,
          sms: false,
          push: false
        },
        thresholds: {
          errorRate: 5,
          responseTime: 5000,
          cpuUsage: 80,
          memoryUsage: 85,
          diskUsage: 90
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Alert manager configuration loaded');
    } catch (error) {
      logger.error('Error loading alert manager configuration:', error);
    }
  }

  /**
   * Load alerts
   */
  async loadAlerts() {
    try {
      const jsonStore = getService('jsonStore');
      const alerts = await jsonStore.read('alert_manager_alerts', {});
      
      for (const [alertId, alertData] of Object.entries(alerts)) {
        this.alerts.set(alertId, alertData);
      }
      
      logger.debug(`Loaded ${this.alerts.size} alerts`);
    } catch (error) {
      logger.error('Error loading alerts:', error);
    }
  }

  /**
   * Load rules
   */
  async loadRules() {
    try {
      const jsonStore = getService('jsonStore');
      const rules = await jsonStore.read('alert_rules', {});
      
      for (const [ruleId, ruleData] of Object.entries(rules)) {
        this.rules.set(ruleId, ruleData);
      }
      
      logger.debug(`Loaded ${this.rules.size} alert rules`);
    } catch (error) {
      logger.error('Error loading alert rules:', error);
    }
  }

  /**
   * Load escalations
   */
  async loadEscalations() {
    try {
      const jsonStore = getService('jsonStore');
      const escalations = await jsonStore.read('alert_escalations', {});
      
      for (const [escalationId, escalationData] of Object.entries(escalations)) {
        this.escalations.set(escalationId, escalationData);
      }
      
      logger.debug(`Loaded ${this.escalations.size} alert escalations`);
    } catch (error) {
      logger.error('Error loading alert escalations:', error);
    }
  }

  /**
   * Load notifications
   */
  async loadNotifications() {
    try {
      const jsonStore = getService('jsonStore');
      const notifications = await jsonStore.read('alert_notifications', {});
      
      for (const [notificationId, notificationData] of Object.entries(notifications)) {
        this.notifications.set(notificationId, notificationData);
      }
      
      logger.debug(`Loaded ${this.notifications.size} alert notifications`);
    } catch (error) {
      logger.error('Error loading alert notifications:', error);
    }
  }

  /**
   * Register default rules
   */
  registerDefaultRules() {
    // High error rate rule
    this.registerRule('high_error_rate', {
      name: 'High Error Rate',
      description: 'Alert when error rate exceeds threshold',
      condition: 'error_rate > threshold',
      threshold: this.config.thresholds.errorRate,
      severity: 'high',
      enabled: true,
      cooldown: 300000, // 5 minutes
      tags: ['error', 'rate', 'critical']
    });

    // Slow response time rule
    this.registerRule('slow_response_time', {
      name: 'Slow Response Time',
      description: 'Alert when response time exceeds threshold',
      condition: 'response_time > threshold',
      threshold: this.config.thresholds.responseTime,
      severity: 'medium',
      enabled: true,
      cooldown: 300000,
      tags: ['performance', 'response_time']
    });

    // High CPU usage rule
    this.registerRule('high_cpu_usage', {
      name: 'High CPU Usage',
      description: 'Alert when CPU usage exceeds threshold',
      condition: 'cpu_usage > threshold',
      threshold: this.config.thresholds.cpuUsage,
      severity: 'medium',
      enabled: true,
      cooldown: 300000,
      tags: ['system', 'cpu', 'performance']
    });

    // High memory usage rule
    this.registerRule('high_memory_usage', {
      name: 'High Memory Usage',
      description: 'Alert when memory usage exceeds threshold',
      condition: 'memory_usage > threshold',
      threshold: this.config.thresholds.memoryUsage,
      severity: 'high',
      enabled: true,
      cooldown: 300000,
      tags: ['system', 'memory', 'performance']
    });

    // High disk usage rule
    this.registerRule('high_disk_usage', {
      name: 'High Disk Usage',
      description: 'Alert when disk usage exceeds threshold',
      condition: 'disk_usage > threshold',
      threshold: this.config.thresholds.diskUsage,
      severity: 'critical',
      enabled: true,
      cooldown: 300000,
      tags: ['system', 'disk', 'storage']
    });

    logger.debug('Registered default alert rules');
  }

  /**
   * Register alert rule
   * @param {string} ruleId - Rule ID
   * @param {object} rule - Rule configuration
   */
  registerRule(ruleId, rule) {
    try {
      const ruleData = {
        id: ruleId,
        name: rule.name,
        description: rule.description,
        condition: rule.condition,
        threshold: rule.threshold,
        severity: rule.severity || this.config.defaultSeverity,
        enabled: rule.enabled !== false,
        cooldown: rule.cooldown || 300000,
        tags: rule.tags || [],
        created: Date.now(),
        lastTriggered: null
      };

      this.rules.set(ruleId, ruleData);
      logger.info(`Registered alert rule: ${ruleId}`);

    } catch (error) {
      logger.error('Error registering alert rule:', error);
    }
  }

  /**
   * Setup alert processing
   */
  setupAlertProcessing() {
    // This would setup alert event processing
    // In a real implementation, this would listen for monitoring events
  }

  /**
   * Start cleanup intervals
   */
  startCleanupIntervals() {
    // Clean up resolved alerts every hour
    setInterval(() => {
      this.cleanupResolvedAlerts();
    }, 60 * 60 * 1000);

    // Clean up old notifications every 6 hours
    setInterval(() => {
      this.cleanupOldNotifications();
    }, 6 * 60 * 60 * 1000);
  }

  /**
   * Create alert
   * @param {string} title - Alert title
   * @param {string} message - Alert message
   * @param {string} severity - Alert severity
   * @param {object} details - Alert details
   * @param {Array} tags - Alert tags
   * @returns {object} Alert creation result
   */
  async createAlert(title, message, severity = this.config.defaultSeverity, details = {}, tags = []) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Alert manager disabled' };
      }

      // Check for duplicate alerts
      const existingAlert = this.findDuplicateAlert(title, details);
      if (existingAlert) {
        return { success: false, error: 'Duplicate alert', existingAlertId: existingAlert.id };
      }

      // Create alert record
      const alertId = this.generateAlertId();
      const alert = {
        id: alertId,
        title,
        message,
        severity,
        details,
        tags,
        timestamp: Date.now(),
        status: 'active',
        acknowledged: false,
        acknowledgedBy: null,
        acknowledgedAt: null,
        resolved: false,
        resolvedBy: null,
        resolvedAt: null,
        escalated: false,
        notifications: [],
        ruleId: details.ruleId || null
      };

      this.alerts.set(alertId, alert);

      // Send initial notifications
      await this.sendAlertNotifications(alert);

      // Check for escalation
      if (this.config.escalationEnabled) {
        await this.checkEscalation(alert);
      }

      logger.warn(`Alert created: ${title} (${alertId})`);
      return { success: true, alertId };

    } catch (error) {
      logger.error('Error creating alert:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Acknowledge alert
   * @param {string} alertId - Alert ID
   * @param {string} acknowledgedBy - User who acknowledged
   * @param {string} comment - Acknowledgment comment
   * @returns {object} Acknowledgment result
   */
  async acknowledgeAlert(alertId, acknowledgedBy, comment = '') {
    try {
      const alert = this.alerts.get(alertId);
      
      if (!alert) {
        return { success: false, error: 'Alert not found' };
      }

      if (alert.acknowledged) {
        return { success: false, error: 'Alert already acknowledged' };
      }

      // Update alert
      alert.acknowledged = true;
      alert.acknowledgedBy = acknowledgedBy;
      alert.acknowledgedAt = Date.now();
      alert.acknowledgmentComment = comment;

      // Send acknowledgment notification
      await this.sendAcknowledgmentNotification(alert);

      logger.info(`Alert acknowledged: ${alert.title} by ${acknowledgedBy}`);
      return { success: true };

    } catch (error) {
      logger.error('Error acknowledging alert:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Resolve alert
   * @param {string} alertId - Alert ID
   * @param {string} resolvedBy - User who resolved
   * @param {string} resolution - Resolution description
   * @returns {object} Resolution result
   */
  async resolveAlert(alertId, resolvedBy, resolution = '') {
    try {
      const alert = this.alerts.get(alertId);
      
      if (!alert) {
        return { success: false, error: 'Alert not found' };
      }

      if (alert.resolved) {
        return { success: false, error: 'Alert already resolved' };
      }

      // Update alert
      alert.resolved = true;
      alert.resolvedBy = resolvedBy;
      alert.resolvedAt = Date.now();
      alert.resolution = resolution;
      alert.status = 'resolved';

      // Send resolution notification
      await this.sendResolutionNotification(alert);

      logger.info(`Alert resolved: ${alert.title} by ${resolvedBy}`);
      return { success: true };

    } catch (error) {
      logger.error('Error resolving alert:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Escalate alert
   * @param {string} alertId - Alert ID
   * @param {string} escalationId - Escalation policy ID
   * @returns {object} Escalation result
   */
  async escalateAlert(alertId, escalationId) {
    try {
      const alert = this.alerts.get(alertId);
      
      if (!alert) {
        return { success: false, error: 'Alert not found' };
      }

      if (alert.escalated) {
        return { success: false, error: 'Alert already escalated' };
      }

      const escalation = this.escalations.get(escalationId);
      
      if (!escalation) {
        return { success: false, error: 'Escalation policy not found' };
      }

      // Update alert
      alert.escalated = true;
      alert.escalatedAt = Date.now();
      alert.escalationId = escalationId;

      // Send escalation notifications
      await this.sendEscalationNotifications(alert, escalation);

      logger.warn(`Alert escalated: ${alert.title} (${alertId})`);
      return { success: true };

    } catch (error) {
      logger.error('Error escalating alert:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Find duplicate alert
   * @param {string} title - Alert title
   * @param {object} details - Alert details
   * @returns {object|null} Existing alert
   */
  findDuplicateAlert(title, details) {
    try {
      const now = Date.now();
      
      for (const [alertId, alert] of this.alerts.entries()) {
        if (alert.title === title && 
            alert.status === 'active' && 
            !alert.acknowledged &&
            now - alert.timestamp < 300000) { // Within last 5 minutes
          
          // Check if details match
          if (this.detailsMatch(alert.details, details)) {
            return alert;
          }
        }
      }

      return null;

    } catch (error) {
      logger.error('Error finding duplicate alert:', error);
      return null;
    }
  }

  /**
   * Check if alert details match
   * @param {object} details1 - First details object
   * @param {object} details2 - Second details object
   * @returns {boolean} True if details match
   */
  detailsMatch(details1, details2) {
    try {
      // Simple matching logic - in production, this would be more sophisticated
      const keys = ['monitorId', 'component', 'check'];
      
      for (const key of keys) {
        if (details1[key] !== details2[key]) {
          return false;
        }
      }

      return true;

    } catch (error) {
      logger.error('Error matching alert details:', error);
      return false;
    }
  }

  /**
   * Send alert notifications
   * @param {object} alert - Alert data
   */
  async sendAlertNotifications(alert) {
    try {
      if (!this.config.notifications) {
        return;
      }

      const notificationChannels = this.config.notificationChannels;
      const results = [];

      for (const channel of notificationChannels) {
        const result = await this.sendNotification(alert, channel, 'created');
        results.push({ channel, result });
        
        if (result.success) {
          alert.notifications.push({
            channel,
            type: 'created',
            timestamp: Date.now(),
            success: true
          });
        }
      }

      logger.info(`Alert notifications sent for ${alert.title}: ${results.length} channels`);

    } catch (error) {
      logger.error('Error sending alert notifications:', error);
    }
  }

  /**
   * Send acknowledgment notification
   * @param {object} alert - Alert data
   */
  async sendAcknowledgmentNotification(alert) {
    try {
      if (!this.config.notifications) {
        return;
      }

      const notificationChannels = this.config.notificationChannels;

      for (const channel of notificationChannels) {
        const result = await this.sendNotification(alert, channel, 'acknowledged');
        
        if (result.success) {
          alert.notifications.push({
            channel,
            type: 'acknowledged',
            timestamp: Date.now(),
            success: true
          });
        }
      }

      logger.info(`Acknowledgment notification sent for ${alert.title}`);

    } catch (error) {
      logger.error('Error sending acknowledgment notification:', error);
    }
  }

  /**
   * Send resolution notification
   * @param {object} alert - Alert data
   */
  async sendResolutionNotification(alert) {
    try {
      if (!this.config.notifications) {
        return;
      }

      const notificationChannels = this.config.notificationChannels;

      for (const channel of notificationChannels) {
        const result = await this.sendNotification(alert, channel, 'resolved');
        
        if (result.success) {
          alert.notifications.push({
            channel,
            type: 'resolved',
            timestamp: Date.now(),
            success: true
          });
        }
      }

      logger.info(`Resolution notification sent for ${alert.title}`);

    } catch (error) {
      logger.error('Error sending resolution notification:', error);
    }
  }

  /**
   * Send escalation notifications
   * @param {object} alert - Alert data
   * @param {object} escalation - Escalation policy
   */
  async sendEscalationNotifications(alert, escalation) {
    try {
      if (!this.config.notifications) {
        return;
      }

      // Send to escalation channels
      for (const channel of escalation.channels || []) {
        const result = await this.sendNotification(alert, channel, 'escalated');
        
        if (result.success) {
          alert.notifications.push({
            channel,
            type: 'escalated',
            timestamp: Date.now(),
            success: true
          });
        }
      }

      logger.warn(`Escalation notifications sent for ${alert.title}`);

    } catch (error) {
      logger.error('Error sending escalation notifications:', error);
    }
  }

  /**
   * Send notification
   * @param {object} alert - Alert data
   * @param {string} channel - Notification channel
   * @param {string} type - Notification type
   * @returns {object} Send result
   */
  async sendNotification(alert, channel, type) {
    try {
      const notificationId = this.generateNotificationId();
      
      const notification = {
        id: notificationId,
        alertId: alert.id,
        channel,
        type,
        title: alert.title,
        message: this.formatNotificationMessage(alert, type),
        severity: alert.severity,
        timestamp: Date.now(),
        status: 'pending'
      };

      this.notifications.set(notificationId, notification);

      // This would send the actual notification
      // In a real implementation, this would use email, Slack, webhook, etc.
      
      // Simulate notification sending
      await new Promise(resolve => setTimeout(resolve, 100));

      notification.status = 'sent';
      notification.sentAt = Date.now();

      logger.debug(`Notification sent via ${channel}: ${alert.title}`);
      return { success: true, notificationId };

    } catch (error) {
      logger.error('Error sending notification:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Format notification message
   * @param {object} alert - Alert data
   * @param {string} type - Notification type
   * @returns {string} Formatted message
   */
  formatNotificationMessage(alert, type) {
    const typePrefixes = {
      created: '🚨 ALERT',
      acknowledged: '✅ ACKNOWLEDGED',
      resolved: '✨ RESOLVED',
      escalated: '⬆️ ESCALATED'
    };

    const prefix = typePrefixes[type] || '📢 NOTIFICATION';
    
    let message = `${prefix}: ${alert.title}\n\n`;
    message += `Severity: ${alert.severity.toUpperCase()}\n`;
    message += `Message: ${alert.message}\n`;
    message += `Time: ${new Date(alert.timestamp).toISOString()}\n`;

    if (alert.acknowledgedBy) {
      message += `Acknowledged by: ${alert.acknowledgedBy}\n`;
    }

    if (alert.resolvedBy) {
      message += `Resolved by: ${alert.resolvedBy}\n`;
      if (alert.resolution) {
        message += `Resolution: ${alert.resolution}\n`;
      }
    }

    if (alert.tags && alert.tags.length > 0) {
      message += `Tags: ${alert.tags.join(', ')}\n`;
    }

    return message;
  }

  /**
   * Check escalation
   * @param {object} alert - Alert data
   */
  async checkEscalation(alert) {
    try {
      if (alert.escalated || alert.acknowledged || alert.resolved) {
        return;
      }

      // Find applicable escalation policies
      const applicableEscalations = Array.from(this.escalations.values())
        .filter(escalation => 
          escalation.enabled && 
          escalation.severity === alert.severity &&
          this.escalationConditionsMet(escalation, alert)
        );

      if (applicableEscalations.length > 0) {
        // Use the first applicable escalation
        const escalation = applicableEscalations[0];
        await this.escalateAlert(alert.id, escalation.id);
      }

    } catch (error) {
      logger.error('Error checking escalation:', error);
    }
  }

  /**
   * Check if escalation conditions are met
   * @param {object} escalation - Escalation policy
   * @param {object} alert - Alert data
   * @returns {boolean} True if conditions are met
   */
  escalationConditionsMet(escalation, alert) {
    try {
      // Check time condition
      if (escalation.conditions?.time) {
        const timeSinceCreation = Date.now() - alert.timestamp;
        if (timeSinceCreation < escalation.conditions.time) {
          return false;
        }
      }

      // Check unacknowledged condition
      if (escalation.conditions?.unacknowledged && alert.acknowledged) {
        return false;
      }

      // Check unresolved condition
      if (escalation.conditions?.unresolved && alert.resolved) {
        return false;
      }

      return true;

    } catch (error) {
      logger.error('Error checking escalation conditions:', error);
      return false;
    }
  }

  /**
   * Auto-resolve alerts
   */
  autoResolveAlerts() {
    try {
      if (!this.config.autoResolve) {
        return;
      }

      const now = Date.now();
      const alertsToResolve = [];

      for (const [alertId, alert] of this.alerts.entries()) {
        if (alert.status === 'active' && 
            !alert.acknowledged &&
            now - alert.timestamp > this.config.resolveTimeout) {
          alertsToResolve.push(alertId);
        }
      }

      for (const alertId of alertsToResolve) {
        this.resolveAlert(alertId, 'system', 'Auto-resolved after timeout');
      }

      if (alertsToResolve.length > 0) {
        logger.info(`Auto-resolved ${alertsToResolve.length} alerts`);
      }

    } catch (error) {
      logger.error('Error auto-resolving alerts:', error);
    }
  }

  /**
   * Cleanup resolved alerts
   */
  cleanupResolvedAlerts() {
    try {
      const cutoffTime = Date.now() - (24 * 60 * 60 * 1000); // 24 hours ago
      const resolvedAlerts = Array.from(this.alerts.entries())
        .filter(([id, alert]) => alert.resolved && alert.resolvedAt < cutoffTime);

      for (const [alertId] of resolvedAlerts) {
        this.alerts.delete(alertId);
      }

      if (resolvedAlerts.length > 0) {
        logger.debug(`Cleaned up ${resolvedAlerts.length} resolved alerts`);
      }

    } catch (error) {
      logger.error('Error cleaning up resolved alerts:', error);
    }
  }

  /**
   * Cleanup old notifications
   */
  cleanupOldNotifications() {
    try {
      const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days ago
      const oldNotifications = Array.from(this.notifications.entries())
        .filter(([id, notification]) => notification.timestamp < cutoffTime);

      for (const [notificationId] of oldNotifications) {
        this.notifications.delete(notificationId);
      }

      if (oldNotifications.length > 0) {
        logger.debug(`Cleaned up ${oldNotifications.length} old notifications`);
      }

    } catch (error) {
      logger.error('Error cleaning up old notifications:', error);
    }
  }

  /**
   * Generate alert ID
   * @returns {string} Alert ID
   */
  generateAlertId() {
    return `alert_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate notification ID
   * @returns {string} Notification ID
   */
  generateNotificationId() {
    return `notif_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Get alert
   * @param {string} alertId - Alert ID
   * @returns {object|null} Alert data
   */
  getAlert(alertId) {
    return this.alerts.get(alertId) || null;
  }

  /**
   * Get all alerts
   * @param {object} filters - Alert filters
   * @returns {Array} Array of alerts
   */
  getAllAlerts(filters = {}) {
    let alerts = Array.from(this.alerts.values());

    // Apply filters
    if (filters.status) {
      alerts = alerts.filter(a => a.status === filters.status);
    }

    if (filters.severity) {
      alerts = alerts.filter(a => a.severity === filters.severity);
    }

    if (filters.acknowledged !== undefined) {
      alerts = alerts.filter(a => a.acknowledged === filters.acknowledged);
    }

    if (filters.resolved !== undefined) {
      alerts = alerts.filter(a => a.resolved === filters.resolved);
    }

    return alerts;
  }

  /**
   * Get alert rule
   * @param {string} ruleId - Rule ID
   * @returns {object|null} Rule configuration
   */
  getRule(ruleId) {
    return this.rules.get(ruleId) || null;
  }

  /**
   * Get all rules
   * @param {object} filters - Rule filters
   * @returns {Array} Array of rules
   */
  getAllRules(filters = {}) {
    let rules = Array.from(this.rules.values());

    // Apply filters
    if (filters.enabled !== undefined) {
      rules = rules.filter(r => r.enabled === filters.enabled);
    }

    if (filters.severity) {
      rules = rules.filter(r => r.severity === filters.severity);
    }

    return rules;
  }

  /**
   * Get alert manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalAlerts: this.alerts.size,
      activeAlerts: Array.from(this.alerts.values()).filter(a => a.status === 'active').length,
      acknowledgedAlerts: Array.from(this.alerts.values()).filter(a => a.acknowledged).length,
      resolvedAlerts: Array.from(this.alerts.values()).filter(a => a.resolved).length,
      escalatedAlerts: Array.from(this.alerts.values()).filter(a => a.escalated).length,
      totalRules: this.rules.size,
      enabledRules: Array.from(this.rules.values()).filter(r => r.enabled).length,
      totalNotifications: this.notifications.size,
      config: this.config
    };
  }
}

module.exports = { AlertManager };
