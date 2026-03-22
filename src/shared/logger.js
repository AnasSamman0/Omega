/**
 * =============================================================================
 *  Professional Logging System
 *  Provides structured logging with multiple levels and outputs
 * =============================================================================
 */

"use strict";

const fs = require('fs').promises;
const path = require('path');

class Logger {
  constructor(config = {}) {
    this.config = {
      level: config.level || 'info',
      file: config.file || null,
      console: config.console !== false,
      timestamp: config.timestamp !== false,
      colors: config.colors !== false,
      ...config
    };
    
    this.levels = {
      error: 0,
      warn: 1,
      info: 2,
      debug: 3,
      trace: 4
    };
    
    this.colors = {
      error: '\x1b[31m',    // Red
      warn: '\x1b[33m',     // Yellow
      info: '\x1b[36m',     // Cyan
      debug: '\x1b[35m',    // Magenta
      trace: '\x1b[37m',    // White
      reset: '\x1b[0m'      // Reset
    };
  }

  /**
   * Check if a level should be logged
   * @param {string} level - Log level
   * @returns {boolean} True if should log
   */
  shouldLog(level) {
    return this.levels[level] <= this.levels[this.config.level];
  }

  /**
   * Format log message
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {*} meta - Additional metadata
   * @returns {string} Formatted message
   */
  formatMessage(level, message, meta = null) {
    const timestamp = this.config.timestamp ? new Date().toISOString() : '';
    const color = this.config.colors ? this.colors[level] : '';
    const reset = this.config.colors ? this.colors.reset : '';
    
    let formatted = '';
    
    if (timestamp) {
      formatted += `[${timestamp}] `;
    }
    
    formatted += `${color}[${level.toUpperCase()}]${reset} ${message}`;
    
    if (meta) {
      const metaStr = typeof meta === 'object' ? JSON.stringify(meta, null, 2) : String(meta);
      formatted += `\n${metaStr}`;
    }
    
    return formatted;
  }

  /**
   * Write log to file
   * @param {string} message - Formatted message
   */
  async writeToFile(message) {
    if (!this.config.file) return;
    
    try {
      await fs.appendFile(this.config.file, message + '\n');
    } catch (error) {
      console.error('Failed to write to log file:', error);
    }
  }

  /**
   * Log a message
   * @param {string} level - Log level
   * @param {string} message - Log message
   * @param {*} meta - Additional metadata
   */
  async log(level, message, meta = null) {
    if (!this.shouldLog(level)) return;
    
    const formattedMessage = this.formatMessage(level, message, meta);
    
    // Console output
    if (this.config.console) {
      console.log(formattedMessage);
    }
    
    // File output
    if (this.config.file) {
      await this.writeToFile(formattedMessage);
    }
  }

  /**
   * Error level log
   * @param {string} message - Log message
   * @param {*} meta - Additional metadata
   */
  async error(message, meta = null) {
    await this.log('error', message, meta);
  }

  /**
   * Warning level log
   * @param {string} message - Log message
   * @param {*} meta - Additional metadata
   */
  async warn(message, meta = null) {
    await this.log('warn', message, meta);
  }

  /**
   * Info level log
   * @param {string} message - Log message
   * @param {*} meta - Additional metadata
   */
  async info(message, meta = null) {
    await this.log('info', message, meta);
  }

  /**
   * Debug level log
   * @param {string} message - Log message
   * @param {*} meta - Additional metadata
   */
  async debug(message, meta = null) {
    await this.log('debug', message, meta);
  }

  /**
   * Trace level log
   * @param {string} message - Log message
   * @param {*} meta - Additional metadata
   */
  async trace(message, meta = null) {
    await this.log('trace', message, meta);
  }

  /**
   * Create child logger with additional context
   * @param {object} context - Additional context
   * @returns {Logger} Child logger
   */
  child(context) {
    const childLogger = new Logger(this.config);
    childLogger.context = { ...this.context, ...context };
    return childLogger;
  }
}

// Default logger instance
const logger = new Logger({
  level: process.env.LOG_LEVEL || 'info',
  file: process.env.LOG_FILE ? path.join(process.cwd(), process.env.LOG_FILE) : null,
  console: true,
  timestamp: true,
  colors: true
});

module.exports = { Logger, logger };
