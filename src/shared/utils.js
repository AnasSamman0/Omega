/**
 * =============================================================================
 *  Utility Functions
 *  Common utility functions used throughout the application
 * =============================================================================
 */

"use strict";

const { EmbedBuilder } = require('discord.js');
const { COLORS, EMOJIS, TIME, ERROR_MESSAGES, SUCCESS_MESSAGES, PATTERNS } = require('./constants');
const { logger } = require('./logger');

/**
 * Format timestamp to readable string
 * @param {number} timestamp - Unix timestamp
 * @param {string} format - Format type
 * @returns {string} Formatted timestamp
 */
function formatTimestamp(timestamp, format = 'relative') {
  const date = new Date(timestamp);
  
  switch (format) {
    case 'relative':
      return `<t:${Math.floor(timestamp / 1000)}:R>`;
    case 'short':
      return `<t:${Math.floor(timestamp / 1000)}:D>`;
    case 'long':
      return `<t:${Math.floor(timestamp / 1000)}:F>`;
    case 'time':
      return `<t:${Math.floor(timestamp / 1000)}:t>`;
    default:
      return date.toISOString();
  }
}

/**
 * Format duration to human readable string
 * @param {number} milliseconds - Duration in milliseconds
 * @returns {string} Formatted duration
 */
function formatDuration(milliseconds) {
  if (milliseconds < TIME.SECOND) return 'Less than 1 second';
  
  const seconds = Math.floor(milliseconds / TIME.SECOND);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) return `${days}d ${hours % 24}h ${minutes % 60}m`;
  if (hours > 0) return `${hours}h ${minutes % 60}m`;
  if (minutes > 0) return `${minutes}m ${seconds % 60}s`;
  return `${seconds}s`;
}

/**
 * Parse duration string to milliseconds
 * @param {string} durationString - Duration string (e.g., "1h 30m", "2d", "45s")
 * @returns {number} Duration in milliseconds
 */
function parseDuration(durationString) {
  if (!durationString || typeof durationString !== 'string') {
    throw new Error('Invalid duration string');
  }
  
  const regex = /(\d+)([smhdwy])/g;
  let totalMs = 0;
  let match;
  
  while ((match = regex.exec(durationString)) !== null) {
    const value = parseInt(match[1]);
    const unit = match[2];
    
    switch (unit) {
      case 's': totalMs += value * TIME.SECOND; break;
      case 'm': totalMs += value * TIME.MINUTE; break;
      case 'h': totalMs += value * TIME.HOUR; break;
      case 'd': totalMs += value * TIME.DAY; break;
      case 'w': totalMs += value * TIME.WEEK; break;
      case 'y': totalMs += value * TIME.YEAR; break;
    }
  }
  
  return totalMs;
}

/**
 * Create a Discord embed with consistent styling
 * @param {object} options - Embed options
 * @returns {EmbedBuilder} Discord embed
 */
function buildEmbed(options = {}) {
  const embed = new EmbedBuilder();
  
  // Set color
  if (options.color !== undefined) {
    embed.setColor(options.color);
  } else if (options.type) {
    switch (options.type) {
      case 'success': embed.setColor(COLORS.SUCCESS); break;
      case 'error': embed.setColor(COLORS.DANGER); break;
      case 'warning': embed.setColor(COLORS.WARNING); break;
      case 'info': embed.setColor(COLORS.INFO); break;
      default: embed.setColor(COLORS.PRIMARY);
    }
  } else {
    embed.setColor(COLORS.PRIMARY);
  }
  
  // Set title
  if (options.title) {
    embed.setTitle(options.title);
  }
  
  // Set description
  if (options.description) {
    embed.setDescription(options.description);
  }
  
  // Set fields
  if (options.fields && Array.isArray(options.fields)) {
    embed.addFields(options.fields);
  }
  
  // Set footer
  if (options.footer) {
    embed.setFooter(options.footer);
  }
  
  // Set timestamp
  if (options.timestamp) {
    embed.setTimestamp();
  }
  
  // Set thumbnail
  if (options.thumbnail) {
    embed.setThumbnail(options.thumbnail);
  }
  
  // Set image
  if (options.image) {
    embed.setImage(options.image);
  }
  
  // Set author
  if (options.author) {
    embed.setAuthor(options.author);
  }
  
  // Set URL
  if (options.url) {
    embed.setURL(options.url);
  }
  
  return embed;
}

/**
 * Sanitize string for Discord embed
 * @param {string} text - Text to sanitize
 * @param {number} maxLength - Maximum length
 * @returns {string} Sanitized text
 */
function sanitizeForEmbed(text, maxLength = 1024) {
  if (!text || typeof text !== 'string') return '';
  
  // Discord markdown sanitization
  let sanitized = text
    .replace(/`/g, '\\`')
    .replace(/\*/g, '\\*')
    .replace(/_/g, '\\_')
    .replace(/~/g, '\\~')
    .replace(/\|/g, '\\|')
    .replace(/>/g, '\\>');
  
  // Truncate if too long
  if (sanitized.length > maxLength) {
    sanitized = sanitized.substring(0, maxLength - 3) + '...';
  }
  
  return sanitized;
}

/**
 * Extract user ID from mention
 * @param {string} mention - Discord mention
 * @returns {string|null} User ID or null
 */
function extractUserId(mention) {
  if (!mention || typeof mention !== 'string') return null;
  
  const match = mention.match(PATTERNS.MENTION);
  return match ? match[1] : null;
}

/**
 * Extract channel ID from mention
 * @param {string} mention - Discord channel mention
 * @returns {string|null} Channel ID or null
 */
function extractChannelId(mention) {
  if (!mention || typeof mention !== 'string') return null;
  
  const match = mention.match(PATTERNS.CHANNEL_MENTION);
  return match ? match[1] : null;
}

/**
 * Extract role ID from mention
 * @param {string} mention - Discord role mention
 * @returns {string|null} Role ID or null
 */
function extractRoleId(mention) {
  if (!mention || typeof mention !== 'string') return null;
  
  const match = mention.match(PATTERNS.ROLE_MENTION);
  return match ? match[1] : null;
}

/**
 * Validate Discord ID
 * @param {string} id - Discord ID
 * @returns {boolean} True if valid
 */
function isValidDiscordId(id) {
  return PATTERNS.DISCORD_ID.test(id);
}

/**
 * Validate URL
 * @param {string} url - URL to validate
 * @returns {boolean} True if valid
 */
function isValidUrl(url) {
  return PATTERNS.URL.test(url);
}

/**
 * Validate email
 * @param {string} email - Email to validate
 * @returns {boolean} True if valid
 */
function isValidEmail(email) {
  return PATTERNS.EMAIL.test(email);
}

/**
 * Generate random string
 * @param {number} length - String length
 * @param {string} charset - Character set
 * @returns {string} Random string
 */
function randomString(length = 8, charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
  let result = '';
  for (let i = 0; i < length; i++) {
    result += charset.charAt(Math.floor(Math.random() * charset.length));
  }
  return result;
}

/**
 * Generate random number
 * @param {number} min - Minimum value
 * @param {number} max - Maximum value
 * @returns {number} Random number
 */
function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/**
 * Sleep for specified duration
 * @param {number} ms - Milliseconds to sleep
 * @returns {Promise} Sleep promise
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Retry function with exponential backoff
 * @param {Function} fn - Function to retry
 * @param {number} maxRetries - Maximum retry attempts
 * @param {number} baseDelay - Base delay in milliseconds
 * @returns {Promise} Function result
 */
async function retry(fn, maxRetries = 3, baseDelay = 1000) {
  let lastError;
  
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      
      if (attempt === maxRetries) {
        throw error;
      }
      
      const delay = baseDelay * Math.pow(2, attempt - 1);
      await sleep(delay);
    }
  }
  
  throw lastError;
}

/**
 * Deep clone object
 * @param {*} obj - Object to clone
 * @returns {*} Cloned object
 */
function deepClone(obj) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return new Date(obj.getTime());
  if (obj instanceof Array) return obj.map(item => deepClone(item));
  if (typeof obj === 'object') {
    const cloned = {};
    for (const key in obj) {
      if (obj.hasOwnProperty(key)) {
        cloned[key] = deepClone(obj[key]);
      }
    }
    return cloned;
  }
}

/**
 * Debounce function
 * @param {Function} func - Function to debounce
 * @param {number} delay - Delay in milliseconds
 * @returns {Function} Debounced function
 */
function debounce(func, delay) {
  let timeoutId;
  return function (...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func.apply(this, args), delay);
  };
}

/**
 * Throttle function
 * @param {Function} func - Function to throttle
 * @param {number} limit - Time limit in milliseconds
 * @returns {Function} Throttled function
 */
function throttle(func, limit) {
  let inThrottle;
  return function (...args) {
    if (!inThrottle) {
      func.apply(this, args);
      inThrottle = true;
      setTimeout(() => inThrottle = false, limit);
    }
  };
}

/**
 * Format number with commas
 * @param {number} num - Number to format
 * @returns {string} Formatted number
 */
function formatNumber(num) {
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * Truncate string with ellipsis
 * @param {string} str - String to truncate
 * @param {number} maxLength - Maximum length
 * @returns {string} Truncated string
 */
function truncate(str, maxLength) {
  if (!str || str.length <= maxLength) return str;
  return str.substring(0, maxLength - 3) + '...';
}

/**
 * Capitalize first letter of each word
 * @param {string} str - String to capitalize
 * @returns {string} Capitalized string
 */
function capitalize(str) {
  if (!str || typeof str !== 'string') return '';
  return str.replace(/\w\S*/g, txt => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase());
}

/**
 * Generate pagination embed
 * @param {Array} items - Items to paginate
 * @param {number} page - Current page
 * @param {number} itemsPerPage - Items per page
 * @param {object} options - Additional options
 * @returns {object} Pagination data
 */
function paginate(items, page = 1, itemsPerPage = 10, options = {}) {
  const maxPage = Math.ceil(items.length / itemsPerPage);
  const currentPage = Math.max(1, Math.min(page, maxPage));
  const startIndex = (currentPage - 1) * itemsPerPage;
  const endIndex = startIndex + itemsPerPage;
  const pageItems = items.slice(startIndex, endIndex);
  
  return {
    items: pageItems,
    currentPage,
    maxPage,
    startIndex,
    endIndex,
    total: items.length,
    hasNext: currentPage < maxPage,
    hasPrev: currentPage > 1,
    ...options
  };
}

module.exports = {
  formatTimestamp,
  formatDuration,
  parseDuration,
  buildEmbed,
  sanitizeForEmbed,
  extractUserId,
  extractChannelId,
  extractRoleId,
  isValidDiscordId,
  isValidUrl,
  isValidEmail,
  randomString,
  randomInt,
  sleep,
  retry,
  deepClone,
  debounce,
  throttle,
  formatNumber,
  truncate,
  capitalize,
  paginate
};
