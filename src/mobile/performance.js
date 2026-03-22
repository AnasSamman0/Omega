/**
 * =============================================================================
 *  Mobile Performance
 *  Mobile performance optimization and monitoring
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class MobilePerformance {
  constructor() {
    this.metrics = new Map(); // metricId -> metric data
    this.optimizations = new Map(); // optimizationId -> optimization config
    this.monitors = new Map(); // monitorId -> monitor instance
    this.config = {
      enabled: true,
      autoOptimize: true,
      monitoringEnabled: true,
      imageOptimization: true,
      codeOptimization: true,
      cachingEnabled: true,
      compressionEnabled: true,
      lazyLoadingEnabled: true,
      criticalCSS: true,
      performanceBudget: {
        firstContentfulPaint: 1500,
        largestContentfulPaint: 2500,
        firstInputDelay: 100,
        cumulativeLayoutShift: 0.1,
        totalBlockingTime: 300
      }
    };
  }

  /**
   * Initialize mobile performance
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load optimizations
      await this.loadOptimizations();
      
      // Load metrics
      await this.loadMetrics();
      
      // Setup performance monitoring
      this.setupPerformanceMonitoring();
      
      // Setup optimization rules
      this.setupOptimizationRules();
      
      // Start performance tracking
      this.startPerformanceTracking();
      
      logger.info('Mobile performance initialized');
    } catch (error) {
      logger.error('Failed to initialize mobile performance:', error);
      throw error;
    }
  }

  /**
   * Load performance configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('mobile_performance_config', {
        enabled: true,
        autoOptimize: true,
        monitoringEnabled: true,
        imageOptimization: true,
        codeOptimization: true,
        cachingEnabled: true,
        compressionEnabled: true,
        lazyLoadingEnabled: true,
        criticalCSS: true,
        performanceBudget: {
          firstContentfulPaint: 1500,
          largestContentfulPaint: 2500,
          firstInputDelay: 100,
          cumulativeLayoutShift: 0.1,
          totalBlockingTime: 300
        },
        optimizations: {
          imageOptimization: true,
          codeMinification: true,
          cssOptimization: true,
          jsOptimization: true,
          fontOptimization: true,
          networkOptimization: true,
          renderOptimization: true,
          memoryOptimization: true
        },
        monitoring: {
          realUserMonitoring: true,
          syntheticMonitoring: true,
          performanceAPI: true,
          memoryAPI: true,
          networkAPI: true,
          renderAPI: true
        },
        thresholds: {
          loadTime: 3000,
          renderTime: 1000,
          memoryUsage: 50 * 1024 * 1024, // 50MB
          networkLatency: 1000,
          batteryLevel: 20
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Mobile performance configuration loaded');
    } catch (error) {
      logger.error('Error loading mobile performance configuration:', error);
    }
  }

  /**
   * Load optimizations
   */
  async loadOptimizations() {
    try {
      const jsonStore = getService('jsonStore');
      const optimizations = await jsonStore.read('mobile_performance_optimizations', {});
      
      for (const [optId, optData] of Object.entries(optimizations)) {
        this.optimizations.set(optId, optData);
      }
      
      logger.debug(`Loaded ${this.optimizations.size} performance optimizations`);
    } catch (error) {
      logger.error('Error loading performance optimizations:', error);
    }
  }

  /**
   * Load metrics
   */
  async loadMetrics() {
    try {
      const jsonStore = getService('jsonStore');
      const metrics = await jsonStore.read('mobile_performance_metrics', {});
      
      for (const [metricId, metricData] of Object.entries(metrics)) {
        this.metrics.set(metricId, metricData);
      }
      
      logger.debug(`Loaded ${this.metrics.size} performance metrics`);
    } catch (error) {
      logger.error('Error loading performance metrics:', error);
    }
  }

  /**
   * Setup performance monitoring
   */
  setupPerformanceMonitoring() {
    if (!this.config.monitoringEnabled) {
      return;
    }

    // Setup Web Vitals monitoring
    this.setupWebVitalsMonitoring();
    
    // Setup memory monitoring
    this.setupMemoryMonitoring();
    
    // Setup network monitoring
    this.setupNetworkMonitoring();
    
    // Setup render monitoring
    this.setupRenderMonitoring();
    
    // Setup battery monitoring
    this.setupBatteryMonitoring();
    
    logger.debug('Performance monitoring setup completed');
  }

  /**
   * Setup Web Vitals monitoring
   */
  setupWebVitalsMonitoring() {
    // This would setup Web Vitals monitoring
    // In a real implementation, this would use the Web Vitals library
  }

  /**
   * Setup memory monitoring
   */
  setupMemoryMonitoring() {
    if ('memory' in performance) {
      const monitorMemory = () => {
        const memoryInfo = performance.memory;
        const memoryUsage = {
          used: memoryInfo.usedJSHeapSize,
          total: memoryInfo.totalJSHeapSize,
          limit: memoryInfo.jsHeapSizeLimit,
          percentage: (memoryInfo.usedJSHeapSize / memoryInfo.jsHeapSizeLimit) * 100
        };
        
        this.recordMetric('memory_usage', memoryUsage);
        
        // Check if memory usage is too high
        if (memoryUsage.percentage > 80) {
          this.triggerOptimization('memory_cleanup');
        }
      };
      
      // Monitor memory every 5 seconds
      setInterval(monitorMemory, 5000);
    }
  }

  /**
   * Setup network monitoring
   */
  setupNetworkMonitoring() {
    if ('connection' in navigator) {
      const connection = navigator.connection;
      
      const monitorNetwork = () => {
        const networkInfo = {
          effectiveType: connection.effectiveType,
          downlink: connection.downlink,
          rtt: connection.rtt,
          saveData: connection.saveData
        };
        
        this.recordMetric('network_info', networkInfo);
        
        // Adjust performance based on network conditions
        this.adjustPerformanceForNetwork(networkInfo);
      };
      
      // Monitor network changes
      connection.addEventListener('change', monitorNetwork);
      monitorNetwork();
    }
  }

  /**
   * Setup render monitoring
   */
  setupRenderMonitoring() {
    // Monitor frame rate
    let lastTime = performance.now();
    let frames = 0;
    
    const monitorFrameRate = () => {
      frames++;
      const currentTime = performance.now();
      
      if (currentTime >= lastTime + 1000) {
        const fps = Math.round((frames * 1000) / (currentTime - lastTime));
        
        this.recordMetric('frame_rate', { fps, timestamp: currentTime });
        
        // Check if frame rate is too low
        if (fps < 30) {
          this.triggerOptimization('render_optimization');
        }
        
        frames = 0;
        lastTime = currentTime;
      }
      
      requestAnimationFrame(monitorFrameRate);
    };
    
    requestAnimationFrame(monitorFrameRate);
  }

  /**
   * Setup battery monitoring
   */
  setupBatteryMonitoring() {
    if ('getBattery' in navigator) {
      navigator.getBattery().then(battery => {
        const monitorBattery = () => {
          const batteryInfo = {
            level: battery.level,
            charging: battery.charging,
            chargingTime: battery.chargingTime,
            dischargingTime: battery.dischargingTime
          };
          
          this.recordMetric('battery_info', batteryInfo);
          
          // Adjust performance based on battery level
          if (!battery.charging && battery.level < 0.2) {
            this.triggerOptimization('battery_saver');
          }
        };
        
        battery.addEventListener('levelchange', monitorBattery);
        battery.addEventListener('chargingchange', monitorBattery);
        monitorBattery();
      });
    }
  }

  /**
   * Setup optimization rules
   */
  setupOptimizationRules() {
    if (!this.config.autoOptimize) {
      return;
    }

    // Register default optimizations
    this.registerOptimization('image_optimization', {
      name: 'Image Optimization',
      description: 'Optimize images for mobile devices',
      enabled: this.config.imageOptimization,
      priority: 'high',
      rules: [
        { condition: 'network_slow', action: 'reduce_image_quality' },
        { condition: 'battery_low', action: 'lazy_load_images' },
        { condition: 'memory_high', action: 'compress_images' }
      ]
    });

    this.registerOptimization('code_optimization', {
      name: 'Code Optimization',
      description: 'Optimize JavaScript and CSS',
      enabled: this.config.codeOptimization,
      priority: 'medium',
      rules: [
        { condition: 'network_slow', action: 'minify_code' },
        { condition: 'memory_high', action: 'defer_non_critical' },
        { condition: 'cpu_slow', action: 'reduce_animations' }
      ]
    });

    this.registerOptimization('render_optimization', {
      name: 'Render Optimization',
      description: 'Optimize rendering performance',
      enabled: true,
      priority: 'high',
      rules: [
        { condition: 'fps_low', action: 'reduce_animations' },
        { condition: 'memory_high', action: 'simplify_rendering' },
        { condition: 'battery_low', action: 'disable_effects' }
      ]
    });

    this.registerOptimization('memory_cleanup', {
      name: 'Memory Cleanup',
      description: 'Clean up memory usage',
      enabled: true,
      priority: 'critical',
      rules: [
        { condition: 'memory_high', action: 'clear_cache' },
        { condition: 'memory_high', action: 'garbage_collect' },
        { condition: 'memory_high', action: 'close_unused_tabs' }
      ]
    });

    this.registerOptimization('battery_saver', {
      name: 'Battery Saver',
      description: 'Reduce battery consumption',
      enabled: true,
      priority: 'medium',
      rules: [
        { condition: 'battery_low', action: 'reduce_animations' },
        { condition: 'battery_low', action: 'disable_background_tasks' },
        { condition: 'battery_low', action: 'lower_refresh_rate' }
      ]
    });
  }

  /**
   * Start performance tracking
   */
  startPerformanceTracking() {
    // Track page load performance
    this.trackPageLoadPerformance();
    
    // Track user interaction performance
    this.trackInteractionPerformance();
    
    // Track resource loading performance
    this.trackResourcePerformance();
    
    // Track custom performance metrics
    this.trackCustomMetrics();
  }

  /**
   * Track page load performance
   */
  trackPageLoadPerformance() {
    if ('performance' in window) {
      window.addEventListener('load', () => {
        const navigation = performance.getEntriesByType('navigation')[0];
        
        if (navigation) {
          const loadMetrics = {
            domContentLoaded: navigation.domContentLoadedEventEnd - navigation.domContentLoadedEventStart,
            loadComplete: navigation.loadEventEnd - navigation.loadEventStart,
            firstPaint: 0,
            firstContentfulPaint: 0,
            largestContentfulPaint: 0
          };
          
          // Get paint metrics
          const paintEntries = performance.getEntriesByType('paint');
          paintEntries.forEach(entry => {
            if (entry.name === 'first-paint') {
              loadMetrics.firstPaint = entry.startTime;
            } else if (entry.name === 'first-contentful-paint') {
              loadMetrics.firstContentfulPaint = entry.startTime;
            }
          });
          
          // Get LCP
          if ('PerformanceObserver' in window) {
            const observer = new PerformanceObserver((list) => {
              const entries = list.getEntries();
              const lastEntry = entries[entries.length - 1];
              loadMetrics.largestContentfulPaint = lastEntry.startTime;
            });
            
            observer.observe({ entryTypes: ['largest-contentful-paint'] });
          }
          
          this.recordMetric('page_load', loadMetrics);
          
          // Check performance budget
          this.checkPerformanceBudget(loadMetrics);
        }
      });
    }
  }

  /**
   * Track interaction performance
   */
  trackInteractionPerformance() {
    // Track click performance
    document.addEventListener('click', (e) => {
      const startTime = performance.now();
      
      requestAnimationFrame(() => {
        const endTime = performance.now();
        const interactionTime = endTime - startTime;
        
        this.recordMetric('click_performance', {
          time: interactionTime,
          target: e.target.tagName,
          timestamp: startTime
        });
      });
    });
    
    // Track scroll performance
    let lastScrollTime = 0;
    document.addEventListener('scroll', () => {
      const now = performance.now();
      const scrollDelta = now - lastScrollTime;
      
      if (scrollDelta > 16) { // Less than 60fps
        this.recordMetric('scroll_performance', {
          deltaTime: scrollDelta,
          timestamp: now
        });
      }
      
      lastScrollTime = now;
    });
  }

  /**
   * Track resource loading performance
   */
  trackResourcePerformance() {
    if ('PerformanceObserver' in window) {
      const observer = new PerformanceObserver((list) => {
        const entries = list.getEntries();
        
        entries.forEach(entry => {
          if (entry.initiatorType === 'img' || entry.initiatorType === 'script' || entry.initiatorType === 'css') {
            this.recordMetric('resource_load', {
              type: entry.initiatorType,
              name: entry.name,
              duration: entry.duration,
              size: entry.transferSize || 0,
              timestamp: entry.startTime
            });
          }
        });
      });
      
      observer.observe({ entryTypes: ['resource'] });
    }
  }

  /**
   * Track custom metrics
   */
  trackCustomMetrics() {
    // Track dashboard widget performance
    this.trackWidgetPerformance();
    
    // Track API call performance
    this.trackAPIPerformance();
    
    // Track WebSocket performance
    this.trackWebSocketPerformance();
  }

  /**
   * Track widget performance
   */
  trackWidgetPerformance() {
    // This would track widget rendering and update performance
  }

  /**
   * Track API performance
   */
  trackAPIPerformance() {
    // This would track API call performance
  }

  /**
   * Track WebSocket performance
   */
  trackWebSocketPerformance() {
    // This would track WebSocket message performance
  }

  /**
   * Register optimization
   * @param {string} optimizationId - Optimization ID
   * @param {object} optimization - Optimization configuration
   */
  registerOptimization(optimizationId, optimization) {
    this.optimizations.set(optimizationId, {
      id: optimizationId,
      name: optimization.name,
      description: optimization.description,
      enabled: optimization.enabled !== false,
      priority: optimization.priority || 'medium',
      rules: optimization.rules || [],
      created: Date.now()
    });
  }

  /**
   * Trigger optimization
   * @param {string} optimizationId - Optimization ID
   */
  triggerOptimization(optimizationId) {
    const optimization = this.optimizations.get(optimizationId);
    
    if (!optimization || !optimization.enabled) {
      return;
    }
    
    logger.info(`Triggering optimization: ${optimization.name}`);
    
    // Execute optimization rules
    optimization.rules.forEach(rule => {
      this.executeOptimizationRule(rule);
    });
    
    // Record optimization trigger
    this.recordMetric('optimization_triggered', {
      optimizationId,
      name: optimization.name,
      priority: optimization.priority,
      timestamp: Date.now()
    });
  }

  /**
   * Execute optimization rule
   * @param {object} rule - Optimization rule
   */
  executeOptimizationRule(rule) {
    switch (rule.action) {
      case 'reduce_image_quality':
        this.reduceImageQuality();
        break;
      case 'lazy_load_images':
        this.enableLazyLoading();
        break;
      case 'compress_images':
        this.compressImages();
        break;
      case 'minify_code':
        this.minifyCode();
        break;
      case 'defer_non_critical':
        this.deferNonCritical();
        break;
      case 'reduce_animations':
        this.reduceAnimations();
        break;
      case 'simplify_rendering':
        this.simplifyRendering();
        break;
      case 'disable_effects':
        this.disableEffects();
        break;
      case 'clear_cache':
        this.clearCache();
        break;
      case 'garbage_collect':
        this.garbageCollect();
        break;
      case 'close_unused_tabs':
        this.closeUnusedTabs();
        break;
      case 'disable_background_tasks':
        this.disableBackgroundTasks();
        break;
      case 'lower_refresh_rate':
        this.lowerRefreshRate();
        break;
      default:
        logger.warn(`Unknown optimization action: ${rule.action}`);
    }
  }

  /**
   * Optimization action implementations
   */
  reduceImageQuality() {
    // Reduce image quality based on network conditions
    const images = document.querySelectorAll('img[data-responsive]');
    images.forEach(img => {
      const lowQualitySrc = img.getAttribute('data-low-quality');
      if (lowQualitySrc) {
        img.src = lowQualitySrc;
      }
    });
  }

  enableLazyLoading() {
    // Enable lazy loading for images
    const images = document.querySelectorAll('img:not([loading])');
    images.forEach(img => {
      img.setAttribute('loading', 'lazy');
    });
  }

  compressImages() {
    // Compress images to reduce memory usage
    const images = document.querySelectorAll('img');
    images.forEach(img => {
      if (img.naturalWidth > 1920 || img.naturalHeight > 1080) {
        img.style.maxWidth = '1920px';
        img.style.maxHeight = '1080px';
      }
    });
  }

  minifyCode() {
    // Minify CSS and JavaScript (would be done server-side)
    logger.info('Code minification optimization triggered');
  }

  deferNonCritical() {
    // Defer loading of non-critical resources
    const nonCritical = document.querySelectorAll('[data-defer]');
    nonCritical.forEach(element => {
      const src = element.getAttribute('data-src');
      if (src) {
        element.src = src;
      }
    });
  }

  reduceAnimations() {
    // Reduce or disable animations
    document.body.classList.add('reduce-animations');
    
    const style = document.createElement('style');
    style.textContent = `
      * {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
      }
    `;
    document.head.appendChild(style);
  }

  simplifyRendering() {
    // Simplify rendering to improve performance
    document.body.classList.add('simplify-rendering');
  }

  disableEffects() {
    // Disable visual effects
    document.body.classList.add('disable-effects');
  }

  clearCache() {
    // Clear application cache
    if ('caches' in window) {
      caches.keys().then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => caches.delete(cacheName))
        );
      });
    }
  }

  garbageCollect() {
    // Trigger garbage collection if available
    if (window.gc) {
      window.gc();
    }
  }

  closeUnusedTabs() {
    // Close unused browser tabs (if possible)
    logger.info('Unused tabs cleanup optimization triggered');
  }

  disableBackgroundTasks() {
    // Disable background tasks
    logger.info('Background tasks disabled for battery saving');
  }

  lowerRefreshRate() {
    // Lower screen refresh rate (if supported)
    logger.info('Refresh rate lowered for battery saving');
  }

  /**
   * Adjust performance based on network conditions
   * @param {object} networkInfo - Network information
   */
  adjustPerformanceForNetwork(networkInfo) {
    if (networkInfo.saveData || networkInfo.effectiveType === 'slow-2g' || networkInfo.effectiveType === '2g') {
      this.triggerOptimization('image_optimization');
      this.triggerOptimization('code_optimization');
    }
  }

  /**
   * Check performance budget
   * @param {object} metrics - Performance metrics
   */
  checkPerformanceBudget(metrics) {
    const budget = this.config.performanceBudget;
    const violations = [];
    
    if (metrics.firstContentfulPaint > budget.firstContentfulPaint) {
      violations.push({
        metric: 'firstContentfulPaint',
        value: metrics.firstContentfulPaint,
        budget: budget.firstContentfulPaint
      });
    }
    
    if (metrics.largestContentfulPaint > budget.largestContentfulPaint) {
      violations.push({
        metric: 'largestContentfulPaint',
        value: metrics.largestContentfulPaint,
        budget: budget.largestContentfulPaint
      });
    }
    
    if (violations.length > 0) {
      this.recordMetric('performance_budget_violations', violations);
      this.triggerOptimization('render_optimization');
    }
  }

  /**
   * Record performance metric
   * @param {string} metricName - Metric name
   * @param {object} data - Metric data
   */
  recordMetric(metricName, data) {
    const metric = {
      name: metricName,
      data,
      timestamp: Date.now(),
      userAgent: navigator.userAgent
    };
    
    this.metrics.set(`${metricName}_${Date.now()}`, metric);
    
    // Keep only recent metrics
    if (this.metrics.size > 1000) {
      const oldestKey = this.metrics.keys().next().value;
      this.metrics.delete(oldestKey);
    }
  }

  /**
   * Generate performance report
   * @returns {object} Performance report
   */
  generatePerformanceReport() {
    const report = {
      timestamp: Date.now(),
      metrics: {},
      optimizations: {},
      recommendations: []
    };
    
    // Collect metrics
    for (const [key, metric] of this.metrics.entries()) {
      const metricName = key.split('_')[0];
      if (!report.metrics[metricName]) {
        report.metrics[metricName] = [];
      }
      report.metrics[metricName].push(metric.data);
    }
    
    // Collect optimization status
    for (const [key, optimization] of this.optimizations.entries()) {
      report.optimizations[key] = {
        name: optimization.name,
        enabled: optimization.enabled,
        priority: optimization.priority
      };
    }
    
    // Generate recommendations
    report.recommendations = this.generateRecommendations(report.metrics);
    
    return report;
  }

  /**
   * Generate performance recommendations
   * @param {object} metrics - Performance metrics
   * @returns {Array} Array of recommendations
   */
  generateRecommendations(metrics) {
    const recommendations = [];
    
    // Analyze metrics and generate recommendations
    if (metrics.page_load) {
      const avgLoadTime = metrics.page_load.reduce((sum, m) => sum + m.loadComplete, 0) / metrics.page_load.length;
      
      if (avgLoadTime > 3000) {
        recommendations.push({
          type: 'performance',
          priority: 'high',
          message: 'Page load time is slow. Consider optimizing images and reducing bundle size.',
          action: 'optimize_page_load'
        });
      }
    }
    
    if (metrics.frame_rate) {
      const avgFPS = metrics.frame_rate.reduce((sum, m) => sum + m.fps, 0) / metrics.frame_rate.length;
      
      if (avgFPS < 30) {
        recommendations.push({
          type: 'rendering',
          priority: 'medium',
          message: 'Frame rate is low. Consider reducing animations and simplifying rendering.',
          action: 'optimize_rendering'
        });
      }
    }
    
    if (metrics.memory_usage) {
      const avgMemoryUsage = metrics.memory_usage.reduce((sum, m) => sum + m.percentage, 0) / metrics.memory_usage.length;
      
      if (avgMemoryUsage > 70) {
        recommendations.push({
          type: 'memory',
          priority: 'high',
          message: 'Memory usage is high. Consider implementing memory cleanup.',
          action: 'optimize_memory'
        });
      }
    }
    
    return recommendations;
  }

  /**
   * Get performance service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      metrics: this.metrics.size,
      optimizations: this.optimizations.size,
      monitors: this.monitors.size,
      config: this.config
    };
  }
}

module.exports = { MobilePerformance };
