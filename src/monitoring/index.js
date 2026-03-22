/**
 * =============================================================================
 *  Monitoring System
 *  Real-time monitoring, alerts, and performance tracking
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { MonitoringService } = require('./service');
const { AlertManager } = require('./alerts');
const { PerformanceMonitor } = require('./performance');
const { HealthChecker } = require('./health');
const { LogAggregator } = require('./logs');
const { MetricsCollector } = require('./metrics');
const { logger } = require('../shared/logger');

/**
 * Initialize monitoring system
 */
async function initializeMonitoring() {
  try {
    // Register monitoring services
    container.singleton('monitoringService', () => new MonitoringService());
    container.singleton('alertManager', () => new AlertManager());
    container.singleton('performanceMonitor', () => new PerformanceMonitor());
    container.singleton('healthChecker', () => new HealthChecker());
    container.singleton('logAggregator', () => new LogAggregator());
    container.singleton('metricsCollector', () => new MetricsCollector());

    logger.info('Monitoring system initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize monitoring system:', error);
    throw error;
  }
}

/**
 * Get monitoring service
 * @returns {MonitoringService} Monitoring service
 */
function getMonitoringService() {
  return container.resolve('monitoringService');
}

/**
 * Get alert manager
 * @returns {AlertManager} Alert manager
 */
function getAlertManager() {
  return container.resolve('alertManager');
}

/**
 * Get performance monitor
 * @returns {PerformanceMonitor} Performance monitor
 */
function getPerformanceMonitor() {
  return container.resolve('performanceMonitor');
}

/**
 * Get health checker
 * @returns {HealthChecker} Health checker
 */
function getHealthChecker() {
  return container.resolve('healthChecker');
}

/**
 * Get log aggregator
 * @returns {LogAggregator} Log aggregator
 */
function getLogAggregator() {
  return container.resolve('logAggregator');
}

/**
 * Get metrics collector
 * @returns {MetricsCollector} Metrics collector
 */
function getMetricsCollector() {
  return container.resolve('metricsCollector');
}

module.exports = {
  initializeMonitoring,
  getMonitoringService,
  getAlertManager,
  getPerformanceMonitor,
  getHealthChecker,
  getLogAggregator,
  getMetricsCollector
};
