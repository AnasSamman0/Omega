/**
 * =============================================================================
 *  Performance Monitor
 *  System and application performance monitoring
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class PerformanceMonitor {
  constructor() {
    this.metrics = new Map(); // metricId -> metric data
    this.profiles = new Map(); // profileId -> performance profile
    this.benchmarks = new Map(); // benchmarkId -> benchmark data
    this.traces = new Map(); // traceId -> trace data
    this.config = {
      enabled: true,
      sampleRate: 1.0,
      maxProfiles: 1000,
      maxTraces: 10000,
      retentionPeriod: 86400000, // 24 hours
      profilingEnabled: true,
      tracingEnabled: true,
      benchmarkingEnabled: true
    };
  }

  /**
   * Initialize performance monitor
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load metrics
      await this.loadMetrics();
      
      // Load profiles
      await this.loadProfiles();
      
      // Load benchmarks
      await this.loadBenchmarks();
      
      // Load traces
      await this.loadTraces();
      
      // Setup performance monitoring
      this.setupPerformanceMonitoring();
      
      // Start collection intervals
      this.startCollectionIntervals();
      
      logger.info('Performance monitor initialized');
    } catch (error) {
      logger.error('Failed to initialize performance monitor:', error);
      throw error;
    }
  }

  /**
   * Load performance configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('performance_monitor_config', {
        enabled: true,
        sampleRate: 1.0,
        maxProfiles: 1000,
        maxTraces: 10000,
        retentionPeriod: 86400000,
        profilingEnabled: true,
        tracingEnabled: true,
        benchmarkingEnabled: true,
        features: {
          cpuProfiling: true,
          memoryProfiling: true,
          heapProfiling: true,
          networkProfiling: true,
          databaseProfiling: true,
          apiProfiling: true
        },
        thresholds: {
          responseTime: 1000,
          memoryUsage: 80,
          cpuUsage: 70,
          errorRate: 1,
          throughput: 100
        },
        sampling: {
          profiles: 0.1,
          traces: 1.0,
          metrics: 1.0
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Performance monitor configuration loaded');
    } catch (error) {
      logger.error('Error loading performance monitor configuration:', error);
    }
  }

  /**
   * Load metrics
   */
  async loadMetrics() {
    try {
      const jsonStore = getService('jsonStore');
      const metrics = await jsonStore.read('performance_metrics', {});
      
      for (const [metricId, metricData] of Object.entries(metrics)) {
        this.metrics.set(metricId, metricData);
      }
      
      logger.debug(`Loaded ${this.metrics.size} performance metrics`);
    } catch (error) {
      logger.error('Error loading performance metrics:', error);
    }
  }

  /**
   * Load profiles
   */
  async loadProfiles() {
    try {
      const jsonStore = getService('jsonStore');
      const profiles = await jsonStore.read('performance_profiles', {});
      
      for (const [profileId, profileData] of Object.entries(profiles)) {
        this.profiles.set(profileId, profileData);
      }
      
      logger.debug(`Loaded ${this.profiles.size} performance profiles`);
    } catch (error) {
      logger.error('Error loading performance profiles:', error);
    }
  }

  /**
   * Load benchmarks
   */
  async loadBenchmarks() {
    try {
      const jsonStore = getService('jsonStore');
      const benchmarks = await jsonStore.read('performance_benchmarks', {});
      
      for (const [benchmarkId, benchmarkData] of Object.entries(benchmarks)) {
        this.benchmarks.set(benchmarkId, benchmarkData);
      }
      
      logger.debug(`Loaded ${this.benchmarks.size} performance benchmarks`);
    } catch (error) {
      logger.error('Error loading performance benchmarks:', error);
    }
  }

  /**
   * Load traces
   */
  async loadTraces() {
    try {
      const jsonStore = getService('jsonStore');
      const traces = await jsonStore.read('performance_traces', {});
      
      for (const [traceId, traceData] of Object.entries(traces)) {
        this.traces.set(traceId, traceData);
      }
      
      logger.debug(`Loaded ${this.traces.size} performance traces`);
    } catch (error) {
      logger.error('Error loading performance traces:', error);
    }
  }

  /**
   * Setup performance monitoring
   */
  setupPerformanceMonitoring() {
    // Setup CPU profiling
    if (this.config.profilingEnabled && this.config.features.cpuProfiling) {
      this.setupCpuProfiling();
    }

    // Setup memory profiling
    if (this.config.profilingEnabled && this.config.features.memoryProfiling) {
      this.setupMemoryProfiling();
    }

    // Setup heap profiling
    if (this.config.profilingEnabled && this.config.features.heapProfiling) {
      this.setupHeapProfiling();
    }

    // Setup network profiling
    if (this.config.profilingEnabled && this.config.features.networkProfiling) {
      this.setupNetworkProfiling();
    }

    // Setup API profiling
    if (this.config.profilingEnabled && this.config.features.apiProfiling) {
      this.setupApiProfiling();
    }

    // Setup tracing
    if (this.config.tracingEnabled) {
      this.setupTracing();
    }

    // Setup benchmarking
    if (this.config.benchmarkingEnabled) {
      this.setupBenchmarking();
    }
  }

  /**
   * Setup CPU profiling
   */
  setupCpuProfiling() {
    // This would setup CPU profiling
    // In a real implementation, this would use Node.js profiling APIs
  }

  /**
   * Setup memory profiling
   */
  setupMemoryProfiling() {
    // This would setup memory profiling
    // In a real implementation, this would use Node.js memory APIs
  }

  /**
   * Setup heap profiling
   */
  setupHeapProfiling() {
    // This would setup heap profiling
    // In a real implementation, this would use Node.js heap APIs
  }

  /**
   * Setup network profiling
   */
  setupNetworkProfiling() {
    // This would setup network profiling
    // In a real implementation, this would intercept network calls
  }

  /**
   * Setup API profiling
   */
  setupApiProfiling() {
    // This would setup API profiling
    // In a real implementation, this would intercept API calls
  }

  /**
   * Setup tracing
   */
  setupTracing() {
    // This would setup distributed tracing
    // In a real implementation, this would use OpenTelemetry or similar
  }

  /**
   * Setup benchmarking
   */
  setupBenchmarking() {
    // This would setup performance benchmarking
    // In a real implementation, this would run periodic benchmarks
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
      const timestamp = Date.now();
      
      // CPU metrics
      const cpuUsage = process.cpuUsage();
      this.recordMetric('system.cpu.user', cpuUsage.user, { type: 'cpu', metric: 'user' }, timestamp);
      this.recordMetric('system.cpu.system', cpuUsage.system, { type: 'cpu', metric: 'system' }, timestamp);

      // Memory metrics
      const memUsage = process.memoryUsage();
      this.recordMetric('system.memory.rss', memUsage.rss, { type: 'memory', metric: 'rss' }, timestamp);
      this.recordMetric('system.memory.heapTotal', memUsage.heapTotal, { type: 'memory', metric: 'heapTotal' }, timestamp);
      this.recordMetric('system.memory.heapUsed', memUsage.heapUsed, { type: 'memory', metric: 'heapUsed' }, timestamp);
      this.recordMetric('system.memory.external', memUsage.external, { type: 'memory', metric: 'external' }, timestamp);

      // Process metrics
      this.recordMetric('system.process.uptime', process.uptime(), { type: 'process', metric: 'uptime' }, timestamp);
      this.recordMetric('system.process.pid', process.pid, { type: 'process', metric: 'pid' }, timestamp);

      // Calculate derived metrics
      const heapUsedPercent = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      this.recordMetric('system.memory.heapUsedPercent', heapUsedPercent, { type: 'memory', metric: 'heapUsedPercent' }, timestamp);

    } catch (error) {
      logger.error('Error collecting system metrics:', error);
    }
  }

  /**
   * Collect application metrics
   */
  collectApplicationMetrics() {
    try {
      const timestamp = Date.now();
      
      // Event loop metrics
      const eventLoopDelay = this.measureEventLoopDelay();
      this.recordMetric('application.eventLoop.delay', eventLoopDelay, { type: 'eventLoop', metric: 'delay' }, timestamp);

      // Active handles
      const activeHandles = this.getActiveHandles();
      this.recordMetric('application.handles.active', activeHandles, { type: 'handles', metric: 'active' }, timestamp);

      // Active requests
      const activeRequests = this.getActiveRequests();
      this.recordMetric('application.requests.active', activeRequests, { type: 'requests', metric: 'active' }, timestamp);

      // Garbage collection metrics
      const gcMetrics = this.getGcMetrics();
      if (gcMetrics) {
        for (const [type, metrics] of Object.entries(gcMetrics)) {
          this.recordMetric(`application.gc.${type}.duration`, metrics.duration, { type: 'gc', metric: type }, timestamp);
          this.recordMetric(`application.gc.${type}.reclaimed`, metrics.reclaimed, { type: 'gc', metric: `${type}_reclaimed` }, timestamp);
        }
      }

    } catch (error) {
      logger.error('Error collecting application metrics:', error);
    }
  }

  /**
   * Measure event loop delay
   * @returns {number} Event loop delay in milliseconds
   */
  measureEventLoopDelay() {
    const start = process.hrtime.bigint();
    
    // SetImmediate to measure event loop delay
    return new Promise(resolve => {
      setImmediate(() => {
        const delay = Number(process.hrtime.bigint() - start) / 1000000; // Convert to milliseconds
        resolve(delay);
      });
    });
  }

  /**
   * Get active handles count
   * @returns {number} Active handles count
   */
  getActiveHandles() {
    // This would get actual active handles count
    // In a real implementation, this would use Node.js process APIs
    return Math.floor(Math.random() * 100); // Simulated
  }

  /**
   * Get active requests count
   * @returns {number} Active requests count
   */
  getActiveRequests() {
    // This would get actual active requests count
    // In a real implementation, this would track active HTTP requests
    return Math.floor(Math.random() * 50); // Simulated
  }

  /**
   * Get garbage collection metrics
   * @returns {object} GC metrics
   */
  getGcMetrics() {
    // This would get actual GC metrics
    // In a real implementation, this would use Node.js GC APIs
    return {
      scavenge: {
        duration: Math.random() * 10,
        reclaimed: Math.floor(Math.random() * 1000000)
      },
      markSweepCompact: {
        duration: Math.random() * 50,
        reclaimed: Math.floor(Math.random() * 5000000)
      }
    };
  }

  /**
   * Record metric
   * @param {string} name - Metric name
   * @param {number} value - Metric value
   * @param {object} tags - Metric tags
   * @param {number} timestamp - Metric timestamp
   */
  recordMetric(name, value, tags = {}, timestamp = Date.now()) {
    try {
      const metricId = this.generateMetricId();
      const metric = {
        id: metricId,
        name,
        value,
        tags,
        timestamp,
        type: this.inferMetricType(value),
        unit: this.inferMetricUnit(name)
      };

      this.metrics.set(metricId, metric);

      // Limit metrics storage
      if (this.metrics.size > this.config.maxProfiles * 10) {
        const oldestKey = this.metrics.keys().next().value;
        this.metrics.delete(oldestKey);
      }

    } catch (error) {
      logger.error('Error recording metric:', error);
    }
  }

  /**
   * Start performance profile
   * @param {string} type - Profile type
   * @param {object} options - Profile options
   * @returns {string} Profile ID
   */
  startProfile(type, options = {}) {
    try {
      if (!this.config.profilingEnabled) {
        return null;
      }

      // Check sampling rate
      if (Math.random() > this.config.sampling.profiles) {
        return null;
      }

      const profileId = this.generateProfileId();
      const profile = {
        id: profileId,
        type,
        options,
        startTime: Date.now(),
        endTime: null,
        duration: null,
        samples: [],
        status: 'running'
      };

      this.profiles.set(profileId, profile);

      // Start actual profiling
      this.startActualProfiling(profileId, type, options);

      logger.debug(`Started performance profile: ${type} (${profileId})`);
      return profileId;

    } catch (error) {
      logger.error('Error starting performance profile:', error);
      return null;
    }
  }

  /**
   * Stop performance profile
   * @param {string} profileId - Profile ID
   * @returns {object} Profile result
   */
  stopProfile(profileId) {
    try {
      const profile = this.profiles.get(profileId);
      
      if (!profile) {
        return { success: false, error: 'Profile not found' };
      }

      if (profile.status !== 'running') {
        return { success: false, error: 'Profile not running' };
      }

      profile.endTime = Date.now();
      profile.duration = profile.endTime - profile.startTime;
      profile.status = 'completed';

      // Stop actual profiling
      this.stopActualProfiling(profileId);

      // Analyze profile data
      const analysis = this.analyzeProfile(profile);
      profile.analysis = analysis;

      logger.debug(`Stopped performance profile: ${profile.type} (${profileId})`);
      return { success: true, profile, analysis };

    } catch (error) {
      logger.error('Error stopping performance profile:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Start actual profiling
   * @param {string} profileId - Profile ID
   * @param {string} type - Profile type
   * @param {object} options - Profile options
   */
  startActualProfiling(profileId, type, options) {
    // This would start actual profiling
    // In a real implementation, this would use Node.js profiling APIs
  }

  /**
   * Stop actual profiling
   * @param {string} profileId - Profile ID
   */
  stopActualProfiling(profileId) {
    // This would stop actual profiling
    // In a real implementation, this would use Node.js profiling APIs
  }

  /**
   * Analyze profile
   * @param {object} profile - Profile data
   * @returns {object} Profile analysis
   */
  analyzeProfile(profile) {
    try {
      const analysis = {
        type: profile.type,
        duration: profile.duration,
        samples: profile.samples.length,
        averageCpuUsage: 0,
        peakMemoryUsage: 0,
        recommendations: []
      };

      // Calculate metrics from samples
      if (profile.samples.length > 0) {
        const cpuUsages = profile.samples.map(s => s.cpuUsage || 0);
        analysis.averageCpuUsage = cpuUsages.reduce((sum, cpu) => sum + cpu, 0) / cpuUsages.length;

        const memoryUsages = profile.samples.map(s => s.memoryUsage || 0);
        analysis.peakMemoryUsage = Math.max(...memoryUsages);
      }

      // Generate recommendations
      if (analysis.averageCpuUsage > 80) {
        analysis.recommendations.push('High CPU usage detected - consider optimizing CPU-intensive operations');
      }

      if (analysis.peakMemoryUsage > 100 * 1024 * 1024) { // 100MB
        analysis.recommendations.push('High memory usage detected - consider memory optimization');
      }

      if (analysis.duration > 5000) { // 5 seconds
        analysis.recommendations.push('Long execution time - consider breaking into smaller operations');
      }

      return analysis;

    } catch (error) {
      logger.error('Error analyzing profile:', error);
      return { error: error.message };
    }
  }

  /**
   * Create trace
   * @param {string} operation - Operation name
   * @param {object} metadata - Trace metadata
   * @returns {string} Trace ID
   */
  createTrace(operation, metadata = {}) {
    try {
      if (!this.config.tracingEnabled) {
        return null;
      }

      // Check sampling rate
      if (Math.random() > this.config.sampling.traces) {
        return null;
      }

      const traceId = this.generateTraceId();
      const trace = {
        id: traceId,
        operation,
        metadata,
        startTime: Date.now(),
        endTime: null,
        duration: null,
        spans: [],
        status: 'active'
      };

      this.traces.set(traceId, trace);

      // Create root span
      const rootSpan = this.createSpan(traceId, operation, 'root', metadata);
      trace.spans.push(rootSpan);

      logger.debug(`Created trace: ${operation} (${traceId})`);
      return traceId;

    } catch (error) {
      logger.error('Error creating trace:', error);
      return null;
    }
  }

  /**
   * Create span
   * @param {string} traceId - Trace ID
   * @param {string} operation - Operation name
   * @param {string} parentSpanId - Parent span ID
   * @param {object} metadata - Span metadata
   * @returns {object} Span data
   */
  createSpan(traceId, operation, parentSpanId, metadata = {}) {
    try {
      const spanId = this.generateSpanId();
      const span = {
        id: spanId,
        traceId,
        operation,
        parentSpanId,
        metadata,
        startTime: Date.now(),
        endTime: null,
        duration: null,
        status: 'active'
      };

      return span;

    } catch (error) {
      logger.error('Error creating span:', error);
      return null;
    }
  }

  /**
   * Finish span
   * @param {string} traceId - Trace ID
   * @param {string} spanId - Span ID
   * @param {string} status - Span status
   */
  finishSpan(traceId, spanId, status = 'completed') {
    try {
      const trace = this.traces.get(traceId);
      
      if (!trace) {
        return;
      }

      const span = trace.spans.find(s => s.id === spanId);
      
      if (!span) {
        return;
      }

      span.endTime = Date.now();
      span.duration = span.endTime - span.startTime;
      span.status = status;

      // Check if this is the root span
      if (span.parentSpanId === 'root') {
        trace.endTime = span.endTime;
        trace.duration = span.duration;
        trace.status = status;
      }

    } catch (error) {
      logger.error('Error finishing span:', error);
    }
  }

  /**
   * Run benchmark
   * @param {string} name - Benchmark name
   * @param {function} benchmarkFunction - Benchmark function
   * @param {object} options - Benchmark options
   * @returns {object} Benchmark result
   */
  async runBenchmark(name, benchmarkFunction, options = {}) {
    try {
      if (!this.config.benchmarkingEnabled) {
        return { success: false, error: 'Benchmarking disabled' };
      }

      const benchmarkId = this.generateBenchmarkId();
      const iterations = options.iterations || 100;
      const warmupIterations = options.warmupIterations || 10;

      // Warmup
      for (let i = 0; i < warmupIterations; i++) {
        await benchmarkFunction();
      }

      // Run benchmark
      const results = [];
      const startTime = Date.now();

      for (let i = 0; i < iterations; i++) {
        const iterationStart = Date.now();
        await benchmarkFunction();
        const iterationEnd = Date.now();
        
        results.push({
          iteration: i + 1,
          duration: iterationEnd - iterationStart
        });
      }

      const totalTime = Date.now() - startTime;

      // Calculate statistics
      const durations = results.map(r => r.duration);
      const min = Math.min(...durations);
      const max = Math.max(...durations);
      const avg = durations.reduce((sum, d) => sum + d, 0) / durations.length;
      const median = this.calculateMedian(durations);
      const p95 = this.calculatePercentile(durations, 95);
      const p99 = this.calculatePercentile(durations, 99);

      const benchmark = {
        id: benchmarkId,
        name,
        iterations,
        totalTime,
        results,
        statistics: {
          min,
          max,
          avg,
          median,
          p95,
          p99,
          throughput: iterations / (totalTime / 1000) // operations per second
        },
        timestamp: Date.now()
      };

      this.benchmarks.set(benchmarkId, benchmark);

      logger.info(`Benchmark completed: ${name} (${benchmarkId})`);
      return { success: true, benchmark };

    } catch (error) {
      logger.error('Error running benchmark:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Calculate median
   * @param {Array} values - Array of values
   * @returns {number} Median value
   */
  calculateMedian(values) {
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
  }

  /**
   * Calculate percentile
   * @param {Array} values - Array of values
   * @param {number} percentile - Percentile to calculate
   * @returns {number} Percentile value
   */
  calculatePercentile(values, percentile) {
    const sorted = [...values].sort((a, b) => a - b);
    const index = (percentile / 100) * (sorted.length - 1);
    const lower = Math.floor(index);
    const upper = Math.ceil(index);
    
    if (lower === upper) {
      return sorted[lower];
    }
    
    const weight = index - lower;
    return sorted[lower] * (1 - weight) + sorted[upper] * weight;
  }

  /**
   * Infer metric type
   * @param {any} value - Metric value
   * @returns {string} Metric type
   */
  inferMetricType(value) {
    if (typeof value === 'number') {
      if (Number.isInteger(value)) {
        return 'integer';
      } else {
        return 'float';
      }
    } else if (typeof value === 'boolean') {
      return 'boolean';
    } else if (typeof value === 'string') {
      return 'string';
    }
    return 'unknown';
  }

  /**
   * Infer metric unit
   * @param {string} name - Metric name
   * @returns {string} Metric unit
   */
  inferMetricUnit(name) {
    if (name.includes('time') || name.includes('duration')) {
      return 'milliseconds';
    } else if (name.includes('memory') || name.includes('heap')) {
      return 'bytes';
    } else if (name.includes('cpu')) {
      return 'percentage';
    } else if (name.includes('throughput') || name.includes('rate')) {
      return 'operations_per_second';
    }
    return 'none';
  }

  /**
   * Cleanup old data
   */
  cleanupOldData() {
    try {
      const cutoffTime = Date.now() - this.config.retentionPeriod;

      // Clean up old profiles
      const oldProfiles = Array.from(this.profiles.entries())
        .filter(([id, profile]) => profile.startTime < cutoffTime);
      
      for (const [profileId] of oldProfiles) {
        this.profiles.delete(profileId);
      }

      // Clean up old traces
      const oldTraces = Array.from(this.traces.entries())
        .filter(([id, trace]) => trace.startTime < cutoffTime);
      
      for (const [traceId] of oldTraces) {
        this.traces.delete(traceId);
      }

      // Clean up old benchmarks
      const oldBenchmarks = Array.from(this.benchmarks.entries())
        .filter(([id, benchmark]) => benchmark.timestamp < cutoffTime);
      
      for (const [benchmarkId] of oldBenchmarks) {
        this.benchmarks.delete(benchmarkId);
      }

      if (oldProfiles.length > 0 || oldTraces.length > 0 || oldBenchmarks.length > 0) {
        logger.debug(`Cleaned up ${oldProfiles.length} profiles, ${oldTraces.length} traces, ${oldBenchmarks.length} benchmarks`);
      }

    } catch (error) {
      logger.error('Error cleaning up old performance data:', error);
    }
  }

  /**
   * Generate metric ID
   * @returns {string} Metric ID
   */
  generateMetricId() {
    return `metric_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate profile ID
   * @returns {string} Profile ID
   */
  generateProfileId() {
    return `profile_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate trace ID
   * @returns {string} Trace ID
   */
  generateTraceId() {
    return `trace_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate span ID
   * @returns {string} Span ID
   */
  generateSpanId() {
    return `span_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate benchmark ID
   * @returns {string} Benchmark ID
   */
  generateBenchmarkId() {
    return `benchmark_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Get performance metrics
   * @param {object} filters - Metric filters
   * @returns {Array} Array of metrics
   */
  getMetrics(filters = {}) {
    let metrics = Array.from(this.metrics.values());

    // Apply filters
    if (filters.type) {
      metrics = metrics.filter(m => m.type === filters.type);
    }

    if (filters.tags) {
      metrics = metrics.filter(m => 
        Object.entries(filters.tags).every(([key, value]) => m.tags[key] === value)
      );
    }

    if (filters.timeFrom) {
      metrics = metrics.filter(m => m.timestamp >= filters.timeFrom);
    }

    if (filters.timeTo) {
      metrics = metrics.filter(m => m.timestamp <= filters.timeTo);
    }

    return metrics;
  }

  /**
   * Get performance profile
   * @param {string} profileId - Profile ID
   * @returns {object|null} Profile data
   */
  getProfile(profileId) {
    return this.profiles.get(profileId) || null;
  }

  /**
   * Get all profiles
   * @param {object} filters - Profile filters
   * @returns {Array} Array of profiles
   */
  getAllProfiles(filters = {}) {
    let profiles = Array.from(this.profiles.values());

    // Apply filters
    if (filters.type) {
      profiles = profiles.filter(p => p.type === filters.type);
    }

    if (filters.status) {
      profiles = profiles.filter(p => p.status === filters.status);
    }

    return profiles;
  }

  /**
   * Get performance monitor statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalMetrics: this.metrics.size,
      totalProfiles: this.profiles.size,
      activeProfiles: Array.from(this.profiles.values()).filter(p => p.status === 'running').length,
      totalTraces: this.traces.size,
      activeTraces: Array.from(this.traces.values()).filter(t => t.status === 'active').length,
      totalBenchmarks: this.benchmarks.size,
      config: this.config
    };
  }
}

module.exports = { PerformanceMonitor };
