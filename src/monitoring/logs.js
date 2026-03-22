/**
 * =============================================================================
 *  Log Aggregator
 *  Log collection, aggregation, and analysis
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class LogAggregator {
  constructor() {
    this.logs = new Map(); // logId -> log entry
    this.aggregates = new Map(); // aggregateId -> aggregate data
    this.parsers = new Map(); // parserId -> log parser
    this.filters = new Map(); // filterId -> log filter
    this.config = {
      enabled: true,
      maxLogs: 10000,
      retentionPeriod: 86400000, // 24 hours
      aggregationInterval: 300000, // 5 minutes
      batchSize: 100,
      compressionEnabled: true,
      indexingEnabled: true
    };
  }

  /**
   * Initialize log aggregator
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load logs
      await this.loadLogs();
      
      // Load aggregates
      await this.loadAggregates();
      
      // Load parsers
      await this.loadParsers();
      
      // Load filters
      await this.loadFilters();
      
      // Register default parsers
      this.registerDefaultParsers();
      
      // Register default filters
      this.registerDefaultFilters();
      
      // Setup log collection
      this.setupLogCollection();
      
      // Start aggregation intervals
      this.startAggregationIntervals();
      
      logger.info('Log aggregator initialized');
    } catch (error) {
      logger.error('Failed to initialize log aggregator:', error);
      throw error;
    }
  }

  /**
   * Load log configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('log_aggregator_config', {
        enabled: true,
        maxLogs: 10000,
        retentionPeriod: 86400000,
        aggregationInterval: 300000,
        batchSize: 100,
        compressionEnabled: true,
        indexingEnabled: true,
        features: {
          collection: true,
          aggregation: true,
          parsing: true,
          filtering: true,
          indexing: true,
          compression: true
        },
        sources: {
          application: true,
          system: true,
          database: true,
          external: true,
          security: true
        },
        levels: {
          error: true,
          warn: true,
          info: true,
          debug: false,
          trace: false
        },
        formats: {
          json: true,
          text: true,
          structured: true,
          custom: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Log aggregator configuration loaded');
    } catch (error) {
      logger.error('Error loading log aggregator configuration:', error);
    }
  }

  /**
   * Load logs
   */
  async loadLogs() {
    try {
      const jsonStore = getService('jsonStore');
      const logs = await jsonStore.read('log_aggregator_logs', {});
      
      for (const [logId, logData] of Object.entries(logs)) {
        this.logs.set(logId, logData);
      }
      
      logger.debug(`Loaded ${this.logs.size} logs`);
    } catch (error) {
      logger.error('Error loading logs:', error);
    }
  }

  /**
   * Load aggregates
   */
  async loadAggregates() {
    try {
      const jsonStore = getService('jsonStore');
      const aggregates = await jsonStore.read('log_aggregates', {});
      
      for (const [aggregateId, aggregateData] of Object.entries(aggregates)) {
        this.aggregates.set(aggregateId, aggregateData);
      }
      
      logger.debug(`Loaded ${this.aggregates.size} log aggregates`);
    } catch (error) {
      logger.error('Error loading log aggregates:', error);
    }
  }

  /**
   * Load parsers
   */
  async loadParsers() {
    try {
      const jsonStore = getService('jsonStore');
      const parsers = await jsonStore.read('log_parsers', {});
      
      for (const [parserId, parserData] of Object.entries(parsers)) {
        this.parsers.set(parserId, parserData);
      }
      
      logger.debug(`Loaded ${this.parsers.size} log parsers`);
    } catch (error) {
      logger.error('Error loading log parsers:', error);
    }
  }

  /**
   * Load filters
   */
  async loadFilters() {
    try {
      const jsonStore = getService('jsonStore');
      const filters = await jsonStore.read('log_filters', {});
      
      for (const [filterId, filterData] of Object.entries(filters)) {
        this.filters.set(filterId, filterData);
      }
      
      logger.debug(`Loaded ${this.filters.size} log filters`);
    } catch (error) {
      logger.error('Error loading log filters:', error);
    }
  }

  /**
   * Register default parsers
   */
  registerDefaultParsers() {
    // JSON log parser
    this.registerParser('json', {
      name: 'JSON Log Parser',
      description: 'Parse JSON formatted log entries',
      enabled: true,
      pattern: /^{.*}$/,
      parse: this.parseJsonLog.bind(this)
    });

    // Text log parser
    this.registerParser('text', {
      name: 'Text Log Parser',
      description: 'Parse plain text log entries',
      enabled: true,
      pattern: /.*/,
      parse: this.parseTextLog.bind(this)
    });

    // Structured log parser
    this.registerParser('structured', {
      name: 'Structured Log Parser',
      description: 'Parse structured log entries with key=value format',
      enabled: true,
      pattern: /\w+=\w+/,
      parse: this.parseStructuredLog.bind(this)
    });

    // Error log parser
    this.registerParser('error', {
      name: 'Error Log Parser',
      description: 'Parse error log entries with stack traces',
      enabled: true,
      pattern: /error|exception|stack/i,
      parse: this.parseErrorLog.bind(this)
    });

    // Access log parser
    this.registerParser('access', {
      name: 'Access Log Parser',
      description: 'Parse web server access log entries',
      enabled: true,
      pattern: /\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/,
      parse: this.parseAccessLog.bind(this)
    });

    logger.debug('Registered default log parsers');
  }

  /**
   * Register default filters
   */
  registerDefaultFilters() {
    // Error filter
    this.registerFilter('error', {
      name: 'Error Filter',
      description: 'Filter error level logs',
      enabled: true,
      condition: 'level === "error" || level === "fatal"',
      apply: this.applyLevelFilter.bind(this)
    });

    // Warning filter
    this.registerFilter('warning', {
      name: 'Warning Filter',
      description: 'Filter warning level logs',
      enabled: true,
      condition: 'level === "warn" || level === "warning"',
      apply: this.applyLevelFilter.bind(this)
    });

    // Application filter
    this.registerFilter('application', {
      name: 'Application Filter',
      description: 'Filter application logs',
      enabled: true,
      condition: 'source === "application"',
      apply: this.applySourceFilter.bind(this)
    });

    // System filter
    this.registerFilter('system', {
      name: 'System Filter',
      description: 'Filter system logs',
      enabled: true,
      condition: 'source === "system"',
      apply: this.applySourceFilter.bind(this)
    });

    // Time range filter
    this.registerFilter('time_range', {
      name: 'Time Range Filter',
      description: 'Filter logs by time range',
      enabled: true,
      condition: 'timestamp >= from && timestamp <= to',
      apply: this.applyTimeRangeFilter.bind(this)
    });

    logger.debug('Registered default log filters');
  }

  /**
   * Register log parser
   * @param {string} parserId - Parser ID
   * @param {object} config - Parser configuration
   */
  registerParser(parserId, config) {
    try {
      const parser = {
        id: parserId,
        name: config.name,
        description: config.description,
        enabled: config.enabled !== false,
        pattern: config.pattern,
        parse: config.parse,
        created: Date.now
      };

      this.parsers.set(parserId, parser);
      logger.info(`Registered log parser: ${parserId}`);

    } catch (error) {
      logger.error('Error registering log parser:', error);
    }
  }

  /**
   * Register log filter
   * @param {string} filterId - Filter ID
   * @param {object} config - Filter configuration
   */
  registerFilter(filterId, config) {
    try {
      const filter = {
        id: filterId,
        name: config.name,
        description: config.description,
        enabled: config.enabled !== false,
        condition: config.condition,
        apply: config.apply,
        created: Date.now
      };

      this.filters.set(filterId, filter);
      logger.info(`Registered log filter: ${filterId}`);

    } catch (error) {
      logger.error('Error registering log filter:', error);
    }
  }

  /**
   * Setup log collection
   */
  setupLogCollection() {
    // Override console methods to capture logs
    if (this.config.enabled) {
      this.setupConsoleCapture();
      this.setupFileCapture();
      this.setupSystemCapture();
    }
  }

  /**
   * Setup console capture
   */
  setupConsoleCapture() {
    // Capture console.log, console.error, etc.
    const originalConsole = {
      log: console.log,
      error: console.error,
      warn: console.warn,
      info: console.info,
      debug: console.debug
    };

    console.log = (...args) => {
      this.collectLog('info', args);
      originalConsole.log(...args);
    };

    console.error = (...args) => {
      this.collectLog('error', args);
      originalConsole.error(...args);
    };

    console.warn = (...args) => {
      this.collectLog('warn', args);
      originalConsole.warn(...args);
    };

    console.info = (...args) => {
      this.collectLog('info', args);
      originalConsole.info(...args);
    };

    console.debug = (...args) => {
      this.collectLog('debug', args);
      originalConsole.debug(...args);
    };
  }

  /**
   * Setup file capture
   */
  setupFileCapture() {
    // This would setup file log capture
    // In a real implementation, this would monitor log files
  }

  /**
   * Setup system capture
   */
  setupSystemCapture() {
    // This would setup system log capture
    // In a real implementation, this would monitor system logs
  }

  /**
   * Collect log
   * @param {string} level - Log level
   * @param {Array} args - Log arguments
   */
  collectLog(level, args) {
    try {
      const logId = this.generateLogId();
      const timestamp = Date.now();
      
      // Format log message
      const message = args.map(arg => 
        typeof arg === 'object' ? JSON.stringify(arg) : String(arg)
      ).join(' ');

      // Parse log entry
      const parsed = this.parseLogEntry(message);

      // Create log entry
      const log = {
        id: logId,
        level,
        message,
        timestamp,
        source: this.detectLogSource(message),
        parsed,
        raw: args,
        tags: this.extractTags(parsed),
        metadata: this.extractMetadata(parsed)
      };

      // Apply filters
      if (this.applyFilters(log)) {
        this.logs.set(logId, log);

        // Limit logs storage
        if (this.logs.size > this.config.maxLogs) {
          const oldestKey = this.logs.keys().next().value;
          this.logs.delete(oldestKey);
        }
      }

    } catch (error) {
      logger.error('Error collecting log:', error);
    }
  }

  /**
   * Parse log entry
   * @param {string} message - Log message
   * @returns {object} Parsed log data
   */
  parseLogEntry(message) {
    try {
      // Try JSON parsing first
      if (message.startsWith('{') && message.endsWith('}')) {
        const parser = this.parsers.get('json');
        if (parser && parser.enabled && parser.pattern.test(message)) {
          return parser.parse(message);
        }
      }

      // Try structured parsing
      if (message.includes('=') && message.includes(' ')) {
        const parser = this.parsers.get('structured');
        if (parser && parser.enabled && parser.pattern.test(message)) {
          return parser.parse(message);
        }
      }

      // Try error parsing
      if (/error|exception|stack/i.test(message)) {
        const parser = this.parsers.get('error');
        if (parser && parser.enabled && parser.pattern.test(message)) {
          return parser.parse(message);
        }
      }

      // Try access log parsing
      if (/\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/.test(message)) {
        const parser = this.parsers.get('access');
        if (parser && parser.enabled && parser.pattern.test(message)) {
          return parser.parse(message);
        }
      }

      // Default to text parsing
      const parser = this.parsers.get('text');
      if (parser && parser.enabled) {
        return parser.parse(message);
      }

      return {
        message,
        timestamp: Date.now(),
        level: 'info'
      };

    } catch (error) {
      logger.error('Error parsing log entry:', error);
      return {
        message,
        timestamp: Date.now(),
        level: 'info',
        parseError: error.message
      };
    }
  }

  /**
   * Detect log source
   * @param {string} message - Log message
   * @returns {string} Log source
   */
  detectLogSource(message) {
    if (message.includes('database') || message.includes('sql')) {
      return 'database';
    } else if (message.includes('discord') || message.includes('api')) {
      return 'external';
    } else if (message.includes('system') || message.includes('process')) {
      return 'system';
    } else if (message.includes('error') || message.includes('exception')) {
      return 'application';
    }
    return 'application';
  }

  /**
   * Extract tags from parsed log
   * @param {object} parsed - Parsed log data
   * @returns {Array} Array of tags
   */
  extractTags(parsed) {
    const tags = [];

    if (parsed.level) {
      tags.push(parsed.level.toLowerCase());
    }

    if (parsed.source) {
      tags.push(parsed.source.toLowerCase());
    }

    if (parsed.component) {
      tags.push(parsed.component.toLowerCase());
    }

    if (parsed.module) {
      tags.push(parsed.module.toLowerCase());
    }

    if (parsed.user) {
      tags.push('user');
    }

    if (parsed.error || parsed.exception) {
      tags.push('error');
    }

    return tags;
  }

  /**
   * Extract metadata from parsed log
   * @param {object} parsed - Parsed log data
   * @returns {object} Metadata object
   */
  extractMetadata(parsed) {
    const metadata = {};

    if (parsed.timestamp) {
      metadata.timestamp = parsed.timestamp;
    }

    if (parsed.level) {
      metadata.level = parsed.level;
    }

    if (parsed.source) {
      metadata.source = parsed.source;
    }

    if (parsed.component) {
      metadata.component = parsed.component;
    }

    if (parsed.module) {
      metadata.module = parsed.module;
    }

    if (parsed.user) {
      metadata.user = parsed.user;
    }

    if (parsed.session) {
      metadata.session = parsed.session;
    }

    if (parsed.request) {
      metadata.request = parsed.request;
    }

    return metadata;
  }

  /**
   * Apply filters to log
   * @param {object} log - Log entry
   * @returns {boolean} True if log passes filters
   */
  applyFilters(log) {
    try {
      // Check if log level is enabled
      if (!this.config.levels[log.level]) {
        return false;
      }

      // Apply registered filters
      for (const [filterId, filter] of this.filters.entries()) {
        if (filter.enabled && !filter.apply(log, filter.condition)) {
          return false;
        }
      }

      return true;

    } catch (error) {
      logger.error('Error applying filters:', error);
      return true; // Allow log if filter check fails
    }
  }

  /**
   * Apply level filter
   * @param {object} log - Log entry
   * @param {string} condition - Filter condition
   * @returns {boolean} True if log passes filter
   */
  applyLevelFilter(log, condition) {
    try {
      // Simple level filter evaluation
      if (condition.includes('level')) {
        const expectedLevel = condition.match(/level === "([^"]+)"/)?.[1];
        if (expectedLevel && log.level !== expectedLevel) {
          return false;
        }
      }
      return true;

    } catch (error) {
      logger.error('Error applying level filter:', error);
      return true;
    }
  }

  /**
   * Apply source filter
   * @param {object} log - Log entry
   * @param {string} condition - Filter condition
   * @returns {boolean} True if log passes filter
   */
  applySourceFilter(log, condition) {
    try {
      // Simple source filter evaluation
      if (condition.includes('source')) {
        const expectedSource = condition.match(/source === "([^"]+)"/)?.[1];
        if (expectedSource && log.source !== expectedSource) {
          return false;
        }
      }
      return true;

    } catch (error) {
      logger.error('Error applying source filter:', error);
      return true;
    }
  }

  /**
   * Apply time range filter
   * @param {object} log - Log entry
   * @param {string} condition - Filter condition
   * @returns {boolean} True if log passes filter
   */
  applyTimeRangeFilter(log, condition) {
    try {
      // This would apply time range filtering
      // In a real implementation, this would evaluate the time range condition
      return true;

    } catch (error) {
      logger.error('Error applying time range filter:', error);
      return true;
    }
  }

  // Parser implementations

  /**
   * Parse JSON log
   * @param {string} message - Log message
   * @returns {object} Parsed log data
   */
  parseJsonLog(message) {
    try {
      return JSON.parse(message);
    } catch (error) {
      return {
        message,
        parseError: error.message
      };
    }
  }

  /**
   * Parse text log
   * @param {string} message - Log message
   * @returns {object} Parsed log data
   */
  parseTextLog(message) {
    return {
      message,
      timestamp: Date.now(),
      level: 'info'
    };
  }

  /**
   * Parse structured log
   * @param {string} message - Log message
   * @returns {object} Parsed log data
   */
  parseStructuredLog(message) {
    try {
      const parts = message.split(' ');
      const structured = {};

      for (const part of parts) {
        if (part.includes('=')) {
          const [key, value] = part.split('=', 2);
          structured[key] = value;
        }
      }

      return {
        ...structured,
        message,
        timestamp: structured.timestamp ? new Date(structured.timestamp).getTime() : Date.now(),
        level: structured.level || 'info'
      };

    } catch (error) {
      return {
        message,
        parseError: error.message
      };
    }
  }

  /**
   * Parse error log
   * @param {string} message - Log message
   * @returns {object} Parsed log data
   */
  parseErrorLog(message) {
    try {
      const lines = message.split('\n');
      const firstLine = lines[0];
      
      return {
        message: firstLine,
        stackTrace: lines.slice(1),
        timestamp: Date.now(),
        level: 'error',
        error: true
      };

    } catch (error) {
      return {
        message,
        parseError: error.message
      };
    }
  }

  /**
   * Parse access log
   * @param {string} message - Log message
   * @returns {object} Parsed log data
   */
  parseAccessLog(message) {
    try {
      // Parse common access log format
      const parts = message.split(' ');
      
      if (parts.length >= 7) {
        return {
          ip: parts[0],
          timestamp: parts[3] + ' ' + parts[4],
          method: parts[5],
          url: parts[6],
          status: parts[8],
          size: parts[9],
          message,
          level: 'info'
        };
      }

      return {
        message,
        timestamp: Date.now(),
        level: 'info'
      };

    } catch (error) {
      return {
        message,
        parseError: error.message
      };
    }
  }

  /**
   * Start aggregation intervals
   */
  startAggregationIntervals() {
    // Aggregate logs every 5 minutes
    setInterval(() => {
      this.aggregateLogs();
    }, this.config.aggregationInterval);

    // Clean up old data every hour
    setInterval(() => {
      this.cleanupOldData();
    }, 60 * 60 * 1000);
  }

  /**
   * Aggregate logs
   */
  aggregateLogs() {
    try {
      const now = Date.now();
      const timeWindow = this.config.aggregationInterval;

      // Get logs within time window
      const recentLogs = Array.from(this.logs.values())
        .filter(log => now - log.timestamp < timeWindow);

      if (recentLogs.length === 0) {
        return;
      }

      // Create aggregates
      const aggregates = this.createLogAggregates(recentLogs);

      // Store aggregates
      for (const [key, aggregate] of Object.entries(aggregates)) {
        const aggregateId = this.generateAggregateId();
        this.aggregates.set(aggregateId, {
          id: aggregateId,
          key,
          ...aggregate,
          timestamp: now,
          window: timeWindow
        });
      }

      logger.debug(`Aggregated ${recentLogs.length} logs into ${Object.keys(aggregates).length} aggregates`);

    } catch (error) {
      logger.error('Error aggregating logs:', error);
    }
  }

  /**
   * Create log aggregates
   * @param {Array} logs - Array of logs
   * @returns {object} Aggregated data
   */
  createLogAggregates(logs) {
    const aggregates = {};

    // Count by level
    const levelCounts = {};
    logs.forEach(log => {
      levelCounts[log.level] = (levelCounts[log.level] || 0) + 1;
    });

    aggregates.levels = levelCounts;

    // Count by source
    const sourceCounts = {};
    logs.forEach(log => {
      sourceCounts[log.source] = (sourceCounts[log.source] || 0) + 1;
    });

    aggregates.sources = sourceCounts;

    // Count by tags
    const tagCounts = {};
    logs.forEach(log => {
      log.tags.forEach(tag => {
        tagCounts[tag] = (tagCounts[tag] || 0) + 1;
      });
    });

    aggregates.tags = tagCounts;

    // Error rate
    const errorCount = levelCounts.error || 0;
    const totalCount = logs.length;
    aggregates.errorRate = totalCount > 0 ? (errorCount / totalCount) * 100 : 0;

    // Top errors
    const errorLogs = logs.filter(log => log.level === 'error');
    const errorMessages = errorLogs.map(log => log.message);
    const topErrors = this.getTopItems(errorMessages, 5);
    aggregates.topErrors = topErrors;

    // Log rate
    aggregates.logRate = logs.length / (this.config.aggregationInterval / 1000); // logs per second

    return aggregates;
  }

  /**
   * Get top items
   * @param {Array} items - Array of items
   * @param {number} limit - Limit number of items
   * @returns {Array} Top items
   */
  getTopItems(items, limit) {
    const counts = {};
    
    items.forEach(item => {
      counts[item] = (counts[item] || 0) + 1;
    });

    return Object.entries(counts)
      .sort(([,a], [,b]) => b - a)
      .slice(0, limit)
      .map(([item, count]) => ({ item, count }));
  }

  /**
   * Cleanup old data
   */
  cleanupOldData() {
    try {
      const cutoffTime = Date.now() - this.config.retentionPeriod;

      // Clean up old logs
      const oldLogs = Array.from(this.logs.entries())
        .filter(([id, log]) => log.timestamp < cutoffTime);
      
      for (const [logId] of oldLogs) {
        this.logs.delete(logId);
      }

      // Clean up old aggregates
      const oldAggregates = Array.from(this.aggregates.entries())
        .filter(([id, aggregate]) => aggregate.timestamp < cutoffTime);
      
      for (const [aggregateId] of oldAggregates) {
        this.aggregates.delete(aggregateId);
      }

      if (oldLogs.length > 0 || oldAggregates.length > 0) {
        logger.debug(`Cleaned up ${oldLogs.length} old logs and ${oldAggregates.length} old aggregates`);
      }

    } catch (error) {
      logger.error('Error cleaning up old log data:', error);
    }
  }

  /**
   * Generate log ID
   * @returns {string} Log ID
   */
  generateLogId() {
    return `log_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate aggregate ID
   * @returns {string} Aggregate ID
   */
  generateAggregateId() {
    return `agg_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Get logs
   * @param {object} filters - Log filters
   * @returns {Array} Array of logs
   */
  getLogs(filters = {}) {
    let logs = Array.from(this.logs.values());

    // Apply filters
    if (filters.level) {
      logs = logs.filter(log => log.level === filters.level);
    }

    if (filters.source) {
      logs = logs.filter(log => log.source === filters.source);
    }

    if (filters.tags) {
      logs = logs.filter(log => 
        filters.tags.some(tag => log.tags.includes(tag))
      );
    }

    if (filters.timeFrom) {
      logs = logs.filter(log => log.timestamp >= filters.timeFrom);
    }

    if (filters.timeTo) {
      logs = logs.filter(log => log.timestamp <= filters.timeTo);
    }

    // Sort by timestamp (newest first)
    logs.sort((a, b) => b.timestamp - a.timestamp);

    // Limit results
    if (filters.limit) {
      logs = logs.slice(0, filters.limit);
    }

    return logs;
  }

  /**
   * Get log aggregates
   * @param {object} filters - Aggregate filters
   * @returns {Array} Array of aggregates
   */
  getLogAggregates(filters = {}) {
    let aggregates = Array.from(this.aggregates.values());

    // Apply filters
    if (filters.timeFrom) {
      aggregates = aggregates.filter(agg => agg.timestamp >= filters.timeFrom);
    }

    if (filters.timeTo) {
      aggregates = aggregates.filter(agg => agg.timestamp <= filters.timeTo);
    }

    // Sort by timestamp (newest first)
    aggregates.sort((a, b) => b.timestamp - a.timestamp);

    // Limit results
    if (filters.limit) {
      aggregates = aggregates.slice(0, filters.limit);
    }

    return aggregates;
  }

  /**
   * Search logs
   * @param {string} query - Search query
   * @param {object} options - Search options
   * @returns {Array} Search results
   */
  searchLogs(query, options = {}) {
    try {
      const logs = this.getLogs(options);
      const queryLower = query.toLowerCase();

      const results = logs.filter(log => 
        log.message.toLowerCase().includes(queryLower) ||
        log.tags.some(tag => tag.toLowerCase().includes(queryLower))
      );

      return results;

    } catch (error) {
      logger.error('Error searching logs:', error);
      return [];
    }
  }

  /**
   * Get log statistics
   * @returns {object} Log statistics
   */
  getLogStatistics() {
    const logs = Array.from(this.logs.values());
    const aggregates = Array.from(this.aggregates.values());

    const levelCounts = {};
    logs.forEach(log => {
      levelCounts[log.level] = (levelCounts[log.level] || 0) + 1;
    });

    const sourceCounts = {};
    logs.forEach(log => {
      sourceCounts[log.source] = (sourceCounts[log.source] || 0) + 1;
    });

    return {
      totalLogs: logs.length,
      totalAggregates: aggregates.length,
      levelCounts,
      sourceCounts,
      config: this.config
    };
  }

  /**
   * Get log aggregator statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalLogs: this.logs.size,
      totalAggregates: this.aggregates.size,
      totalParsers: this.parsers.size,
      enabledParsers: Array.from(this.parsers.values()).filter(p => p.enabled).length,
      totalFilters: this.filters.size,
      enabledFilters: Array.from(this.filters.values()).filter(f => f.enabled).length,
      config: this.config
    };
  }
}

module.exports = { LogAggregator };
