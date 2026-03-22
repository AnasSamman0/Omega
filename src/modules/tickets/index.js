/**
 * =============================================================================
 *  Tickets Module
 *  Main ticket system coordinator and service registration
 * =============================================================================
 */

"use strict";

const { container } = require('../../core/container');
const { TicketService } = require('./service');
const { TicketManager } = require('./manager');
const { TranscriptService } = require('./transcript');
const { CategoryService } = require('./categories');
const { logger } = require('../../shared/logger');

/**
 * Initialize tickets module
 */
async function initializeTicketsModule() {
  try {
    // Register ticket services
    container.singleton('ticketService', () => new TicketService());
    container.singleton('ticketManager', () => new TicketManager());
    container.singleton('transcriptService', () => new TranscriptService());
    container.singleton('categoryService', () => new CategoryService());

    logger.info('Tickets module initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize tickets module:', error);
    throw error;
  }
}

/**
 * Get ticket service
 * @returns {TicketService} Ticket service
 */
function getTicketService() {
  return container.resolve('ticketService');
}

/**
 * Get ticket manager
 * @returns {TicketManager} Ticket manager
 */
function getTicketManager() {
  return container.resolve('ticketManager');
}

/**
 * Get transcript service
 * @returns {TranscriptService} Transcript service
 */
function getTranscriptService() {
  return container.resolve('transcriptService');
}

/**
 * Get category service
 * @returns {CategoryService} Category service
 */
function getCategoryService() {
  return container.resolve('categoryService');
}

module.exports = {
  initializeTicketsModule,
  getTicketService,
  getTicketManager,
  getTranscriptService,
  getCategoryService
};
