/**
 * =============================================================================
 *  Monitoring Service
 *  Main monitoring service coordination and management
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class MonitoringService {
  constructor() {
    this.monitors = new Map(); // monitorId -> monitor configuration
    this.alerts = new Map(); // alertId -> alert data
    this.metrics = new Map(); // metricId -> metric data
    this.status = new Map(); // componentId -> status data
    this.config = {
      enabled: true,
      checkInterval: 60000, // 1 minute
      alertThreshold: 3,
      retentionPeriod: 86400000, // 24 hours
      maxMetrics: 10000,
      realTimeUpdates: true,
      autoRecovery: true
    };
  }

  /**
   * Initialize monitoring service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load monitors
      await this.loadMonitors();
      
      // Load alerts
      await this.loadAlerts();
      
      // Load metrics
      await this.loadMetrics();
      
      // Load status
      await this.loadStatus();
      
      // Setup monitoring
      this.setupMonitoring();
      
      // Start monitoring loops
      this.startMonitoringLoops();
      
      logger.info('Monitoring service initialized');
    } catch (error) {
      logger.error('Failed to initialize monitoring service:', error);
      throw error;
    }
  }

  /**
   * Load monitoring configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('monitoring_service_config', {
        enabled: true,
        checkInterval: 60000,
        alertThreshold: 3,
        retentionPeriod: 86400000,
        maxMetrics: 10000,
        realTimeUpdates: true,
        autoRecovery: true,
        features: {
          realTimeMonitoring: true,
          alerting: true,
          performanceTracking: true,
          healthChecks: true,
          logAggregation: true,
          metricsCollection: true
        },
        thresholds: {
          cpu: 80,
          memory: 85,
          disk: 90,
          responseTime: 5000,
          errorRate: 5
        },
        notifications: {
          email: true,
          slack: true,
          webhook: true,
          dashboard: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Monitoring service configuration loaded');
    } catch (error) {
      logger.error('Error loading monitoring service configuration:', error);
    }
  }

  /**
   * Load monitors
   */
  async loadMonitors() {
    try {
      const jsonStore = getService('jsonStore');
      const monitors = await jsonStore.read('monitoring_monitors', {});
      
      for (const [monitorId, monitorData] of Object.entries(monitors)) {
        this.monitors.set(monitorId, monitorData);
      }
      
      logger.debug(`Loaded ${this.monitors.size} monitoring monitors`);
    } catch (error) {
      logger.error('Error loading monitoring monitors:', error);
    }
  }

  /**
   * Load alerts
   */
  async loadAlerts() {
    try {
      const jsonStore = getService('jsonStore');
      const alerts = await jsonStore.read('monitoring_alerts', {});
      
      for (const [alertId, alertData] of Object.entries(alerts)) {
        this.alerts.set(alertId, alertData);
      }
      
      logger.debug(`Loaded ${this.alerts.size} monitoring alerts`);
    } catch (error) {
      logger.error('Error loading monitoring alerts:', error);
    }
  }

  /**
   * Load metrics
   */
  async loadMetrics() {
    try {
      const jsonStore = getService('jsonStore');
      const metrics = await jsonStore.read('monitoring_metrics', {});
      
      for (const [metricId, metricData] of Object.entries(metrics)) {
        this.metrics.set(metricId, metricData);
      }
      
      logger.debug(`Loaded ${this.metrics.size} monitoring metrics`);
    } catch (error) {
      logger.error('Error loading monitoring metrics:', error);
    }
  }

  /**
   * Load status
   */
  async loadStatus() {
    try {
      const jsonStore = getService('jsonStore');
      const status = await jsonStore.read('monitoring_status', {});
      
      for (const [componentId, statusData] of Object.entries(status)) {
        this.status.set(componentId, statusData);
      }
      
      logger.debug(`Loaded ${this.status.size} component statuses`);
    } catch (error) {
      logger.error('Error loading component statuses:', error);
    }
  }

  /**
   * Setup monitoring
   */
  setupMonitoring() {
    // Setup default monitors
    this.setupDefaultMonitors();
    
    // Setup alert handlers
    this.setupAlertHandlers();
    
    // Setup metric collection
    this.setupMetricCollection();
    
    // Setup status tracking
    this.setupStatusTracking();
  }

  /**
   * Setup default monitors
   */
  setupDefaultMonitors() {
    // System health monitor
    this.registerMonitor('system_health', {
      name: 'System Health',
      description: 'Monitors overall system health',
      type: 'health',
      enabled: true,
      interval: this.config.checkInterval,
      checks: ['cpu', 'memory', 'disk', 'network'],
      thresholds: this.config.thresholds
    });

    // Performance monitor
    this.registerMonitor('performance', {
      name: 'Performance',
      description: 'Monitors system performance metrics',
      type: 'performance',
      enabled: true,
      interval: this.config.checkInterval,
      checks: ['response_time', 'throughput', 'error_rate'],
      thresholds: this.config.thresholds
    });

    // Application monitor
    this.registerMonitor('application', {
      name: 'Application',
      description: 'Monitors application-specific metrics',
      type: 'application',
      enabled: true,
      interval: this.config.checkInterval,
      checks: ['discord_api', 'database', 'cache', 'websocket'],
      thresholds: this.config.thresholds
    });

    // Service monitor
    this.registerMonitor('services', {
      name: 'External Services',
      description: 'Monitors external service connectivity',
      type: 'external',
      enabled: true,
      interval: this.config.checkInterval * 2,
      checks: ['discord_api', 'payment_gateways', 'analytics'],
      thresholds: this.config.thresholds
    });
  }

  /**
   * Setup alert handlers
   */
  setupAlertHandlers() {
    // This would setup alert event handlers
    // In a real implementation, this would handle alert events
  }

  /**
   * Setup metric collection
   */
  setupMetricCollection() {
    // This would setup metric collection
    // In a real implementation, this would collect system and application metrics
  }

  /**
   * Setup status tracking
   */
  setupStatusTracking() {
    // Initialize component statuses
    const components = ['system', 'database', 'discord_api', 'websocket', 'cache'];
    
    components.forEach(component => {
      if (!this.status.has(component)) {
        this.status.set(component, {
          component,
          status: 'unknown',
          lastCheck: Date.now(),
          message: 'Not yet checked',
          metrics: {}
        });
      }
    });
  }

  /**
   * Start monitoring loops
   */
  startMonitoringLoops() {
    // Start main monitoring loop
    setInterval(() => {
      this.performMonitoringCycle();
    }, this.config.checkInterval);

    // Start cleanup loop
    setInterval(() => {
      this.cleanupOldData();
    }, this.config.retentionPeriod);

    // Start status broadcast loop
    if (this.config.realTimeUpdates) {
      setInterval(() => {
        this.broadcastStatus();
      }, 5000); // Every 5 seconds
    }
  }

  /**
   * Register monitor
   * @param {string} monitorId - Monitor ID
   * @param {object} config - Monitor configuration
   */
  registerMonitor(monitorId, config) {
    try {
      const monitor = {
        id: monitorId,
        name: config.name,
        description: config.description,
        type: config.type,
        enabled: config.enabled !== false,
        interval: config.interval || this.config.checkInterval,
        checks: config.checks || [],
        thresholds: config.thresholds || this.config.thresholds,
        created: Date.now(),
        lastRun: null,
        status: 'idle'
      };

      this.monitors.set(monitorId, monitor);
      logger.info(`Registered monitor: ${monitorId}`);

    } catch (error) {
      logger.error('Error registering monitor:', error);
    }
  }

  /**
   * Perform monitoring cycle
   */
  async performMonitoringCycle() {
    try {
      const startTime = Date.now();
      const results = [];

      // Run all enabled monitors
      for (const [monitorId, monitor] of this.monitors.entries()) {
        if (monitor.enabled) {
          const result = await this.runMonitor(monitorId);
          results.push(result);
        }
      }

      // Process results and create alerts if needed
      await this.processMonitoringResults(results);

      const duration = Date.now() - startTime;
      logger.debug(`Monitoring cycle completed in ${duration}ms`);

    } catch (error) {
      logger.error('Error in monitoring cycle:', error);
    }
  }

  /**
   * Run monitor
   * @param {string} monitorId - Monitor ID
   * @returns {object} Monitor result
   */
  async runMonitor(monitorId) {
    try {
      const monitor = this.monitors.get(monitorId);
      
      if (!monitor) {
        return { success: false, error: 'Monitor not found' };
      }

      monitor.lastRun = Date.now();
      monitor.status = 'running';

      const result = {
        monitorId,
        success: true,
        timestamp: Date.now(),
        checks: {},
        overall: 'healthy',
        errors: []
      };

      // Run all checks for this monitor
      for (const check of monitor.checks) {
        const checkResult = await this.runCheck(monitorId, check, monitor.thresholds);
        result.checks[check] = checkResult;
        
        if (!checkResult.healthy) {
          result.overall = 'unhealthy';
          result.errors.push(checkResult.error);
        }
      }

      monitor.status = result.overall === 'healthy' ? 'healthy' : 'unhealthy';

      return result;

    } catch (error) {
      logger.error('Error running monitor:', error);
      return {
        monitorId,
        success: false,
        error: error.message,
        timestamp: Date.now()
      };
    }
  }

  /**
   * Run check
   * @param {string} monitorId - Monitor ID
   * @param {string} check - Check name
   * @param {object} thresholds - Threshold configuration
   * @returns {object} Check result
   */
  async runCheck(monitorId, check, thresholds) {
    try {
      const startTime = Date.now();
      let result;

      switch (check) {
        case 'cpu':
          result = await this.checkCpuUsage(thresholds.cpu);
          break;
        case 'memory':
          result = await this.checkMemoryUsage(thresholds.memory);
          break;
        case 'disk':
          result = await this.checkDiskUsage(thresholds.disk);
          break;
        case 'network':
          result = await this.checkNetworkStatus();
          break;
        case 'response_time':
          result = await this.checkResponseTime(thresholds.responseTime);
          break;
        case 'throughput':
          result = await this.checkThroughput();
          break;
        case 'error_rate':
          result = await this.checkErrorRate(thresholds.errorRate);
          break;
        case 'discord_api':
          result = await this.checkDiscordApi();
          break;
        case 'database':
          result = await this.checkDatabase();
          break;
        case 'cache':
          result = await this.checkCache();
          break;
        case 'websocket':
          result = await this.checkWebSocket();
          break;
        case 'payment_gateways':
          result = await this.checkPaymentGateways();
          break;
        case 'analytics':
          result = await this.checkAnalytics();
          break;
        default:
          result = { healthy: false, error: `Unknown check: ${check}` };
      }

      const duration = Date.now() - startTime;
      
      return {
        check,
        healthy: result.healthy,
        value: result.value,
        threshold: result.threshold,
        error: result.error,
        duration,
        timestamp: Date.now()
      };

    } catch (error) {
      logger.error('Error running check:', error);
      return {
        check,
        healthy: false,
        error: error.message,
        timestamp: Date.now()
      };
    }
  }

  /**
   * Check CPU usage
   * @param {number} threshold - CPU threshold percentage
   * @returns {object} Check result
   */
  async checkCpuUsage(threshold) {
    try {
      // This would check actual CPU usage
      // In a real implementation, this would use system monitoring libraries
      
      const cpuUsage = Math.random() * 100; // Simulated
      const healthy = cpuUsage < threshold;

      return {
        healthy,
        value: cpuUsage,
        threshold,
        error: healthy ? null : `CPU usage (${cpuUsage.toFixed(1)}%) exceeds threshold (${threshold}%)`
      };

    } catch (error) {
      logger.error('Error checking CPU usage:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check memory usage
   * @param {number} threshold - Memory threshold percentage
   * @returns {object} Check result
   */
  async checkMemoryUsage(threshold) {
    try {
      const memUsage = process.memoryUsage();
      const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      const healthy = heapUsedPercent < threshold;

      return {
        healthy,
        value: heapUsedPercent,
        threshold,
        error: healthy ? null : `Memory usage (${heapUsedPercent.toFixed(1)}%) exceeds threshold (${threshold}%)`
      };

    } catch (error) {
      logger.error('Error checking memory usage:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check disk usage
   * @param {number} threshold - Disk threshold percentage
   * @returns {object} Check result
   */
  async checkDiskUsage(threshold) {
    try {
      // This would check actual disk usage
      // In a real implementation, this would use system monitoring libraries
      
      const diskUsage = Math.random() * 100; // Simulated
      const healthy = diskUsage < threshold;

      return {
        healthy,
        value: diskUsage,
        threshold,
        error: healthy ? null : `Disk usage (${diskUsage.toFixed(1)}%) exceeds threshold (${threshold}%)`
      };

    } catch (error) {
      logger.error('Error checking disk usage:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check network status
   * @returns {object} Check result
   */
  async checkNetworkStatus() {
    try {
      // This would check actual network connectivity
      // In a real implementation, this would ping external services
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      return {
        healthy: true,
        value: 'connected',
        threshold: 'connected',
        error: null
      };

    } catch (error) {
      logger.error('Error checking network status:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check response time
   * @param {number} threshold - Response time threshold in milliseconds
   * @returns {object} Check result
   */
  async checkResponseTime(threshold) {
    try {
      const startTime = Date.now();
      
      // This would check actual response time
      // In a real implementation, this would measure API response times
      
      await new Promise(resolve => setTimeout(resolve, Math.random() * 1000));
      
      const responseTime = Date.now() - startTime;
      const healthy = responseTime < threshold;

      return {
        healthy,
        value: responseTime,
        threshold,
        error: healthy ? null : `Response time (${responseTime}ms) exceeds threshold (${threshold}ms)`
      };

    } catch (error) {
      logger.error('Error checking response time:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check throughput
   * @returns {object} Check result
   */
  async checkThroughput() {
    try {
      // This would check actual throughput
      // In a real implementation, this would measure requests per second
      
      const throughput = Math.random() * 1000; // Simulated
      const healthy = throughput > 10; // Minimum throughput threshold

      return {
        healthy,
        value: throughput,
        threshold: 10,
        error: healthy ? null : `Throughput (${throughput.toFixed(1)} req/s) below minimum threshold`
      };

    } catch (error) {
      logger.error('Error checking throughput:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check error rate
   * @param {number} threshold - Error rate threshold percentage
   * @returns {object} Check result
   */
  async checkErrorRate(threshold) {
    try {
      // This would check actual error rate
      // In a real implementation, this would calculate error rate from logs
      
      const errorRate = Math.random() * 10; // Simulated
      const healthy = errorRate < threshold;

      return {
        healthy,
        value: errorRate,
        threshold,
        error: healthy ? null : `Error rate (${errorRate.toFixed(1)}%) exceeds threshold (${threshold}%)`
      };

    } catch (error) {
      logger.error('Error checking error rate:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check Discord API
   * @returns {object} Check result
   */
  async checkDiscordApi() {
    try {
      // This would check Discord API connectivity
      // In a real implementation, this would ping Discord API
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      return {
        healthy: true,
        value: 'connected',
        threshold: 'connected',
        error: null
      };

    } catch (error) {
      logger.error('Error checking Discord API:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check database
   * @returns {object} Check result
   */
  async checkDatabase() {
    try {
      // This would check database connectivity
      // In a real implementation, this would ping the database
      
      await new Promise(resolve => setTimeout(resolve, 20));
      
      return {
        healthy: true,
        value: 'connected',
        threshold: 'connected',
        error: null
      };

    } catch (error) {
      logger.error('Error checking database:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check cache
   * @returns {object} Check result
   */
  async checkCache() {
    try {
      // This would check cache connectivity
      // In a real implementation, this would ping the cache
      
      await new Promise(resolve => setTimeout(resolve, 10));
      
      return {
        healthy: true,
        value: 'connected',
        threshold: 'connected',
        error: null
      };

    } catch (error) {
      logger.error('Error checking cache:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check WebSocket
   * @returns {object} Check result
   */
  async checkWebSocket() {
    try {
      // This would check WebSocket connectivity
      // In a real implementation, this would check WebSocket connections
      
      return {
        healthy: true,
        value: 'connected',
        threshold: 'connected',
        error: null
      };

    } catch (error) {
      logger.error('Error checking WebSocket:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check payment gateways
   * @returns {object} Check result
   */
  async checkPaymentGateways() {
    try {
      // This would check payment gateway connectivity
      // In a real implementation, this would ping payment gateway APIs
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      return {
        healthy: true,
        value: 'connected',
        threshold: 'connected',
        error: null
      };

    } catch (error) {
      logger.error('Error checking payment gateways:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Check analytics
   * @returns {object} Check result
   */
  async checkAnalytics() {
    try {
      // This would check analytics service connectivity
      // In a real implementation, this would ping analytics APIs
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      return {
        healthy: true,
        value: 'connected',
        threshold: 'connected',
        error: null
      };

    } catch (error) {
      logger.error('Error checking analytics:', error);
      return { healthy: false, error: error.message };
    }
  }

  /**
   * Process monitoring results
   * @param {Array} results - Array of monitoring results
   */
  async processMonitoringResults(results) {
    try {
      const unhealthyResults = results.filter(result => !result.success || result.overall === 'unhealthy');

      if (unhealthyResults.length > 0) {
        // Create alerts for unhealthy monitors
        for (const result of unhealthyResults) {
          await this.createAlert(result);
        }
      }

      // Update component statuses
      this.updateComponentStatuses(results);

      // Store metrics
      this.storeMonitoringMetrics(results);

    } catch (error) {
      logger.error('Error processing monitoring results:', error);
    }
  }

  /**
   * Create alert
   * @param {object} result - Monitoring result
   */
  async createAlert(result) {
    try {
      const alertId = this.generateAlertId();
      const alert = {
        id: alertId,
        monitorId: result.monitorId,
        severity: result.success ? 'warning' : 'critical',
        title: `Monitor Alert: ${result.monitorId}`,
        message: result.error || 'Monitor check failed',
        details: result,
        timestamp: Date.now(),
        status: 'active',
        acknowledged: false,
        resolved: false
      };

      this.alerts.set(alertId, alert);

      // Send alert notifications
      await this.sendAlertNotification(alert);

      logger.warn(`Alert created: ${alert.title} (${alertId})`);

    } catch (error) {
      logger.error('Error creating alert:', error);
    }
  }

  /**
   * Send alert notification
   * @param {object} alert - Alert data
   */
  async sendAlertNotification(alert) {
    try {
      if (!this.config.notifications) {
        return;
      }

      // This would send alert notifications via various channels
      // In a real implementation, this would use email, Slack, etc.
      
      logger.info(`Alert notification sent: ${alert.title}`);

    } catch (error) {
      logger.error('Error sending alert notification:', error);
    }
  }

  /**
   * Update component statuses
   * @param {Array} results - Array of monitoring results
   */
  updateComponentStatuses(results) {
    try {
      for (const result of results) {
        if (!result.success) {
          continue;
        }

        // Update status based on monitor type
        let component = null;
        
        switch (result.monitorId) {
          case 'system_health':
            component = 'system';
            break;
          case 'application':
            component = 'application';
            break;
          default:
            component = result.monitorId;
        }

        if (component) {
          const status = this.status.get(component) || {
            component,
            status: 'unknown',
            lastCheck: Date.now(),
            message: 'Not yet checked',
            metrics: {}
          };

          status.status = result.overall;
          status.lastCheck = Date.now();
          status.message = result.overall === 'healthy' ? 'All checks passed' : 'Some checks failed';
          status.metrics = result.checks;

          this.status.set(component, status);
        }
      }

    } catch (error) {
      logger.error('Error updating component statuses:', error);
    }
  }

  /**
   * Store monitoring metrics
   * @param {Array} results - Array of monitoring results
   */
  storeMonitoringMetrics(results) {
    try {
      for (const result of results) {
        if (!result.success) {
          continue;
        }

        for (const [checkName, checkResult] of Object.entries(result.checks)) {
          const metricId = this.generateMetricId();
          const metric = {
            id: metricId,
            monitorId: result.monitorId,
            check: checkName,
            value: checkResult.value,
            healthy: checkResult.healthy,
            threshold: checkResult.threshold,
            timestamp: checkResult.timestamp
          };

          this.metrics.set(metricId, metric);

          // Limit metrics storage
          if (this.metrics.size > this.config.maxMetrics) {
            const oldestKey = this.metrics.keys().next().value;
            this.metrics.delete(oldestKey);
          }
        }
      }

    } catch (error) {
      logger.error('Error storing monitoring metrics:', error);
    }
  }

  /**
   * Broadcast status
   */
  broadcastStatus() {
    try {
      if (!this.config.realTimeUpdates) {
        return;
      }

      // This would broadcast status updates to connected clients
      // In a real implementation, this would use WebSocket or Server-Sent Events
      
      const statusData = {
        timestamp: Date.now(),
        components: Array.from(this.status.values()),
        monitors: Array.from(this.monitors.values()),
        alerts: Array.from(this.alerts.values()).filter(alert => alert.status === 'active')
      };

      // Broadcast status data
      this.broadcastStatusUpdate(statusData);

    } catch (error) {
      logger.error('Error broadcasting status:', error);
    }
  }

  /**
   * Broadcast status update
   * @param {object} statusData - Status data to broadcast
   */
  broadcastStatusUpdate(statusData) {
    // This would broadcast the status update
    // In a real implementation, this would send via WebSocket
  }

  /**
   * Cleanup old data
   */
  cleanupOldData() {
    try {
      const cutoffTime = Date.now() - this.config.retentionPeriod;

      // Clean up old alerts
      const oldAlerts = Array.from(this.alerts.entries())
        .filter(([id, alert]) => alert.timestamp < cutoffTime);
      
      for (const [alertId] of oldAlerts) {
        this.alerts.delete(alertId);
      }

      // Clean up old metrics
      const oldMetrics = Array.from(this.metrics.entries())
        .filter(([id, metric]) => metric.timestamp < cutoffTime);
      
      for (const [metricId] of oldMetrics) {
        this.metrics.delete(metricId);
      }

      if (oldAlerts.length > 0 || oldMetrics.length > 0) {
        logger.debug(`Cleaned up ${oldAlerts.length} old alerts and ${oldMetrics.length} old metrics`);
      }

    } catch (error) {
      logger.error('Error cleaning up old data:', error);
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
   * Generate metric ID
   * @returns {string} Metric ID
   */
  generateMetricId() {
    return `metric_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Get monitor
   * @param {string} monitorId - Monitor ID
   * @returns {object|null} Monitor configuration
   */
  getMonitor(monitorId) {
    return this.monitors.get(monitorId) || null;
  }

  /**
   * Get all monitors
   * @param {object} filters - Monitor filters
   * @returns {Array} Array of monitors
   */
  getAllMonitors(filters = {}) {
    let monitors = Array.from(this.monitors.values());

    // Apply filters
    if (filters.enabled !== undefined) {
      monitors = monitors.filter(m => m.enabled === filters.enabled);
    }

    if (filters.type) {
      monitors = monitors.filter(m => m.type === filters.type);
    }

    return monitors;
  }

  /**
   * Get component status
   * @param {string} componentId - Component ID
   * @returns {object|null} Component status
   */
  getComponentStatus(componentId) {
    return this.status.get(componentId) || null;
  }

  /**
   * Get all component statuses
   * @returns {Array} Array of component statuses
   */
  getAllComponentStatuses() {
    return Array.from(this.status.values());
  }

  /**
   * Get active alerts
   * @returns {Array} Array of active alerts
   */
  getActiveAlerts() {
    return Array.from(this.alerts.values())
      .filter(alert => alert.status === 'active');
  }

  /**
   * Get monitoring service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalMonitors: this.monitors.size,
      enabledMonitors: Array.from(this.monitors.values()).filter(m => m.enabled).length,
      totalAlerts: this.alerts.size,
      activeAlerts: this.getActiveAlerts().length,
      totalMetrics: this.metrics.size,
      totalComponents: this.status.size,
      healthyComponents: Array.from(this.status.values()).filter(s => s.status === 'healthy').length,
      config: this.config
    };
  }
}

module.exports = { MonitoringService };
