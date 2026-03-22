/**
 * =============================================================================
 *  Analytics Integrations
 *  External analytics services integration
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class AnalyticsIntegrations {
  constructor() {
    this.services = new Map(); // serviceId -> service configuration
    this.trackers = new Map(); // trackerId -> tracker data
    this.events = new Map(); // eventId -> event data
    this.reports = new Map(); // reportId -> report data
    this.config = {
      enabled: true,
      batchSize: 100,
      flushInterval: 30000, // 30 seconds
      maxRetries: 3,
      retryDelay: 5000,
      timeout: 10000,
      anonymizeIp: true,
      respectDoNotTrack: true
    };
  }

  /**
   * Initialize analytics integrations
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load services
      await this.loadServices();
      
      // Load trackers
      await this.loadTrackers();
      
      // Load events
      await this.loadEvents();
      
      // Load reports
      await this.loadReports();
      
      // Register default services
      this.registerDefaultServices();
      
      // Setup event tracking
      this.setupEventTracking();
      
      // Start batch processing
      this.startBatchProcessing();
      
      logger.info('Analytics integrations initialized');
    } catch (error) {
      logger.error('Failed to initialize analytics integrations:', error);
      throw error;
    }
  }

  /**
   * Load analytics configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('analytics_integrations_config', {
        enabled: true,
        batchSize: 100,
        flushInterval: 30000,
        maxRetries: 3,
        retryDelay: 5000,
        timeout: 10000,
        anonymizeIp: true,
        respectDoNotTrack: true,
        services: {
          googleAnalytics: true,
          mixpanel: true,
          segment: true,
          amplitude: true,
          hotjar: false,
          fullstory: false
        },
        features: {
          eventTracking: true,
          pageViewTracking: true,
          userTracking: true,
          conversionTracking: true,
          customDimensions: true,
          realTimeReporting: true
        },
        privacy: {
          anonymizeIp: true,
          respectDoNotTrack: true,
          cookieConsent: true,
          dataRetention: true
        },
        performance: {
          batching: true,
          compression: true,
          caching: true,
          deduplication: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Analytics integrations configuration loaded');
    } catch (error) {
      logger.error('Error loading analytics integrations configuration:', error);
    }
  }

  /**
   * Load services
   */
  async loadServices() {
    try {
      const jsonStore = getService('jsonStore');
      const services = await jsonStore.read('analytics_services', {});
      
      for (const [serviceId, serviceData] of Object.entries(services)) {
        this.services.set(serviceId, serviceData);
      }
      
      logger.debug(`Loaded ${this.services.size} analytics services`);
    } catch (error) {
      logger.error('Error loading analytics services:', error);
    }
  }

  /**
   * Load trackers
   */
  async loadTrackers() {
    try {
      const jsonStore = getService('jsonStore');
      const trackers = await jsonStore.read('analytics_trackers', {});
      
      for (const [trackerId, trackerData] of Object.entries(trackers)) {
        this.trackers.set(trackerId, trackerData);
      }
      
      logger.debug(`Loaded ${this.trackers.size} analytics trackers`);
    } catch (error) {
      logger.error('Error loading analytics trackers:', error);
    }
  }

  /**
   * Load events
   */
  async loadEvents() {
    try {
      const jsonStore = getService('jsonStore');
      const events = await jsonStore.read('analytics_events', {});
      
      for (const [eventId, eventData] of Object.entries(events)) {
        this.events.set(eventId, eventData);
      }
      
      logger.debug(`Loaded ${this.events.size} analytics events`);
    } catch (error) {
      logger.error('Error loading analytics events:', error);
    }
  }

  /**
   * Load reports
   */
  async loadReports() {
    try {
      const jsonStore = getService('jsonStore');
      const reports = await jsonStore.read('analytics_reports', {});
      
      for (const [reportId, reportData] of Object.entries(reports)) {
        this.reports.set(reportId, reportData);
      }
      
      logger.debug(`Loaded ${this.reports.size} analytics reports`);
    } catch (error) {
      logger.error('Error loading analytics reports:', error);
    }
  }

  /**
   * Register default services
   */
  registerDefaultServices() {
    // Google Analytics
    this.registerService('googleAnalytics', {
      name: 'Google Analytics',
      displayName: 'Google Analytics',
      description: 'Google Analytics 4 integration',
      version: '4',
      apiUrl: 'https://www.google-analytics.com/mp/collect',
      enabled: true,
      features: {
        eventTracking: true,
        pageViewTracking: true,
        userTracking: true,
        conversionTracking: true,
        ecommerce: true,
        customDimensions: true
      },
      credentials: {
        measurementId: null,
        apiKey: null
      },
      tracking: {
        trackingId: null,
        domain: null,
        allowLinker: false,
        anonymizeIp: true
      }
    });

    // Mixpanel
    this.registerService('mixpanel', {
      name: 'Mixpanel',
      displayName: 'Mixpanel',
      description: 'Mixpanel analytics integration',
      version: '2.0',
      apiUrl: 'https://api.mixpanel.com/track',
      enabled: true,
      features: {
        eventTracking: true,
        userTracking: true,
        funnels: true,
        retention: true,
        cohorts: true,
        customProperties: true
      },
      credentials: {
        token: null
      },
      tracking: {
        distinctIdProperty: 'distinct_id',
        eventProperties: {},
        userProperties: {}
      }
    });

    // Segment
    this.registerService('segment', {
      name: 'Segment',
      displayName: 'Segment',
      description: 'Segment analytics integration',
      version: '1.0',
      apiUrl: 'https://api.segment.io/v1/track',
      enabled: true,
      features: {
        eventTracking: true,
        pageViewTracking: true,
        userTracking: true,
        identify: true,
        group: true,
        alias: true
      },
      credentials: {
        writeKey: null
      },
      tracking: {
        anonymousId: null,
        userId: null,
        traits: {},
        context: {}
      }
    });

    // Amplitude
    this.registerService('amplitude', {
      name: 'Amplitude',
      displayName: 'Amplitude',
      description: 'Amplitude analytics integration',
      version: '2.0',
      apiUrl: 'https://api2.amplitude.com/2/httpapi',
      enabled: true,
      features: {
        eventTracking: true,
        userTracking: true,
        funnels: true,
        retention: true,
        cohortAnalysis: true,
        customEvents: true
      },
      credentials: {
        apiKey: null
      },
      tracking: {
        userId: null,
        deviceId: null,
        eventType: 'event',
        eventProperties: {},
        userProperties: {}
      }
    });

    logger.debug('Registered default analytics services');
  }

  /**
   * Register analytics service
   * @param {string} serviceId - Service ID
   * @param {object} config - Service configuration
   */
  registerService(serviceId, config) {
    try {
      const service = {
        id: serviceId,
        name: config.name,
        displayName: config.displayName,
        description: config.description,
        version: config.version,
        apiUrl: config.apiUrl,
        enabled: config.enabled !== false,
        features: config.features || {},
        credentials: config.credentials || {},
        tracking: config.tracking || {},
        created: Date.now()
      };

      this.services.set(serviceId, service);
      logger.info(`Registered analytics service: ${serviceId}`);

    } catch (error) {
      logger.error('Error registering analytics service:', error);
    }
  }

  /**
   * Track event
   * @param {string} eventName - Event name
   * @param {object} properties - Event properties
   * @param {object} options - Tracking options
   * @returns {object} Tracking result
   */
  async trackEvent(eventName, properties = {}, options = {}) {
    try {
      if (!this.config.enabled || !this.config.features.eventTracking) {
        return { success: false, error: 'Event tracking disabled' };
      }

      // Check Do Not Track
      if (this.config.respectDoNotTrack && navigator.doNotTrack === '1') {
        return { success: false, error: 'User has opted out of tracking' };
      }

      // Create event record
      const eventId = this.generateEventId();
      const event = {
        id: eventId,
        name: eventName,
        properties,
        options,
        timestamp: Date.now(),
        url: window.location.href,
        userAgent: navigator.userAgent,
        referrer: document.referrer,
        userId: options.userId || null,
        sessionId: options.sessionId || null
      };

      this.events.set(eventId, event);

      // Queue for batch processing
      await this.queueEvent(event);

      logger.debug(`Event tracked: ${eventName} (${eventId})`);
      return { success: true, eventId };

    } catch (error) {
      logger.error('Error tracking event:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Track page view
   * @param {string} page - Page name
   * @param {string} title - Page title
   * @param {object} properties - Page properties
   * @returns {object} Tracking result
   */
  async trackPageView(page, title, properties = {}) {
    try {
      if (!this.config.enabled || !this.config.features.pageViewTracking) {
        return { success: false, error: 'Page view tracking disabled' };
      }

      const pageProperties = {
        page,
        title: title || document.title,
        url: window.location.href,
        path: window.location.pathname,
        search: window.location.search,
        hash: window.location.hash,
        ...properties
      };

      return await this.trackEvent('page_view', pageProperties);

    } catch (error) {
      logger.error('Error tracking page view:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Identify user
   * @param {string} userId - User ID
   * @param {object} traits - User traits
   * @param {object} options - Identification options
   * @returns {object} Identification result
   */
  async identifyUser(userId, traits = {}, options = {}) {
    try {
      if (!this.config.enabled || !this.config.features.userTracking) {
        return { success: false, error: 'User tracking disabled' };
      }

      const identification = {
        userId,
        traits,
        options,
        timestamp: Date.now()
      };

      // Send to all enabled services
      const results = [];
      for (const [serviceId, service] of this.services.entries()) {
        if (service.enabled && service.features.identify) {
          const result = await this.identifyUserWithService(serviceId, identification);
          results.push({ serviceId, result });
        }
      }

      logger.debug(`User identified: ${userId}`);
      return { success: true, results };

    } catch (error) {
      logger.error('Error identifying user:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Track conversion
   * @param {string} conversionName - Conversion name
   * @param {object} properties - Conversion properties
   * @param {object} options - Tracking options
   * @returns {object} Tracking result
   */
  async trackConversion(conversionName, properties = {}, options = {}) {
    try {
      if (!this.config.enabled || !this.config.features.conversionTracking) {
        return { success: false, error: 'Conversion tracking disabled' };
      }

      const conversionProperties = {
        conversion: conversionName,
        value: properties.value || 0,
        currency: properties.currency || 'USD',
        ...properties
      };

      return await this.trackEvent('conversion', conversionProperties, options);

    } catch (error) {
      logger.error('Error tracking conversion:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Queue event for batch processing
   * @param {object} event - Event data
   */
  async queueEvent(event) {
    try {
      // Add event to queue for each enabled service
      for (const [serviceId, service] of this.services.entries()) {
        if (service.enabled && service.features.eventTracking) {
          const queue = this.getEventQueue(serviceId);
          queue.push({
            ...event,
            serviceId,
            queuedAt: Date.now()
          });
        }
      }

    } catch (error) {
      logger.error('Error queuing event:', error);
    }
  }

  /**
   * Get event queue for service
   * @param {string} serviceId - Service ID
   * @returns {Array} Event queue
   */
  getEventQueue(serviceId) {
    if (!this.eventQueues) {
      this.eventQueues = new Map();
    }

    if (!this.eventQueues.has(serviceId)) {
      this.eventQueues.set(serviceId, []);
    }

    return this.eventQueues.get(serviceId);
  }

  /**
   * Setup event tracking
   */
  setupEventTracking() {
    // Track page views automatically
    if (this.config.features.pageViewTracking) {
      this.trackPageView(window.location.pathname, document.title);
      
      // Track page changes for SPAs
      window.addEventListener('popstate', () => {
        this.trackPageView(window.location.pathname, document.title);
      });
    }

    // Track click events
    if (this.config.features.eventTracking) {
      document.addEventListener('click', (event) => {
        const target = event.target.closest('[data-track]');
        if (target) {
          const eventName = target.dataset.track;
          const properties = JSON.parse(target.dataset.trackProperties || '{}');
          this.trackEvent(eventName, properties);
        }
      });
    }
  }

  /**
   * Start batch processing
   */
  startBatchProcessing() {
    setInterval(() => {
      this.flushEventQueues();
    }, this.config.flushInterval);
  }

  /**
   * Flush event queues
   */
  async flushEventQueues() {
    try {
      if (!this.eventQueues) {
        return;
      }

      for (const [serviceId, queue] of this.eventQueues.entries()) {
        if (queue.length === 0) {
          continue;
        }

        const service = this.services.get(serviceId);
        if (!service || !service.enabled) {
          queue.splice(0, queue.length);
          continue;
        }

        // Process events in batches
        const batchSize = Math.min(this.config.batchSize, queue.length);
        const events = queue.splice(0, batchSize);

        await this.sendEventsToService(serviceId, events);
      }

    } catch (error) {
      logger.error('Error flushing event queues:', error);
    }
  }

  /**
   * Send events to service
   * @param {string} serviceId - Service ID
   * @param {Array} events - Array of events
   */
  async sendEventsToService(serviceId, events) {
    try {
      const service = this.services.get(serviceId);
      
      if (!service || !service.enabled) {
        return;
      }

      // Send events to service
      const result = await this.sendEventsToAnalyticsService(service, events);
      
      if (!result.success) {
        // Re-queue events for retry
        const queue = this.getEventQueue(serviceId);
        events.unshift(...events);
      }

      logger.debug(`Sent ${events.length} events to ${service.name}`);

    } catch (error) {
      logger.error('Error sending events to service:', error);
    }
  }

  /**
   * Send events to analytics service
   * @param {object} service - Service configuration
   * @param {Array} events - Array of events
   * @returns {object} Send result
   */
  async sendEventsToAnalyticsService(service, events) {
    try {
      // This would send events to the actual analytics service
      // In a real implementation, this would use the service's API
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 100));

      return { success: true };

    } catch (error) {
      logger.error('Error sending events to analytics service:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Identify user with service
   * @param {string} serviceId - Service ID
   * @param {object} identification - User identification data
   * @returns {object} Identification result
   */
  async identifyUserWithService(serviceId, identification) {
    try {
      const service = this.services.get(serviceId);
      
      if (!service || !service.enabled || !service.features.identify) {
        return { success: false, error: 'Service not available for identification' };
      }

      // This would identify the user with the actual analytics service
      // In a real implementation, this would use the service's API
      
      // Simulate API call
      await new Promise(resolve => setTimeout(resolve, 50));

      return { success: true };

    } catch (error) {
      logger.error('Error identifying user with service:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Generate report
   * @param {string} reportType - Report type
   * @param {object} options - Report options
   * @returns {object} Report result
   */
  async generateReport(reportType, options = {}) {
    try {
      const reportId = this.generateReportId();
      
      const report = {
        id: reportId,
        type: reportType,
        options,
        status: 'generating',
        createdAt: Date.now(),
        completedAt: null,
        data: null
      };

      this.reports.set(reportId, report);

      // Generate report data
      const reportData = await this.generateReportData(reportType, options);
      
      report.status = 'completed';
      report.completedAt = Date.now();
      report.data = reportData;

      this.reports.set(reportId, report);

      logger.info(`Report generated: ${reportType} (${reportId})`);
      return { success: true, reportId, data: reportData };

    } catch (error) {
      logger.error('Error generating report:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Generate report data
   * @param {string} reportType - Report type
   * @param {object} options - Report options
   * @returns {object} Report data
   */
  async generateReportData(reportType, options) {
    try {
      switch (reportType) {
        case 'events':
          return this.generateEventsReport(options);
        case 'pageViews':
          return this.generatePageViewsReport(options);
        case 'users':
          return this.generateUsersReport(options);
        case 'conversions':
          return this.generateConversionsReport(options);
        case 'realTime':
          return this.generateRealTimeReport(options);
        default:
          throw new Error(`Unknown report type: ${reportType}`);
      }

    } catch (error) {
      logger.error('Error generating report data:', error);
      throw error;
    }
  }

  /**
   * Generate events report
   * @param {object} options - Report options
   * @returns {object} Events report data
   */
  generateEventsReport(options) {
    const events = Array.from(this.events.values());
    const filteredEvents = this.filterEvents(events, options);
    
    return {
      totalEvents: filteredEvents.length,
      events: filteredEvents,
      summary: this.summarizeEvents(filteredEvents)
    };
  }

  /**
   * Generate page views report
   * @param {object} options - Report options
   * @returns {object} Page views report data
   */
  generatePageViewsReport(options) {
    const pageViewEvents = Array.from(this.events.values())
      .filter(event => event.name === 'page_view');
    
    const filteredEvents = this.filterEvents(pageViewEvents, options);
    
    return {
      totalPageViews: filteredEvents.length,
      pageViews: filteredEvents,
      summary: this.summarizePageViews(filteredEvents)
    };
  }

  /**
   * Generate users report
   * @param {object} options - Report options
   * @returns {object} Users report data
   */
  generateUsersReport(options) {
    const events = Array.from(this.events.values());
    const users = this.extractUsersFromEvents(events);
    
    return {
      totalUsers: users.length,
      users,
      summary: this.summarizeUsers(users)
    };
  }

  /**
   * Generate conversions report
   * @param {object} options - Report options
   * @returns {object} Conversions report data
   */
  generateConversionsReport(options) {
    const conversionEvents = Array.from(this.events.values())
      .filter(event => event.name === 'conversion');
    
    const filteredEvents = this.filterEvents(conversionEvents, options);
    
    return {
      totalConversions: filteredEvents.length,
      conversions: filteredEvents,
      summary: this.summarizeConversions(filteredEvents)
    };
  }

  /**
   * Generate real-time report
   * @param {object} options - Report options
   * @returns {object} Real-time report data
   */
  generateRealTimeReport(options) {
    const now = Date.now();
    const timeWindow = options.timeWindow || 300000; // 5 minutes default
    
    const recentEvents = Array.from(this.events.values())
      .filter(event => now - event.timestamp < timeWindow);
    
    return {
      timeWindow,
      activeUsers: this.getActiveUsers(recentEvents),
      currentEvents: recentEvents,
      summary: this.summarizeRealTime(recentEvents)
    };
  }

  /**
   * Filter events
   * @param {Array} events - Array of events
   * @param {object} options - Filter options
   * @returns {Array} Filtered events
   */
  filterEvents(events, options) {
    let filtered = [...events];

    if (options.dateFrom) {
      filtered = filtered.filter(event => event.timestamp >= options.dateFrom);
    }

    if (options.dateTo) {
      filtered = filtered.filter(event => event.timestamp <= options.dateTo);
    }

    if (options.eventName) {
      filtered = filtered.filter(event => event.name === options.eventName);
    }

    if (options.userId) {
      filtered = filtered.filter(event => event.userId === options.userId);
    }

    return filtered;
  }

  /**
   * Extract users from events
   * @param {Array} events - Array of events
   * @returns {Array} Array of users
   */
  extractUsersFromEvents(events) {
    const users = new Map();
    
    events.forEach(event => {
      if (event.userId && !users.has(event.userId)) {
        users.set(event.userId, {
          id: event.userId,
          firstSeen: event.timestamp,
          lastSeen: event.timestamp,
          eventCount: 1
        });
      } else if (event.userId) {
        const user = users.get(event.userId);
        user.lastSeen = Math.max(user.lastSeen, event.timestamp);
        user.eventCount++;
      }
    });

    return Array.from(users.values());
  }

  /**
   * Get active users from events
   * @param {Array} events - Array of events
   * @returns {number} Number of active users
   */
  getActiveUsers(events) {
    const activeUsers = new Set();
    
    events.forEach(event => {
      if (event.userId) {
        activeUsers.add(event.userId);
      }
    });

    return activeUsers.size;
  }

  /**
   * Summarize events
   * @param {Array} events - Array of events
   * @returns {object} Event summary
   */
  summarizeEvents(events) {
    const summary = {
      count: events.length,
      byName: {},
      byHour: {},
      byDay: {}
    };

    events.forEach(event => {
      // Count by name
      summary.byName[event.name] = (summary.byName[event.name] || 0) + 1;

      // Count by hour
      const hour = new Date(event.timestamp).getHours();
      summary.byHour[hour] = (summary.byHour[hour] || 0) + 1;

      // Count by day
      const day = new Date(event.timestamp).toDateString();
      summary.byDay[day] = (summary.byDay[day] || 0) + 1;
    });

    return summary;
  }

  /**
   * Summarize page views
   * @param {Array} pageViews - Array of page view events
   * @returns {object} Page view summary
   */
  summarizePageViews(pageViews) {
    const summary = {
      count: pageViews.length,
      uniquePages: new Set(),
      byPage: {},
      byHour: {},
      byDay: {}
    };

    pageViews.forEach(event => {
      const page = event.properties.page;
      
      // Track unique pages
      summary.uniquePages.add(page);

      // Count by page
      summary.byPage[page] = (summary.byPage[page] || 0) + 1;

      // Count by hour
      const hour = new Date(event.timestamp).getHours();
      summary.byHour[hour] = (summary.byHour[hour] || 0) + 1;

      // Count by day
      const day = new Date(event.timestamp).toDateString();
      summary.byDay[day] = (summary.byDay[day] || 0) + 1;
    });

    summary.uniquePages = summary.uniquePages.size;
    return summary;
  }

  /**
   * Summarize users
   * @param {Array} users - Array of users
   * @returns {object} User summary
   */
  summarizeUsers(users) {
    const summary = {
      total: users.length,
      newUsers: 0,
      returningUsers: 0,
      averageEvents: 0,
      retention: {}
    };

    const now = Date.now();
    const oneDayAgo = now - 24 * 60 * 60 * 1000;
    const oneWeekAgo = now - 7 * 24 * 60 * 60 * 1000;

    users.forEach(user => {
      // Classify as new or returning
      if (user.firstSeen > oneDayAgo) {
        summary.newUsers++;
      } else {
        summary.returningUsers++;
      }

      // Calculate average events
      summary.averageEvents += user.eventCount;

      // Calculate retention
      const daysActive = Math.ceil((user.lastSeen - user.firstSeen) / (24 * 60 * 60 * 1000));
      summary.retention[daysActive] = (summary.retention[daysActive] || 0) + 1;
    });

    summary.averageEvents = summary.averageEvents / users.length;
    return summary;
  }

  /**
   * Summarize conversions
   * @param {Array} conversions - Array of conversion events
   * @returns {object} Conversion summary
   */
  summarizeConversions(conversions) {
    const summary = {
      count: conversions.length,
      totalValue: 0,
      averageValue: 0,
      byConversion: {},
      byHour: {},
      byDay: {}
    };

    conversions.forEach(event => {
      const value = event.properties.value || 0;
      const conversion = event.properties.conversion;

      // Sum total value
      summary.totalValue += value;

      // Count by conversion type
      summary.byConversion[conversion] = {
        count: (summary.byConversion[conversion]?.count || 0) + 1,
        value: (summary.byConversion[conversion]?.value || 0) + value
      };

      // Count by hour
      const hour = new Date(event.timestamp).getHours();
      summary.byHour[hour] = (summary.byHour[hour] || 0) + 1;

      // Count by day
      const day = new Date(event.timestamp).toDateString();
      summary.byDay[day] = (summary.byDay[day] || 0) + 1;
    });

    summary.averageValue = summary.count > 0 ? summary.totalValue / summary.count : 0;
    return summary;
  }

  /**
   * Summarize real-time data
   * @param {Array} events - Array of recent events
   * @returns {object} Real-time summary
   */
  summarizeRealTime(events) {
    const summary = {
      eventRate: events.length / (this.config.flushInterval / 1000), // events per second
      activeUsers: this.getActiveUsers(events),
      topEvents: {},
      topPages: {}
    };

    // Count top events
    events.forEach(event => {
      summary.topEvents[event.name] = (summary.topEvents[event.name] || 0) + 1;
      
      if (event.name === 'page_view') {
        const page = event.properties.page;
        summary.topPages[page] = (summary.topPages[page] || 0) + 1;
      }
    });

    // Sort and limit to top 10
    summary.topEvents = Object.entries(summary.topEvents)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .reduce((obj, [key, value]) => ({ ...obj, [key]: value }), {});

    summary.topPages = Object.entries(summary.topPages)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 10)
      .reduce((obj, [key, value]) => ({ ...obj, [key]: value }), {});

    return summary;
  }

  /**
   * Generate event ID
   * @returns {string} Event ID
   */
  generateEventId() {
    return `evt_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate report ID
   * @returns {string} Report ID
   */
  generateReportId() {
    return `rpt_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Get analytics service
   * @param {string} serviceId - Service ID
   * @returns {object|null} Service configuration
   */
  getService(serviceId) {
    return this.services.get(serviceId) || null;
  }

  /**
   * Get all services
   * @param {object} filters - Service filters
   * @returns {Array} Array of services
   */
  getAllServices(filters = {}) {
    let services = Array.from(this.services.values());

    // Apply filters
    if (filters.enabled !== undefined) {
      services = services.filter(s => s.enabled === filters.enabled);
    }

    return services;
  }

  /**
   * Get report
   * @param {string} reportId - Report ID
   * @returns {object|null} Report data
   */
  getReport(reportId) {
    return this.reports.get(reportId) || null;
  }

  /**
   * Get analytics integrations statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalServices: this.services.size,
      enabledServices: Array.from(this.services.values()).filter(s => s.enabled).length,
      totalEvents: this.events.size,
      totalReports: this.reports.size,
      queuedEvents: this.eventQueues ? Array.from(this.eventQueues.values()).reduce((sum, queue) => sum + queue.length, 0) : 0,
      config: this.config
    };
  }
}

module.exports = { AnalyticsIntegrations };
