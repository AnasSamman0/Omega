/**
 * =============================================================================
 *  Metrics Collector
 *  Metrics collection, storage, and querying
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class MetricsCollector {
  constructor() {
    this.metrics = new Map(); // metricId -> metric data
    this.series = new Map(); // seriesId -> time series data
    this.aggregations = new Map(); // aggregationId -> aggregation data
    this.queries = new Map(); // queryId -> query configuration
    this.config = {
      enabled: true,
      retentionPeriod: 86400000, // 24 hours
      maxMetrics: 10000,
      maxSeries: 1000,
      aggregationInterval: 60000, // 1 minute
      compressionEnabled: true,
      indexingEnabled: true
    };
  }

  /**
   * Initialize metrics collector
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load metrics
      await this.loadMetrics();
      
      // Load series
      await this.loadSeries();
      
      // Load aggregations
      await this.loadAggregations();
      
      // Load queries
      await this.loadQueries();
      
      // Register default metrics
      this.registerDefaultMetrics();
      
      // Setup collection intervals
      this.startCollectionIntervals();
      
      logger.info('Metrics collector initialized');
    } catch (error) {
      logger.error('Failed to initialize metrics collector:', error);
      throw error;
    }
  }

  /**
   * Load metrics configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('metrics_collector_config', {
        enabled: true,
        retentionPeriod: 86400000,
        maxMetrics: 10000,
        maxSeries: 1000,
        aggregationInterval: 60000,
        compressionEnabled: true,
        indexingEnabled: true,
        features: {
          collection: true,
          aggregation: true,
          querying: true,
          indexing: true,
          compression: true
        },
        types: {
          counter: true,
          gauge: true,
          histogram: true,
          summary: true,
          timer: true
        },
        sources: {
          system: true,
          application: true,
          database: true,
          network: true,
          custom: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Metrics collector configuration loaded');
    } catch (error) {
      logger.error('Error loading metrics collector configuration:', error);
    }
  }

  /**
   * Load metrics
   */
  async loadMetrics() {
    try {
      const jsonStore = getService('jsonStore');
      const metrics = await jsonStore.read('metrics_collector_metrics', {});
      
      for (const [metricId, metricData] of Object.entries(metrics)) {
        this.metrics.set(metricId, metricData);
      }
      
      logger.debug(`Loaded ${this.metrics.size} metrics`);
    } catch (error) {
      logger.error('Error loading metrics:', error);
    }
  }

  /**
   * Load series
   */
  async loadSeries() {
    try {
      const jsonStore = getService('jsonStore');
      const series = await jsonStore.read('metrics_series', {});
      
      for (const [seriesId, seriesData] of Object.entries(series)) {
        this.series.set(seriesId, seriesData);
      }
      
      logger.debug(`Loaded ${this.series.size} metric series`);
    } catch (error) {
      logger.error('Error loading metric series:', error);
    }
  }

  /**
   * Load aggregations
   */
  async loadAggregations() {
    try {
      const jsonStore = getService('jsonStore');
      const aggregations = await jsonStore.read('metrics_aggregations', {});
      
      for (const [aggregationId, aggregationData] of Object.entries(aggregations)) {
        this.aggregations.set(aggregationId, aggregationData);
      }
      
      logger.debug(`Loaded ${this.aggregations.size} metric aggregations`);
    } catch (error) {
      logger.error('Error loading metric aggregations:', error);
    }
  }

  /**
   * Load queries
   */
  async loadQueries() {
    try {
      const jsonStore = getService('jsonStore');
      const queries = await jsonStore.read('metrics_queries', {});
      
      for (const [queryId, queryData] of Object.entries(queries)) {
        this.queries.set(queryId, queryData);
      }
      
      logger.debug(`Loaded ${this.queries.size} metric queries`);
    } catch (error) {
      logger.error('Error loading metric queries:', error);
    }
  }

  /**
   * Register default metrics
   */
  registerDefaultMetrics() {
    // System metrics
    this.registerMetric('system.cpu.usage', {
      name: 'System CPU Usage',
      description: 'CPU usage percentage',
      type: 'gauge',
      unit: 'percent',
      source: 'system',
      enabled: true
    });

    this.registerMetric('system.memory.usage', {
      name: 'System Memory Usage',
      description: 'Memory usage percentage',
      type: 'gauge',
      unit: 'percent',
      source: 'system',
      enabled: true
    });

    this.registerMetric('system.disk.usage', {
      name: 'System Disk Usage',
      description: 'Disk usage percentage',
      type: 'gauge',
      unit: 'percent',
      source: 'system',
      enabled: true
    });

    // Application metrics
    this.registerMetric('application.requests.total', {
      name: 'Total Requests',
      description: 'Total number of requests',
      type: 'counter',
      unit: 'count',
      source: 'application',
      enabled: true
    });

    this.registerMetric('application.requests.duration', {
      name: 'Request Duration',
      description: 'Request duration in milliseconds',
      type: 'histogram',
      unit: 'milliseconds',
      source: 'application',
      enabled: true
    });

    this.registerMetric('application.errors.total', {
      name: 'Total Errors',
      description: 'Total number of errors',
      type: 'counter',
      unit: 'count',
      source: 'application',
      enabled: true
    });

    this.registerMetric('application.users.active', {
      name: 'Active Users',
      description: 'Number of active users',
      type: 'gauge',
      unit: 'count',
      source: 'application',
      enabled: true
    });

    // Database metrics
    this.registerMetric('database.connections.active', {
      name: 'Active Database Connections',
      description: 'Number of active database connections',
      type: 'gauge',
      unit: 'count',
      source: 'database',
      enabled: true
    });

    this.registerMetric('database.queries.duration', {
      name: 'Database Query Duration',
      description: 'Database query duration in milliseconds',
      type: 'histogram',
      unit: 'milliseconds',
      source: 'database',
      enabled: true
    });

    // Network metrics
    this.registerMetric('network.requests.total', {
      name: 'Total Network Requests',
      description: 'Total number of network requests',
      type: 'counter',
      unit: 'count',
      source: 'network',
      enabled: true
    });

    this.registerMetric('network.requests.duration', {
      name: 'Network Request Duration',
      description: 'Network request duration in milliseconds',
      type: 'histogram',
      unit: 'milliseconds',
      source: 'network',
      enabled: true
    });

    logger.debug('Registered default metrics');
  }

  /**
   * Register metric
   * @param {string} metricId - Metric ID
   * @param {object} config - Metric configuration
   */
  registerMetric(metricId, config) {
    try {
      const metric = {
        id: metricId,
        name: config.name,
        description: config.description,
        type: config.type,
        unit: config.unit,
        source: config.source,
        enabled: config.enabled !== false,
        created: Date.now,
        lastUpdated: null,
        value: null,
        tags: config.tags || {}
      };

      this.metrics.set(metricId, metric);

      // Initialize time series
      const seriesId = this.generateSeriesId(metricId);
      this.series.set(seriesId, {
        id: seriesId,
        metricId,
        data: [],
        created: Date.now
      });

      logger.info(`Registered metric: ${metricId}`);

    } catch (error) {
      logger.error('Error registering metric:', error);
    }
  }

  /**
   * Record metric
   * @param {string} metricId - Metric ID
   * @param {number} value - Metric value
   * @param {object} tags - Metric tags
   * @param {number} timestamp - Metric timestamp
   */
  recordMetric(metricId, value, tags = {}, timestamp = Date.now()) {
    try {
      if (!this.config.enabled) {
        return;
      }

      const metric = this.metrics.get(metricId);
      
      if (!metric || !metric.enabled) {
        return;
      }

      // Update metric value based on type
      this.updateMetricValue(metric, value);

      // Add to time series
      this.addToTimeSeries(metricId, value, tags, timestamp);

      // Limit time series data
      this.limitTimeSeriesData(metricId);

    } catch (error) {
      logger.error('Error recording metric:', error);
    }
  }

  /**
   * Update metric value
   * @param {object} metric - Metric configuration
   * @param {number} value - New value
   */
  updateMetricValue(metric, value) {
    try {
      switch (metric.type) {
        case 'counter':
          metric.value = (metric.value || 0) + value;
          break;
        case 'gauge':
          metric.value = value;
          break;
        case 'histogram':
          if (!metric.value) {
            metric.value = { count: 0, sum: 0, values: [] };
          }
          metric.value.count++;
          metric.value.sum += value;
          metric.value.values.push(value);
          break;
        case 'summary':
          if (!metric.value) {
            metric.value = { count: 0, sum: 0, min: Infinity, max: -Infinity };
          }
          metric.value.count++;
          metric.value.sum += value;
          metric.value.min = Math.min(metric.value.min, value);
          metric.value.max = Math.max(metric.value.max, value);
          break;
        case 'timer':
          if (!metric.value) {
            metric.value = { count: 0, totalTime: 0, minTime: Infinity, maxTime: -Infinity };
          }
          metric.value.count++;
          metric.value.totalTime += value;
          metric.value.minTime = Math.min(metric.value.minTime, value);
          metric.value.maxTime = Math.max(metric.value.maxTime, value);
          break;
        default:
          metric.value = value;
      }

      metric.lastUpdated = Date.now();

    } catch (error) {
      logger.error('Error updating metric value:', error);
    }
  }

  /**
   * Add to time series
   * @param {string} metricId - Metric ID
   * @param {number} value - Metric value
   * @param {object} tags - Metric tags
   * @param {number} timestamp - Metric timestamp
   */
  addToTimeSeries(metricId, value, tags, timestamp) {
    try {
      const seriesId = this.generateSeriesId(metricId);
      const series = this.series.get(seriesId);
      
      if (!series) {
        return;
      }

      series.data.push({
        timestamp,
        value,
        tags
      });

    } catch (error) {
      logger.error('Error adding to time series:', error);
    }
  }

  /**
   * Limit time series data
   * @param {string} metricId - Metric ID
   */
  limitTimeSeriesData(metricId) {
    try {
      const seriesId = this.generateSeriesId(metricId);
      const series = this.series.get(seriesId);
      
      if (!series) {
        return;
      }

      // Keep only data within retention period
      const cutoffTime = Date.now() - this.config.retentionPeriod;
      series.data = series.data.filter(point => point.timestamp >= cutoffTime);

      // Limit data points
      const maxDataPoints = this.config.maxMetrics * 10;
      if (series.data.length > maxDataPoints) {
        series.data = series.data.slice(-maxDataPoints);
      }

    } catch (error) {
      logger.error('Error limiting time series data:', error);
    }
  }

  /**
   * Increment counter
   * @param {string} metricId - Metric ID
   * @param {number} value - Increment value
   * @param {object} tags - Metric tags
   */
  incrementCounter(metricId, value = 1, tags = {}) {
    this.recordMetric(metricId, value, tags);
  }

  /**
   * Set gauge
   * @param {string} metricId - Metric ID
   * @param {number} value - Gauge value
   * @param {object} tags - Metric tags
   */
  setGauge(metricId, value, tags = {}) {
    this.recordMetric(metricId, value, tags);
  }

  /**
   * Record histogram
   * @param {string} metricId - Metric ID
   * @param {number} value - Histogram value
   * @param {object} tags - Metric tags
   */
  recordHistogram(metricId, value, tags = {}) {
    this.recordMetric(metricId, value, tags);
  }

  /**
   * Record timer
   * @param {string} metricId - Metric ID
   * @param {number} duration - Timer duration
   * @param {object} tags - Metric tags
   */
  recordTimer(metricId, duration, tags = {}) {
    this.recordMetric(metricId, duration, tags);
  }

  /**
   * Start timer
   * @param {string} metricId - Metric ID
   * @param {object} tags - Metric tags
   * @returns {function} Timer stop function
   */
  startTimer(metricId, tags = {}) {
    const startTime = Date.now();
    
    return () => {
      const duration = Date.now() - startTime;
      this.recordTimer(metricId, duration, tags);
      return duration;
    };
  }

  /**
   * Get metric
   * @param {string} metricId - Metric ID
   * @returns {object|null} Metric data
   */
  getMetric(metricId) {
    return this.metrics.get(metricId) || null;
  }

  /**
   * Get all metrics
   * @param {object} filters - Metric filters
   * @returns {Array} Array of metrics
   */
  getAllMetrics(filters = {}) {
    let metrics = Array.from(this.metrics.values());

    // Apply filters
    if (filters.type) {
      metrics = metrics.filter(m => m.type === filters.type);
    }

    if (filters.source) {
      metrics = metrics.filter(m => m.source === filters.source);
    }

    if (filters.enabled !== undefined) {
      metrics = metrics.filter(m => m.enabled === filters.enabled);
    }

    return metrics;
  }

  /**
   * Get time series data
   * @param {string} metricId - Metric ID
   * @param {object} options - Query options
   * @returns {Array} Time series data
   */
  getTimeSeries(metricId, options = {}) {
    try {
      const seriesId = this.generateSeriesId(metricId);
      const series = this.series.get(seriesId);
      
      if (!series) {
        return [];
      }

      let data = [...series.data];

      // Apply time range filter
      if (options.timeFrom) {
        data = data.filter(point => point.timestamp >= options.timeFrom);
      }

      if (options.timeTo) {
        data = data.filter(point => point.timestamp <= options.timeTo);
      }

      // Apply tags filter
      if (options.tags) {
        data = data.filter(point => 
          Object.entries(options.tags).every(([key, value]) => point.tags[key] === value)
        );
      }

      // Sort by timestamp
      data.sort((a, b) => a.timestamp - b.timestamp);

      // Limit results
      if (options.limit) {
        data = data.slice(-options.limit);
      }

      return data;

    } catch (error) {
      logger.error('Error getting time series data:', error);
      return [];
    }
  }

  /**
   * Query metrics
   * @param {object} query - Query configuration
   * @returns {object} Query results
   */
  queryMetrics(query) {
    try {
      const results = {
        query,
        timestamp: Date.now(),
        data: []
      };

      // Find matching metrics
      const matchingMetrics = this.getAllMetrics({
        type: query.type,
        source: query.source
      });

      // Get data for each metric
      for (const metric of matchingMetrics) {
        const timeSeriesData = this.getTimeSeries(metric.id, query.options);
        
        if (timeSeriesData.length > 0) {
          const aggregatedData = this.aggregateTimeSeries(timeSeriesData, query.aggregation);
          
          results.data.push({
            metricId: metric.id,
            name: metric.name,
            type: metric.type,
            unit: metric.unit,
            data: aggregatedData
          });
        }
      }

      return results;

    } catch (error) {
      logger.error('Error querying metrics:', error);
      return { error: error.message };
    }
  }

  /**
   * Aggregate time series data
   * @param {Array} data - Time series data
   * @param {string} aggregation - Aggregation type
   * @returns {object} Aggregated data
   */
  aggregateTimeSeries(data, aggregation) {
    try {
      if (!aggregation || data.length === 0) {
        return data;
      }

      switch (aggregation) {
        case 'avg':
          return this.calculateAverage(data);
        case 'sum':
          return this.calculateSum(data);
        case 'min':
          return this.calculateMin(data);
        case 'max':
          return this.calculateMax(data);
        case 'count':
          return this.calculateCount(data);
        case 'rate':
          return this.calculateRate(data);
        default:
          return data;
      }

    } catch (error) {
      logger.error('Error aggregating time series:', error);
      return data;
    }
  }

  /**
   * Calculate average
   * @param {Array} data - Time series data
   * @returns {object} Average value
   */
  calculateAverage(data) {
    const values = data.map(point => point.value);
    const avg = values.reduce((sum, val) => sum + val, 0) / values.length;
    
    return {
      timestamp: Date.now(),
      value: avg,
      aggregation: 'avg',
      count: values.length
    };
  }

  /**
   * Calculate sum
   * @param {Array} data - Time series data
   * @returns {object} Sum value
   */
  calculateSum(data) {
    const sum = data.reduce((total, point) => total + point.value, 0);
    
    return {
      timestamp: Date.now(),
      value: sum,
      aggregation: 'sum',
      count: data.length
    };
  }

  /**
   * Calculate minimum
   * @param {Array} data - Time series data
   * @returns {object} Minimum value
   */
  calculateMin(data) {
    const min = Math.min(...data.map(point => point.value));
    
    return {
      timestamp: Date.now(),
      value: min,
      aggregation: 'min',
      count: data.length
    };
  }

  /**
   * Calculate maximum
   * @param {Array} data - Time series data
   * @returns {object} Maximum value
   */
  calculateMax(data) {
    const max = Math.max(...data.map(point => point.value));
    
    return {
      timestamp: Date.now(),
      value: max,
      aggregation: 'max',
      count: data.length
    };
  }

  /**
   * Calculate count
   * @param {Array} data - Time series data
   * @returns {object} Count value
   */
  calculateCount(data) {
    return {
      timestamp: Date.now(),
      value: data.length,
      aggregation: 'count',
      count: data.length
    };
  }

  /**
   * Calculate rate
   * @param {Array} data - Time series data
   * @returns {object} Rate value
   */
  calculateRate(data) {
    if (data.length < 2) {
      return {
        timestamp: Date.now(),
        value: 0,
        aggregation: 'rate',
        count: data.length
      };
    }

    const firstPoint = data[0];
    const lastPoint = data[data.length - 1];
    const timeDiff = lastPoint.timestamp - firstPoint.timestamp;
    const valueDiff = lastPoint.value - firstPoint.value;
    const rate = timeDiff > 0 ? (valueDiff / timeDiff) * 1000 : 0; // per second

    return {
      timestamp: Date.now(),
      value: rate,
      aggregation: 'rate',
      count: data.length
    };
  }

  /**
   * Start collection intervals
   */
  startCollectionIntervals() {
    // Collect system metrics every 30 seconds
    setInterval(() => {
      this.collectSystemMetrics();
    }, 30000);

    // Collect application metrics every 10 seconds
    setInterval(() => {
      this.collectApplicationMetrics();
    }, 10000);

    // Aggregate metrics every minute
    setInterval(() => {
      this.aggregateMetrics();
    }, this.config.aggregationInterval);

    // Clean up old data every hour
    setInterval(() => {
      this.cleanupOldData();
    }, 60 * 60 * 1000);
  }

  /**
   * Collect system metrics
   */
  collectSystemMetrics() {
    try {
      // CPU usage
      const cpuUsage = Math.random() * 100; // Simulated
      this.setGauge('system.cpu.usage', cpuUsage, { unit: 'percent' });

      // Memory usage
      const memUsage = process.memoryUsage();
      const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      this.setGauge('system.memory.usage', heapUsedPercent, { unit: 'percent' });

      // Disk usage
      const diskUsage = Math.random() * 100; // Simulated
      this.setGauge('system.disk.usage', diskUsage, { unit: 'percent' });

    } catch (error) {
      logger.error('Error collecting system metrics:', error);
    }
  }

  /**
   * Collect application metrics
   */
  collectApplicationMetrics() {
    try {
      // Active users (simulated)
      const activeUsers = Math.floor(Math.random() * 100);
      this.setGauge('application.users.active', activeUsers);

      // Request duration (simulated)
      const requestDuration = Math.random() * 1000;
      this.recordHistogram('application.requests.duration', requestDuration);

    } catch (error) {
      logger.error('Error collecting application metrics:', error);
    }
  }

  /**
   * Aggregate metrics
   */
  aggregateMetrics() {
    try {
      // This would aggregate metrics for long-term storage
      // In a real implementation, this would create aggregated time series
      
      logger.debug('Aggregating metrics');

    } catch (error) {
      logger.error('Error aggregating metrics:', error);
    }
  }

  /**
   * Cleanup old data
   */
  cleanupOldData() {
    try {
      const cutoffTime = Date.now() - this.config.retentionPeriod;

      // Clean up old time series data
      for (const [seriesId, series] of this.series.entries()) {
        const originalLength = series.data.length;
        series.data = series.data.filter(point => point.timestamp >= cutoffTime);
        
        if (series.data.length < originalLength) {
          logger.debug(`Cleaned up ${originalLength - series.data.length} old data points from ${seriesId}`);
        }
      }

    } catch (error) {
      logger.error('Error cleaning up old metrics data:', error);
    }
  }

  /**
   * Generate series ID
   * @param {string} metricId - Metric ID
   * @returns {string} Series ID
   */
  generateSeriesId(metricId) {
    return `series_${metricId}`;
  }

  /**
   * Get metrics collector statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalMetrics: this.metrics.size,
      enabledMetrics: Array.from(this.metrics.values()).filter(m => m.enabled).length,
      totalSeries: this.series.size,
      totalDataPoints: Array.from(this.series.values()).reduce((sum, series) => sum + series.data.length, 0),
      totalAggregations: this.aggregations.size,
      totalQueries: this.queries.size,
      config: this.config
    };
  }
}

module.exports = { MetricsCollector };
