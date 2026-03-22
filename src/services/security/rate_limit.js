/**
 * =============================================================================
 *  Rate Limiting Service
 *  Provides rate limiting for API endpoints and user actions
 * =============================================================================
 */

"use strict";

const { logger } = require('../../shared/logger');

class RateLimitService {
  constructor(options = {}) {
    this.windows = new Map(); // key -> { count, resetTime }
    this.globalLimits = new Map(); // limitName -> config
    this.userLimits = new Map(); // userId -> limits
    
    this.defaultOptions = {
      windowMs: 60000,        // 1 minute
      maxRequests: 100,       // 100 requests per window
      skipSuccessfulRequests: false,
      skipFailedRequests: false,
      ...options
    };
    
    this.initialized = false;
    
    // Start cleanup interval
    this.startCleanup();
  }

  /**
   * Initialize rate limit service
   */
  async initialize() {
    try {
      this.initialized = true;
      logger.info('Rate limit service initialized');
    } catch (error) {
      logger.error('Failed to initialize rate limit service:', error);
      throw error;
    }
  }

  /**
   * Start cleanup interval for expired windows
   */
  startCleanup() {
    this.cleanupTimer = setInterval(() => {
      this.cleanup();
    }, 60000); // Clean up every minute
  }

  /**
   * Stop cleanup interval
   */
  stopCleanup() {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  /**
   * Clean up expired rate limit windows
   */
  cleanup() {
    const now = Date.now();
    let cleaned = 0;

    for (const [key, window] of this.windows.entries()) {
      if (now >= window.resetTime) {
        this.windows.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug(`Cleaned up ${cleaned} expired rate limit windows`);
    }
  }

  /**
   * Check if a request is allowed
   * @param {string} key - Rate limit key (e.g., userId, IP address)
   * @param {object} options - Rate limit options
   * @returns {object} Rate limit result
   */
  checkLimit(key, options = {}) {
    const config = { ...this.defaultOptions, ...options };
    const now = Date.now();
    const windowKey = `${key}:${config.windowMs}`;

    // Get or create window
    let window = this.windows.get(windowKey);
    if (!window || now >= window.resetTime) {
      window = {
        count: 0,
        resetTime: now + config.windowMs
      };
      this.windows.set(windowKey, window);
    }

    // Check if limit exceeded
    const isAllowed = window.count < config.maxRequests;

    // Increment count if request should be counted
    if (isAllowed || !config.skipFailedRequests) {
      window.count++;
    }

    return {
      isAllowed,
      count: window.count,
      limit: config.maxRequests,
      remaining: Math.max(0, config.maxRequests - window.count),
      resetTime: window.resetTime,
      retryAfter: isAllowed ? null : Math.ceil((window.resetTime - now) / 1000)
    };
  }

  /**
   * Check if a user is rate limited for a specific action
   * @param {string} userId - User ID
   * @param {string} action - Action type
   * @param {object} options - Rate limit options
   * @returns {object} Rate limit result
   */
  checkUserLimit(userId, action, options = {}) {
    const key = `user:${userId}:${action}`;
    return this.checkLimit(key, options);
  }

  /**
   * Check if a guild is rate limited
   * @param {string} guildId - Guild ID
   * @param {string} action - Action type
   * @param {object} options - Rate limit options
   * @returns {object} Rate limit result
   */
  checkGuildLimit(guildId, action, options = {}) {
    const key = `guild:${guildId}:${action}`;
    return this.checkLimit(key, options);
  }

  /**
   * Check if an IP is rate limited
   * @param {string} ip - IP address
   * @param {string} action - Action type
   * @param {object} options - Rate limit options
   * @returns {object} Rate limit result
   */
  checkIPLimit(ip, action, options = {}) {
    const key = `ip:${ip}:${action}`;
    return this.checkLimit(key, options);
  }

  /**
   * Set custom rate limit for a user
   * @param {string} userId - User ID
   * @param {string} action - Action type
   * @param {object} limitConfig - Rate limit configuration
   */
  setUserLimit(userId, action, limitConfig) {
    const key = `user:${userId}:${action}`;
    this.userLimits.set(key, limitConfig);
  }

  /**
   * Set custom rate limit for a guild
   * @param {string} guildId - Guild ID
   * @param {string} action - Action type
   * @param {object} limitConfig - Rate limit configuration
   */
  setGuildLimit(guildId, action, limitConfig) {
    const key = `guild:${guildId}:${action}`;
    this.globalLimits.set(key, limitConfig);
  }

  /**
   * Get rate limit status for a key
   * @param {string} key - Rate limit key
   * @returns {object|null} Rate limit status
   */
  getLimitStatus(key) {
    const now = Date.now();
    let status = null;

    for (const [windowKey, window] of this.windows.entries()) {
      if (windowKey.startsWith(key)) {
        const config = this.getLimitConfig(windowKey);
        if (config) {
          status = {
            key: windowKey,
            count: window.count,
            limit: config.maxRequests,
            remaining: Math.max(0, config.maxRequests - window.count),
            resetTime: window.resetTime,
            isLimited: window.count >= config.maxRequests
          };
          break;
        }
      }
    }

    return status;
  }

  /**
   * Get rate limit configuration
   * @param {string} windowKey - Window key
   * @returns {object} Rate limit configuration
   */
  getLimitConfig(windowKey) {
    // Check custom limits first
    if (this.globalLimits.has(windowKey)) {
      return this.globalLimits.get(windowKey);
    }

    // Check user limits
    if (windowKey.startsWith('user:')) {
      const parts = windowKey.split(':');
      const userKey = parts.slice(0, 3).join(':'); // user:userId:action
      if (this.userLimits.has(userKey)) {
        return this.userLimits.get(userKey);
      }
    }

    // Return default configuration
    return this.defaultOptions;
  }

  /**
   * Reset rate limit for a key
   * @param {string} key - Rate limit key
   */
  resetLimit(key) {
    const keysToDelete = [];
    
    for (const [windowKey] of this.windows.entries()) {
      if (windowKey.startsWith(key)) {
        keysToDelete.push(windowKey);
      }
    }
    
    for (const windowKey of keysToDelete) {
      this.windows.delete(windowKey);
    }
  }

  /**
   * Reset all rate limits
   */
  resetAllLimits() {
    this.windows.clear();
  }

  /**
   * Get rate limit statistics
   * @returns {object} Rate limit statistics
   */
  getStats() {
    const now = Date.now();
    let activeWindows = 0;
    let limitedWindows = 0;

    for (const [key, window] of this.windows.entries()) {
      if (now < window.resetTime) {
        activeWindows++;
        
        const config = this.getLimitConfig(key);
        if (window.count >= config.maxRequests) {
          limitedWindows++;
        }
      }
    }

    return {
      totalWindows: this.windows.size,
      activeWindows,
      limitedWindows,
      globalLimits: this.globalLimits.size,
      userLimits: this.userLimits.size,
      initialized: this.initialized
    };
  }

  /**
   * Destroy rate limit service
   */
  destroy() {
    this.stopCleanup();
    this.resetAllLimits();
    this.globalLimits.clear();
    this.userLimits.clear();
    this.initialized = false;
    logger.info('Rate limit service destroyed');
  }
}

module.exports = { RateLimitService };
