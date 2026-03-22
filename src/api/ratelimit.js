/**
 * =============================================================================
 *  Rate Limit Service
 *  API rate limiting and throttling system
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class RateLimitService {
  constructor() {
    this.limits = new Map(); // key -> limit data
    this.windows = new Map(); // windowId -> Set of keys
    this.config = {
      enabled: true,
      defaultLimits: {
        requestsPerMinute: 60,
        requestsPerHour: 1000,
        requestsPerDay: 10000
      },
      premiumLimits: {
        requestsPerMinute: 120,
        requestsPerHour: 2000,
        requestsPerDay: 20000
      },
      windowSizes: {
        minute: 60 * 1000,
        hour: 60 * 60 * 1000,
        day: 24 * 60 * 60 * 1000
      },
      cleanupInterval: 5 * 60 * 1000, // 5 minutes
      maxKeys: 10000
    };
  }

  /**
   * Initialize rate limit service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load existing limits
      await this.loadLimits();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Rate limit service initialized');
    } catch (error) {
      logger.error('Failed to initialize rate limit service:', error);
      throw error;
    }
  }

  /**
   * Load rate limit configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('ratelimit_config', {
        enabled: true,
        defaultLimits: {
          requestsPerMinute: 60,
          requestsPerHour: 1000,
          requestsPerDay: 10000
        },
        premiumLimits: {
          requestsPerMinute: 120,
          requestsPerHour: 2000,
          requestsPerDay: 20000
        },
        customLimits: {},
        windowSizes: {
          minute: 60 * 1000,
          hour: 60 * 60 * 1000,
          day: 24 * 60 * 60 * 1000
        },
        cleanupInterval: 5 * 60 * 1000,
        maxKeys: 10000,
        bypassKeys: [],
        ipWhitelist: []
      });

      this.config = { ...this.config, ...config };
      logger.debug('Rate limit configuration loaded');
    } catch (error) {
      logger.error('Error loading rate limit configuration:', error);
    }
  }

  /**
   * Load existing limits
   */
  async loadLimits() {
    try {
      const jsonStore = getService('jsonStore');
      const limits = await jsonStore.read('rate_limits', {});
      
      for (const [key, limitData] of Object.entries(limits)) {
        this.limits.set(key, limitData);
      }
      
      logger.debug(`Loaded ${this.limits.size} rate limit entries`);
    } catch (error) {
      logger.error('Error loading rate limits:', error);
    }
  }

  /**
   * Check rate limit
   * @param {string} key - Rate limit key
   * @param {number} limit - Request limit
   * @param {number} window - Time window in milliseconds
   * @param {object} options - Additional options
   * @returns {boolean} True if request is allowed
   */
  async checkLimit(key, limit, window, options = {}) {
    try {
      if (!this.config.enabled) {
        return true;
      }

      // Check bypass
      if (this.shouldBypass(key, options)) {
        return true;
      }

      const now = Date.now();
      const windowId = Math.floor(now / window);
      const limitKey = `${key}:${windowId}`;

      // Get or create limit data
      let limitData = this.limits.get(limitKey);
      
      if (!limitData) {
        limitData = {
          key: limitKey,
          count: 0,
          windowStart: windowId * window,
          windowEnd: (windowId + 1) * window,
          resetTime: (windowId + 1) * window
        };
        
        this.limits.set(limitKey, limitData);
        
        // Add to window tracking
        if (!this.windows.has(windowId)) {
          this.windows.set(windowId, new Set());
        }
        this.windows.get(windowId).add(limitKey);
      }

      // Check if window has expired
      if (now > limitData.windowEnd) {
        limitData.count = 0;
        limitData.windowStart = windowId * window;
        limitData.windowEnd = (windowId + 1) * window;
        limitData.resetTime = (windowId + 1) * window;
      }

      // Check limit
      if (limitData.count >= limit) {
        logger.debug(`Rate limit exceeded for ${key}: ${limitData.count}/${limit}`);
        return false;
      }

      // Increment count
      limitData.count++;
      limitData.lastRequest = now;

      // Save to database periodically
      if (limitData.count % 10 === 0) {
        await this.saveLimit(limitKey, limitData);
      }

      return true;

    } catch (error) {
      logger.error('Error checking rate limit:', error);
      return true; // Allow request on error
    }
  }

  /**
   * Check multiple rate limits
   * @param {string} key - Rate limit key
   * @param {object} limits - Limits object
   * @param {object} options - Additional options
   * @returns {object} Check result
   */
  async checkMultipleLimits(key, limits, options = {}) {
    try {
      if (!this.config.enabled) {
        return { allowed: true };
      }

      const results = {};
      let allowed = true;
      let closestReset = null;

      for (const [name, limit] of Object.entries(limits)) {
        const windowSize = this.config.windowSizes[name];
        if (!windowSize) continue;

        const isAllowed = await this.checkLimit(key, limit, windowSize, options);
        results[name] = {
          allowed: isAllowed,
          limit,
          remaining: Math.max(0, limit - this.getCurrentCount(key, windowSize)),
          resetTime: this.getResetTime(key, windowSize)
        };

        if (!isAllowed) {
          allowed = false;
          if (!closestReset || results[name].resetTime < closestReset) {
            closestReset = results[name].resetTime;
          }
        }
      }

      return {
        allowed,
        results,
        resetTime: closestReset
      };

    } catch (error) {
      logger.error('Error checking multiple rate limits:', error);
      return { allowed: true };
    }
  }

  /**
   * Check rate limit with user context
   * @param {string} userId - User ID
   * @param {string} ip - IP address
   * @param {string} endpoint - API endpoint
   * @param {object} options - Additional options
   * @returns {object} Check result
   */
  async checkUserRateLimit(userId, ip, endpoint, options = {}) {
    try {
      const isPremium = options.isPremium || false;
      const limits = isPremium ? this.config.premiumLimits : this.config.defaultLimits;

      // Check user-specific limits
      const userLimits = {};
      if (userId) {
        userLimits.minute = limits.requestsPerMinute;
        userLimits.hour = limits.requestsPerHour;
        userLimits.day = limits.requestsPerDay;
      }

      // Check IP-specific limits (for unauthenticated requests)
      const ipLimits = {};
      if (ip) {
        ipLimits.minute = Math.floor(limits.requestsPerMinute / 2);
        ipLimits.hour = Math.floor(limits.requestsPerHour / 2);
        ipLimits.day = Math.floor(limits.requestsPerDay / 2);
      }

      // Check endpoint-specific limits
      const endpointLimits = this.getEndpointLimits(endpoint);

      const results = {};

      // Check all limits
      if (userId) {
        const userKey = `user:${userId}`;
        results.user = await this.checkMultipleLimits(userKey, userLimits, options);
      }

      if (ip) {
        const ipKey = `ip:${ip}`;
        results.ip = await this.checkMultipleLimits(ipKey, ipLimits, options);
      }

      if (endpointLimits) {
        const endpointKey = `endpoint:${endpoint}`;
        results.endpoint = await this.checkMultipleLimits(endpointKey, endpointLimits, options);
      }

      // Determine overall result
      const allowed = Object.values(results).every(result => result.allowed);
      const resetTimes = Object.values(results)
        .filter(result => result.resetTime)
        .map(result => result.resetTime);

      return {
        allowed,
        results,
        resetTime: resetTimes.length > 0 ? Math.min(...resetTimes) : null,
        details: {
          userId,
          ip,
          endpoint,
          isPremium
        }
      };

    } catch (error) {
      logger.error('Error checking user rate limit:', error);
      return { allowed: true };
    }
  }

  /**
   * Get endpoint-specific limits
   * @param {string} endpoint - API endpoint
   * @returns {object|null} Endpoint limits
   */
  getEndpointLimits(endpoint) {
    const customLimits = this.config.customLimits;
    
    for (const [pattern, limits] of Object.entries(customLimits)) {
      if (this.matchEndpoint(endpoint, pattern)) {
        return limits;
      }
    }

    return null;
  }

  /**
   * Match endpoint against pattern
   * @param {string} endpoint - API endpoint
   * @param {string} pattern - Endpoint pattern
   * @returns {boolean} True if matches
   */
  matchEndpoint(endpoint, pattern) {
    // Simple glob matching
    const regex = new RegExp(
      '^' + pattern.replace(/\*/g, '.*').replace(/\?/g, '.') + '$'
    );
    return regex.test(endpoint);
  }

  /**
   * Check if request should bypass rate limiting
   * @param {string} key - Rate limit key
   * @param {object} options - Additional options
   * @returns {boolean} True if should bypass
   */
  shouldBypass(key, options) {
    // Check bypass keys
    if (this.config.bypassKeys.includes(key)) {
      return true;
    }

    // Check IP whitelist
    if (options.ip && this.config.ipWhitelist.includes(options.ip)) {
      return true;
    }

    // Check admin bypass
    if (options.isAdmin) {
      return true;
    }

    return false;
  }

  /**
   * Get current count for key and window
   * @param {string} key - Rate limit key
   * @param {number} window - Time window
   * @returns {number} Current count
   */
  getCurrentCount(key, window) {
    const now = Date.now();
    const windowId = Math.floor(now / window);
    const limitKey = `${key}:${windowId}`;
    
    const limitData = this.limits.get(limitKey);
    return limitData ? limitData.count : 0;
  }

  /**
   * Get reset time for key and window
   * @param {string} key - Rate limit key
   * @param {number} window - Time window
   * @returns {number} Reset time
   */
  getResetTime(key, window) {
    const now = Date.now();
    const windowId = Math.floor(now / window);
    const limitKey = `${key}:${windowId}`;
    
    const limitData = this.limits.get(limitKey);
    return limitData ? limitData.resetTime : (windowId + 1) * window;
  }

  /**
   * Get rate limit status
   * @param {string} key - Rate limit key
   * @returns {object} Rate limit status
   */
  getRateLimitStatus(key) {
    const status = {};
    
    for (const [windowName, windowSize] of Object.entries(this.config.windowSizes)) {
      const currentCount = this.getCurrentCount(key, windowSize);
      const resetTime = this.getResetTime(key, windowSize);
      
      const limit = this.config.defaultLimits[`requestsPer${windowName.charAt(0).toUpperCase() + windowName.slice(1)}`];
      
      status[windowName] = {
        limit,
        current: currentCount,
        remaining: Math.max(0, limit - currentCount),
        resetTime,
        resetIn: Math.max(0, resetTime - Date.now())
      };
    }

    return status;
  }

  /**
   * Reset rate limit for key
   * @param {string} key - Rate limit key
   * @param {string} window - Window to reset (optional)
   */
  async resetRateLimit(key, window = null) {
    try {
      if (window) {
        // Reset specific window
        const windowSize = this.config.windowSizes[window];
        if (windowSize) {
          const now = Date.now();
          const windowId = Math.floor(now / windowSize);
          const limitKey = `${key}:${windowId}`;
          
          this.limits.delete(limitKey);
          await this.saveLimit(limitKey, null);
        }
      } else {
        // Reset all windows for key
        const keysToDelete = [];
        
        for (const [limitKey, limitData] of this.limits.entries()) {
          if (limitKey.startsWith(key + ':')) {
            keysToDelete.push(limitKey);
          }
        }
        
        for (const limitKey of keysToDelete) {
          this.limits.delete(limitKey);
          await this.saveLimit(limitKey, null);
        }
      }

      logger.info(`Reset rate limit for key: ${key}${window ? ` (window: ${window})` : ''}`);

    } catch (error) {
      logger.error('Error resetting rate limit:', error);
    }
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    setInterval(() => {
      this.cleanupExpiredLimits();
    }, this.config.cleanupInterval);
  }

  /**
   * Clean up expired limits
   */
  cleanupExpiredLimits() {
    try {
      const now = Date.now();
      const keysToDelete = [];
      const windowsToClean = new Set();

      for (const [limitKey, limitData] of this.limits.entries()) {
        if (now > limitData.windowEnd + this.config.windowSizes.day) {
          keysToDelete.push(limitKey);
          
          // Track windows to clean
          const windowId = parseInt(limitKey.split(':')[1]);
          windowsToClean.add(windowId);
        }
      }

      // Delete expired limits
      for (const limitKey of keysToDelete) {
        this.limits.delete(limitKey);
      }

      // Clean window tracking
      for (const windowId of windowsToClean) {
        this.windows.delete(windowId);
      }

      // Check total key count
      if (this.limits.size > this.config.maxKeys) {
        this.trimOldestKeys();
      }

      if (keysToDelete.length > 0) {
        logger.debug(`Cleaned up ${keysToDelete.length} expired rate limit entries`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired limits:', error);
    }
  }

  /**
   * Trim oldest keys when limit is exceeded
   */
  trimOldestKeys() {
    try {
      const entries = Array.from(this.limits.entries());
      entries.sort((a, b) => (a[1].lastRequest || 0) - (b[1].lastRequest || 0));

      const keysToDelete = entries.slice(0, entries.length - this.config.maxKeys);
      
      for (const [limitKey] of keysToDelete) {
        this.limits.delete(limitKey);
      }

      logger.debug(`Trimmed ${keysToDelete.length} oldest rate limit entries`);

    } catch (error) {
      logger.error('Error trimming oldest keys:', error);
    }
  }

  /**
   * Save limit to database
   */
  async saveLimit(limitKey, limitData) {
    try {
      const jsonStore = getService('jsonStore');
      const limits = await jsonStore.read('rate_limits', {});
      
      if (limitData) {
        limits[limitKey] = limitData;
      } else {
        delete limits[limitKey];
      }
      
      await jsonStore.write('rate_limits', limits);
    } catch (error) {
      logger.error('Error saving rate limit:', error);
    }
  }

  /**
   * Get rate limit service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const windowStats = {};
    for (const [windowId, keys] of this.windows.entries()) {
      windowStats[windowId] = keys.size;
    }

    return {
      activeLimits: this.limits.size,
      activeWindows: this.windows.size,
      windowStats,
      config: this.config
    };
  }
}

module.exports = { RateLimitService };
