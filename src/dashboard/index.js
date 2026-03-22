/**
 * =============================================================================
 *  Web Dashboard
 *  Main dashboard system coordinator and service registration
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { DashboardService } = require('./service');
const { DashboardServer } = require('./server');
const { DashboardAuth } = require('./auth');
const { DashboardAPI } = require('./api');
const { DashboardWebSocket } = require('./websocket');
const { DashboardComponents } = require('./components');
const { DashboardPages } = require('./pages');
const { DashboardThemes } = require('./themes');
const { logger } = require('../shared/logger');

/**
 * Initialize web dashboard
 */
async function initializeWebDashboard() {
  try {
    // Register dashboard services
    container.singleton('dashboardService', () => new DashboardService());
    container.singleton('dashboardServer', () => new DashboardServer());
    container.singleton('dashboardAuth', () => new DashboardAuth());
    container.singleton('dashboardAPI', () => new DashboardAPI());
    container.singleton('dashboardWebSocket', () => new DashboardWebSocket());
    container.singleton('dashboardComponents', () => new DashboardComponents());
    container.singleton('dashboardPages', () => new DashboardPages());
    container.singleton('dashboardThemes', () => new DashboardThemes());

    logger.info('Web dashboard initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize web dashboard:', error);
    throw error;
  }
}

/**
 * Get dashboard service
 * @returns {DashboardService} Dashboard service
 */
function getDashboardService() {
  return container.resolve('dashboardService');
}

/**
 * Get dashboard server
 * @returns {DashboardServer} Dashboard server
 */
function getDashboardServer() {
  return container.resolve('dashboardServer');
}

/**
 * Get dashboard auth
 * @returns {DashboardAuth} Dashboard auth
 */
function getDashboardAuth() {
  return container.resolve('dashboardAuth');
}

/**
 * Get dashboard API
 * @returns {DashboardAPI} Dashboard API
 */
function getDashboardAPI() {
  return container.resolve('dashboardAPI');
}

/**
 * Get dashboard WebSocket
 * @returns {DashboardWebSocket} Dashboard WebSocket
 */
function getDashboardWebSocket() {
  return container.resolve('dashboardWebSocket');
}

/**
 * Get dashboard components
 * @returns {DashboardComponents} Dashboard components
 */
function getDashboardComponents() {
  return container.resolve('dashboardComponents');
}

/**
 * Get dashboard pages
 * @returns {DashboardPages} Dashboard pages
 */
function getDashboardPages() {
  return container.resolve('dashboardPages');
}

/**
 * Get dashboard themes
 * @returns {DashboardThemes} Dashboard themes
 */
function getDashboardThemes() {
  return container.resolve('dashboardThemes');
}

module.exports = {
  initializeWebDashboard,
  getDashboardService,
  getDashboardServer,
  getDashboardAuth,
  getDashboardAPI,
  getDashboardWebSocket,
  getDashboardComponents,
  getDashboardPages,
  getDashboardThemes
};
