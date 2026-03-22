/**
 * =============================================================================
 *  Mobile Support
 *  Mobile optimization and responsive design system
 * =============================================================================
 */

"use strict";

const { container } = require('../core/container');
const { MobileService } = require('./service');
const { MobileDetector } = require('./detector');
const { ResponsiveDesign } = require('./responsive');
const { MobileComponents } = require('./components');
const { MobileNavigation } = require('./navigation');
const { MobilePerformance } = require('./performance');
const { MobileTesting } = require('./testing');
const { logger } = require('../shared/logger');

/**
 * Initialize mobile support
 */
async function initializeMobileSupport() {
  try {
    // Register mobile services
    container.singleton('mobileService', () => new MobileService());
    container.singleton('mobileDetector', () => new MobileDetector());
    container.singleton('responsiveDesign', () => new ResponsiveDesign());
    container.singleton('mobileComponents', () => new MobileComponents());
    container.singleton('mobileNavigation', () => new MobileNavigation());
    container.singleton('mobilePerformance', () => new MobilePerformance());
    container.singleton('mobileTesting', () => new MobileTesting());

    logger.info('Mobile support initialized successfully');
  } catch (error) {
    logger.error('Failed to initialize mobile support:', error);
    throw error;
  }
}

/**
 * Get mobile service
 * @returns {MobileService} Mobile service
 */
function getMobileService() {
  return container.resolve('mobileService');
}

/**
 * Get mobile detector
 * @returns {MobileDetector} Mobile detector
 */
function getMobileDetector() {
  return container.resolve('mobileDetector');
}

/**
 * Get responsive design
 * @returns {ResponsiveDesign} Responsive design
 */
function getResponsiveDesign() {
  return container.resolve('responsiveDesign');
}

/**
 * Get mobile components
 * @returns {MobileComponents} Mobile components
 */
function getMobileComponents() {
  return container.resolve('mobileComponents');
}

/**
 * Get mobile navigation
 * @returns {MobileNavigation} Mobile navigation
 */
function getMobileNavigation() {
  return container.resolve('mobileNavigation');
}

/**
 * Get mobile performance
 * @returns {MobilePerformance} Mobile performance
 */
function getMobilePerformance() {
  return container.resolve('mobilePerformance');
}

/**
 * Get mobile testing
 * @returns {MobileTesting} Mobile testing
 */
function getMobileTesting() {
  return container.resolve('mobileTesting');
}

module.exports = {
  initializeMobileSupport,
  getMobileService,
  getMobileDetector,
  getResponsiveDesign,
  getMobileComponents,
  getMobileNavigation,
  getMobilePerformance,
  getMobileTesting
};
