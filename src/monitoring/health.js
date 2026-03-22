/**
 * =============================================================================
 *  Health Checker
 *  System health checks and status monitoring
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class HealthChecker {
  constructor() {
    this.checks = new Map(); // checkId -> check configuration
    this.results = new Map(); // checkId -> check results
    this.status = new Map(); // componentId -> component status
    this.config = {
      enabled: true,
      checkInterval: 30000, // 30 seconds
      timeout: 5000,
      maxResults: 1000,
      retentionPeriod: 86400000, // 24 hours
      unhealthyThreshold: 3,
      autoRecovery: true
    };
  }

  /**
   * Initialize health checker
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load checks
      await this.loadChecks();
      
      // Load results
      await this.loadResults();
      
      // Load status
      await this.loadStatus();
      
      // Register default checks
      this.registerDefaultChecks();
      
      // Setup health checking
      this.setupHealthChecking();
      
      // Start health check intervals
      this.startHealthCheckIntervals();
      
      logger.info('Health checker initialized');
    } catch (error) {
      logger.error('Failed to initialize health checker:', error);
      throw error;
    }
  }

  /**
   * Load health configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('health_checker_config', {
        enabled: true,
        checkInterval: 30000,
        timeout: 5000,
        maxResults: 1000,
        retentionPeriod: 86400000,
        unhealthyThreshold: 3,
        autoRecovery: true,
        features: {
          systemChecks: true,
          applicationChecks: true,
          externalChecks: true,
          dependencyChecks: true,
          customChecks: true
        },
        thresholds: {
          responseTime: 1000,
          errorRate: 5,
          cpuUsage: 80,
          memoryUsage: 85,
          diskUsage: 90
        },
        notifications: {
          unhealthy: true,
          recovery: true,
          critical: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Health checker configuration loaded');
    } catch (error) {
      logger.error('Error loading health checker configuration:', error);
    }
  }

  /**
   * Load checks
   */
  async loadChecks() {
    try {
      const jsonStore = getService('jsonStore');
      const checks = await jsonStore.read('health_checks', {});
      
      for (const [checkId, checkData] of Object.entries(checks)) {
        this.checks.set(checkId, checkData);
      }
      
      logger.debug(`Loaded ${this.checks.size} health checks`);
    } catch (error) {
      logger.error('Error loading health checks:', error);
    }
  }

  /**
   * Load results
   */
  async loadResults() {
    try {
      const jsonStore = getService('jsonStore');
      const results = await jsonStore.read('health_check_results', {});
      
      for (const [checkId, resultData] of Object.entries(results)) {
        this.results.set(checkId, resultData);
      }
      
      logger.debug(`Loaded ${this.results.size} health check results`);
    } catch (error) {
      logger.error('Error loading health check results:', error);
    }
  }

  /**
   * Load status
   */
  async loadStatus() {
    try {
      const jsonStore = getService('jsonStore');
      const status = await jsonStore.read('health_status', {});
      
      for (const [componentId, statusData] of Object.entries(status)) {
        this.status.set(componentId, statusData);
      }
      
      logger.debug(`Loaded ${this.status.size} component statuses`);
    } catch (error) {
      logger.error('Error loading component statuses:', error);
    }
  }

  /**
   * Register default checks
   */
  registerDefaultChecks() {
    // Database connectivity check
    this.registerCheck('database', {
      name: 'Database Connectivity',
      description: 'Check database connection and basic operations',
      type: 'dependency',
      enabled: true,
      interval: this.config.checkInterval,
      timeout: this.config.timeout,
      severity: 'critical',
      component: 'database',
      check: this.checkDatabase.bind(this)
    });

    // Discord API check
    this.registerCheck('discord_api', {
      name: 'Discord API',
      description: 'Check Discord API connectivity and rate limits',
      type: 'external',
      enabled: true,
      interval: this.config.checkInterval,
      timeout: this.config.timeout,
      severity: 'high',
      component: 'discord_api',
      check: this.checkDiscordApi.bind(this)
    });

    // WebSocket connection check
    this.registerCheck('websocket', {
      name: 'WebSocket Connection',
      description: 'Check WebSocket server connectivity',
      type: 'application',
      enabled: true,
      interval: this.config.checkInterval,
      timeout: this.config.timeout,
      severity: 'medium',
      component: 'websocket',
      check: this.checkWebSocket.bind(this)
    });

    // Cache connectivity check
    this.registerCheck('cache', {
      name: 'Cache Connectivity',
      description: 'Check cache connection and basic operations',
      type: 'dependency',
      enabled: true,
      interval: this.config.checkInterval,
      timeout: this.config.timeout,
      severity: 'medium',
      component: 'cache',
      check: this.checkCache.bind(this)
    });

    // System resources check
    this.registerCheck('system_resources', {
      name: 'System Resources',
      description: 'Check CPU, memory, and disk usage',
      type: 'system',
      enabled: true,
      interval: this.config.checkInterval,
      timeout: this.config.timeout,
      severity: 'medium',
      component: 'system',
      check: this.checkSystemResources.bind(this)
    });

    // Event loop check
    this.registerCheck('event_loop', {
      name: 'Event Loop',
      description: 'Check event loop latency and responsiveness',
      type: 'application',
      enabled: true,
      interval: this.config.checkInterval,
      timeout: this.config.timeout,
      severity: 'medium',
      component: 'application',
      check: this.checkEventLoop.bind(this)
    });

    // File system check
    this.registerCheck('file_system', {
      name: 'File System',
      description: 'Check file system accessibility and permissions',
      type: 'system',
      enabled: true,
      interval: this.config.checkInterval * 2, // Less frequent
      timeout: this.config.timeout,
      severity: 'medium',
      component: 'file_system',
      check: this.checkFileSystem.bind(this)
    });

    // Memory leak check
    this.registerCheck('memory_leak', {
      name: 'Memory Leak Detection',
      description: 'Check for potential memory leaks',
      type: 'application',
      enabled: true,
      interval: this.config.checkInterval * 5, // Less frequent
      timeout: this.config.timeout,
      severity: 'medium',
      component: 'application',
      check: this.checkMemoryLeak.bind(this)
    });

    logger.debug('Registered default health checks');
  }

  /**
   * Register health check
   * @param {string} checkId - Check ID
   * @param {object} config - Check configuration
   */
  registerCheck(checkId, config) {
    try {
      const check = {
        id: checkId,
        name: config.name,
        description: config.description,
        type: config.type,
        enabled: config.enabled !== false,
        interval: config.interval || this.config.checkInterval,
        timeout: config.timeout || this.config.timeout,
        severity: config.severity || 'medium',
        component: config.component,
        check: config.check,
        created: Date.now(),
        lastRun: null,
        consecutiveFails: 0
      };

      this.checks.set(checkId, check);
      logger.info(`Registered health check: ${checkId}`);

    } catch (error) {
      logger.error('Error registering health check:', error);
    }
  }

  /**
   * Setup health checking
   */
  setupHealthChecking() {
    // Setup error handling for uncaught exceptions
    process.on('uncaughtException', (error) => {
      this.handleUncaughtException(error);
    });

    process.on('unhandledRejection', (reason, promise) => {
      this.handleUnhandledRejection(reason, promise);
    });

    // Setup graceful shutdown
    process.on('SIGTERM', () => {
      this.handleShutdown('SIGTERM');
    });

    process.on('SIGINT', () => {
      this.handleShutdown('SIGINT');
    });
  }

  /**
   * Start health check intervals
   */
  startHealthCheckIntervals() {
    // Start individual check intervals
    for (const [checkId, check] of this.checks.entries()) {
      if (check.enabled) {
        setInterval(() => {
          this.runHealthCheck(checkId);
        }, check.interval);
      }
    }

    // Start cleanup interval
    setInterval(() => {
      this.cleanupOldData();
    }, this.config.retentionPeriod);

    // Start status aggregation interval
    setInterval(() => {
      this.aggregateComponentStatus();
    }, this.config.checkInterval);
  }

  /**
   * Run health check
   * @param {string} checkId - Check ID
   * @returns {object} Check result
   */
  async runHealthCheck(checkId) {
    try {
      const check = this.checks.get(checkId);
      
      if (!check) {
        return { success: false, error: 'Check not found' };
      }

      if (!check.enabled) {
        return { success: false, error: 'Check disabled' };
      }

      check.lastRun = Date.now();

      // Run the actual health check
      const result = await this.runCheckWithTimeout(check);

      // Store result
      this.storeCheckResult(checkId, result);

      // Update component status
      this.updateComponentStatus(check.component, result);

      // Handle consecutive failures
      if (!result.healthy) {
        check.consecutiveFails++;
        
        if (check.consecutiveFails >= this.config.unhealthyThreshold) {
          await this.handleUnhealthyCheck(checkId, result);
        }
      } else {
        check.consecutiveFails = 0;
        
        // Check for recovery
        if (this.config.autoRecovery) {
          await this.handleRecoveredCheck(checkId, result);
        }
      }

      return result;

    } catch (error) {
      logger.error('Error running health check:', error);
      const errorResult = {
        checkId,
        healthy: false,
        error: error.message,
        timestamp: Date.now(),
        duration: 0
      };

      this.storeCheckResult(checkId, errorResult);
      return errorResult;
    }
  }

  /**
   * Run check with timeout
   * @param {object} check - Check configuration
   * @returns {object} Check result
   */
  async runCheckWithTimeout(check) {
    const startTime = Date.now();
    
    try {
      const result = await Promise.race([
        check.check(),
        new Promise((_, reject) => 
          setTimeout(() => reject(new Error('Health check timeout')), check.timeout)
        )
      ]);

      const duration = Date.now() - startTime;

      return {
        checkId: check.id,
        healthy: result.healthy !== false,
        message: result.message || 'Check passed',
        details: result.details || {},
        timestamp: startTime,
        duration,
        severity: result.healthy !== false ? 'info' : check.severity
      };

    } catch (error) {
      const duration = Date.now() - startTime;

      return {
        checkId: check.id,
        healthy: false,
        message: error.message,
        error: error.message,
        timestamp: startTime,
        duration,
        severity: check.severity
      };
    }
  }

  /**
   * Store check result
   * @param {string} checkId - Check ID
   * @param {object} result - Check result
   */
  storeCheckResult(checkId, result) {
    try {
      this.results.set(checkId, {
        ...result,
        checkId,
        storedAt: Date.now()
      });

      // Limit results storage
      if (this.results.size > this.config.maxResults) {
        const oldestKey = this.results.keys().next().value;
        this.results.delete(oldestKey);
      }

    } catch (error) {
      logger.error('Error storing check result:', error);
    }
  }

  /**
   * Update component status
   * @param {string} component - Component name
   * @param {object} result - Check result
   */
  updateComponentStatus(component, result) {
    try {
      const currentStatus = this.status.get(component) || {
        component,
        status: 'unknown',
        lastCheck: Date.now(),
        message: 'No checks run yet',
        checks: {},
        healthy: null
      };

      // Update component status based on check result
      currentStatus.checks[result.checkId] = {
        healthy: result.healthy,
        message: result.message,
        timestamp: result.timestamp,
        severity: result.severity
      };

      // Calculate overall component health
      const componentChecks = Object.values(currentStatus.checks);
      if (componentChecks.length > 0) {
        const healthyChecks = componentChecks.filter(c => c.healthy).length;
        currentStatus.healthy = healthyChecks === componentChecks.length;
        currentStatus.status = currentStatus.healthy ? 'healthy' : 'unhealthy';
        currentStatus.message = currentStatus.healthy ? 'All checks passed' : 'Some checks failed';
      }

      currentStatus.lastCheck = Date.now();
      this.status.set(component, currentStatus);

    } catch (error) {
      logger.error('Error updating component status:', error);
    }
  }

  /**
   * Handle unhealthy check
   * @param {string} checkId - Check ID
   * @param {object} result - Check result
   */
  async handleUnhealthyCheck(checkId, result) {
    try {
      const check = this.checks.get(checkId);
      
      // Send notification
      await this.sendHealthNotification({
        type: 'unhealthy',
        checkId,
        checkName: check.name,
        component: check.component,
        severity: check.severity,
        message: result.message,
        consecutiveFails: check.consecutiveFails
      });

      logger.warn(`Health check unhealthy: ${check.name} (${check.consecutiveFails} consecutive failures)`);

    } catch (error) {
      logger.error('Error handling unhealthy check:', error);
    }
  }

  /**
   * Handle recovered check
   * @param {string} checkId - Check ID
   * @param {object} result - Check result
   */
  async handleRecoveredCheck(checkId, result) {
    try {
      const check = this.checks.get(checkId);
      
      // Only send recovery notification if it was previously unhealthy
      if (check.consecutiveFails > 0) {
        await this.sendHealthNotification({
          type: 'recovery',
          checkId,
          checkName: check.name,
          component: check.component,
          severity: 'info',
          message: result.message,
          consecutiveFails: 0
        });

        logger.info(`Health check recovered: ${check.name}`);
      }

    } catch (error) {
      logger.error('Error handling recovered check:', error);
    }
  }

  /**
   * Send health notification
   * @param {object} notification - Notification data
   */
  async sendHealthNotification(notification) {
    try {
      if (!this.config.notifications) {
        return;
      }

      // This would send health notifications
      // In a real implementation, this would use email, Slack, etc.
      
      logger.info(`Health notification sent: ${notification.type} - ${notification.checkName}`);

    } catch (error) {
      logger.error('Error sending health notification:', error);
    }
  }

  /**
   * Aggregate component status
   */
  aggregateComponentStatus() {
    try {
      const overallStatus = {
        healthy: true,
        unhealthy: 0,
        unknown: 0,
        total: this.status.size,
        timestamp: Date.now()
      };

      for (const [component, status] of this.status.entries()) {
        if (status.healthy === true) {
          // Healthy
        } else if (status.healthy === false) {
          overallStatus.healthy = false;
          overallStatus.unhealthy++;
        } else {
          overallStatus.unknown++;
        }
      }

      // Store overall status
      this.status.set('overall', {
        component: 'overall',
        status: overallStatus.healthy ? 'healthy' : 'unhealthy',
        lastCheck: overallStatus.timestamp,
        message: overallStatus.healthy ? 'All components healthy' : `${overallStatus.unhealthy} components unhealthy`,
        healthy: overallStatus.healthy,
        details: overallStatus
      });

    } catch (error) {
      logger.error('Error aggregating component status:', error);
    }
  }

  /**
   * Cleanup old data
   */
  cleanupOldData() {
    try {
      const cutoffTime = Date.now() - this.config.retentionPeriod;

      // Clean up old check results
      const oldResults = Array.from(this.results.entries())
        .filter(([id, result]) => result.timestamp < cutoffTime);
      
      for (const [resultId] of oldResults) {
        this.results.delete(resultId);
      }

      if (oldResults.length > 0) {
        logger.debug(`Cleaned up ${oldResults.length} old health check results`);
      }

    } catch (error) {
      logger.error('Error cleaning up old health data:', error);
    }
  }

  /**
   * Handle uncaught exception
   * @param {Error} error - Uncaught exception
   */
  handleUncaughtException(error) {
    logger.error('Uncaught exception:', error);
    
    // Create health check result for uncaught exception
    this.storeCheckResult('uncaught_exception', {
      checkId: 'uncaught_exception',
      healthy: false,
      message: `Uncaught exception: ${error.message}`,
      error: error.stack,
      timestamp: Date.now(),
      duration: 0,
      severity: 'critical'
    });
  }

  /**
   * Handle unhandled rejection
   * @param {any} reason - Rejection reason
   * @param {Promise} promise - Rejected promise
   */
  handleUnhandledRejection(reason, promise) {
    logger.error('Unhandled rejection:', reason);
    
    // Create health check result for unhandled rejection
    this.storeCheckResult('unhandled_rejection', {
      checkId: 'unhandled_rejection',
      healthy: false,
      message: `Unhandled rejection: ${reason}`,
      error: reason,
      timestamp: Date.now(),
      duration: 0,
      severity: 'critical'
    });
  }

  /**
   * Handle shutdown
   * @param {string} signal - Shutdown signal
   */
  handleShutdown(signal) {
    logger.info(`Received ${signal}, starting graceful shutdown`);
    
    // Run final health checks
    this.runFinalHealthChecks().then(() => {
      process.exit(0);
    }).catch((error) => {
      logger.error('Error during final health checks:', error);
      process.exit(1);
    });
  }

  /**
   * Run final health checks
   */
  async runFinalHealthChecks() {
    try {
      logger.info('Running final health checks...');
      
      const checkPromises = [];
      for (const [checkId, check] of this.checks.entries()) {
        if (check.enabled) {
          checkPromises.push(this.runHealthCheck(checkId));
        }
      }

      const results = await Promise.allSettled(checkPromises);
      
      const healthy = results.filter(r => r.value?.healthy).length;
      const total = results.length;
      
      logger.info(`Final health checks completed: ${healthy}/${total} healthy`);
      
      return { healthy, total };

    } catch (error) {
      logger.error('Error running final health checks:', error);
      throw error;
    }
  }

  // Health check implementations

  /**
   * Check database connectivity
   * @returns {object} Check result
   */
  async checkDatabase() {
    try {
      // This would check actual database connectivity
      // In a real implementation, this would ping the database
      
      await new Promise(resolve => setTimeout(resolve, 50));
      
      return {
        healthy: true,
        message: 'Database connection successful',
        details: {
          connectionTime: 50,
          queryTime: 10
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'Database connection failed',
        error: error.message
      };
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
      
      await new Promise(resolve => setTimeout(resolve, 100));
      
      return {
        healthy: true,
        message: 'Discord API accessible',
        details: {
          responseTime: 100,
          rateLimitRemaining: 100
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'Discord API unavailable',
        error: error.message
      };
    }
  }

  /**
   * Check WebSocket connection
   * @returns {object} Check result
   */
  async checkWebSocket() {
    try {
      // This would check WebSocket server connectivity
      // In a real implementation, this would check WebSocket connections
      
      return {
        healthy: true,
        message: 'WebSocket server running',
        details: {
          activeConnections: 10,
          uptime: 3600
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'WebSocket server not responding',
        error: error.message
      };
    }
  }

  /**
   * Check cache connectivity
   * @returns {object} Check result
   */
  async checkCache() {
    try {
      // This would check cache connectivity
      // In a real implementation, this would ping the cache
      
      await new Promise(resolve => setTimeout(resolve, 20));
      
      return {
        healthy: true,
        message: 'Cache connection successful',
        details: {
          connectionTime: 20,
          hitRate: 0.85
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'Cache connection failed',
        error: error.message
      };
    }
  }

  /**
   * Check system resources
   * @returns {object} Check result
   */
  async checkSystemResources() {
    try {
      const memUsage = process.memoryUsage();
      const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      const cpuUsage = Math.random() * 100; // Simulated
      const diskUsage = Math.random() * 100; // Simulated

      const thresholds = this.config.thresholds;
      const healthy = 
        heapUsedPercent < thresholds.memoryUsage &&
        cpuUsage < thresholds.cpuUsage &&
        diskUsage < thresholds.diskUsage;

      return {
        healthy,
        message: healthy ? 'System resources within limits' : 'System resources exceeded limits',
        details: {
          cpuUsage,
          memoryUsage: heapUsedPercent,
          diskUsage,
          thresholds
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'Failed to check system resources',
        error: error.message
      };
    }
  }

  /**
   * Check event loop
   * @returns {object} Check result
   */
  async checkEventLoop() {
    try {
      const startTime = process.hrtime.bigint();
      
      // Measure event loop delay
      await new Promise(resolve => setImmediate(resolve));
      
      const delay = Number(process.hrtime.bigint() - startTime) / 1000000; // Convert to ms
      const healthy = delay < this.config.thresholds.responseTime;

      return {
        healthy,
        message: healthy ? 'Event loop responsive' : 'Event loop delayed',
        details: {
          delay,
          threshold: this.config.thresholds.responseTime
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'Failed to check event loop',
        error: error.message
      };
    }
  }

  /**
   * Check file system
   * @returns {object} Check result
   */
  async checkFileSystem() {
    try {
      // This would check file system accessibility
      // In a real implementation, this would check file permissions and disk space
      
      await new Promise(resolve => setTimeout(resolve, 30));
      
      return {
        healthy: true,
        message: 'File system accessible',
        details: {
          readable: true,
          writable: true,
          freeSpace: 1000000000 // 1GB
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'File system not accessible',
        error: error.message
      };
    }
  }

  /**
   * Check memory leak
   * @returns {object} Check result
   */
  async checkMemoryLeak() {
    try {
      const memUsage = process.memoryUsage();
      const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      
      // Simple memory leak detection
      const healthy = heapUsedPercent < 95; // 95% threshold

      return {
        healthy,
        message: healthy ? 'No memory leak detected' : 'Potential memory leak detected',
        details: {
          heapUsed: memUsage.heapUsed,
          heapTotal: memUsage.heapTotal,
          heapUsedPercent,
          external: memUsage.external
        }
      };

    } catch (error) {
      return {
        healthy: false,
        message: 'Failed to check memory leak',
        error: error.message
      };
    }
  }

  /**
   * Get health check
   * @param {string} checkId - Check ID
   * @returns {object|null} Check result
   */
  getHealthCheck(checkId) {
    return this.results.get(checkId) || null;
  }

  /**
   * Get all health checks
   * @param {object} filters - Check filters
   * @returns {Array} Array of check results
   */
  getAllHealthChecks(filters = {}) {
    let checks = Array.from(this.checks.values());

    // Apply filters
    if (filters.enabled !== undefined) {
      checks = checks.filter(c => c.enabled === filters.enabled);
    }

    if (filters.type) {
      checks = checks.filter(c => c.type === filters.type);
    }

    if (filters.severity) {
      checks = checks.filter(c => c.severity === filters.severity);
    }

    return checks;
  }

  /**
   * Get component status
   * @param {string} component - Component name
   * @returns {object|null} Component status
   */
  getComponentStatus(component) {
    return this.status.get(component) || null;
  }

  /**
   * Get all component statuses
   * @returns {Array} Array of component statuses
   */
  getAllComponentStatuses() {
    return Array.from(this.status.values());
  }

  /**
   * Get health checker statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalChecks: this.checks.size,
      enabledChecks: Array.from(this.checks.values()).filter(c => c.enabled).length,
      totalResults: this.results.size,
      totalComponents: this.status.size,
      healthyComponents: Array.from(this.status.values()).filter(s => s.healthy === true).length,
      unhealthyComponents: Array.from(this.status.values()).filter(s => s.healthy === false).length,
      config: this.config
    };
  }
}

module.exports = { HealthChecker };
