/**
 * =============================================================================
 *  Analytics Service
 *  Advanced analytics, metrics tracking, and reporting
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { TIME } = require('../../shared/constants');
const { buildEmbed, formatTimestamp, paginate } = require('../../shared/utils');

class AnalyticsService {
  constructor() {
    this.metrics = new Map(); // guildId -> metrics data
    this.eventBuffer = []; // Buffer for batch processing
    this.config = {
      enabled: true,
      batchSize: 100,
      flushInterval: 60000, // 1 minute
      retentionDays: 365,
      realTimeUpdates: true
    };
  }

  /**
   * Initialize analytics service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load historical metrics
      await this.loadMetrics();
      
      // Start batch processing
      this.startBatchProcessing();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Analytics service initialized');
    } catch (error) {
      logger.error('Failed to initialize analytics service:', error);
      throw error;
    }
  }

  /**
   * Load analytics configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('analytics_config', {
        enabled: true,
        batchSize: 100,
        flushInterval: 60000,
        retentionDays: 365,
        realTimeUpdates: true,
        trackedEvents: [
          'message_sent',
          'voice_join',
          'voice_leave',
          'command_used',
          'reaction_added',
          'member_join',
          'member_leave',
          'ticket_created',
          'moderation_action',
          'level_up',
          'premium_upgrade'
        ],
        aggregationLevels: ['hour', 'day', 'week', 'month']
      });

      this.config = { ...this.config, ...config };
      logger.debug('Analytics configuration loaded');
    } catch (error) {
      logger.error('Error loading analytics configuration:', error);
    }
  }

  /**
   * Load metrics from database
   */
  async loadMetrics() {
    try {
      const jsonStore = getService('jsonStore');
      const metrics = await jsonStore.read('analytics_metrics', {});
      
      for (const [guildId, guildMetrics] of Object.entries(metrics)) {
        this.metrics.set(guildId, guildMetrics);
      }
      
      logger.debug(`Loaded metrics for ${this.metrics.size} guilds`);
    } catch (error) {
      logger.error('Error loading metrics:', error);
    }
  }

  /**
   * Track analytics event
   * @param {string} guildId - Guild ID
   * @param {string} eventType - Event type
   * @param {object} data - Event data
   */
  trackEvent(guildId, eventType, data = {}) {
    try {
      if (!this.config.enabled) return;
      if (!this.config.trackedEvents.includes(eventType)) return;

      const event = {
        guildId,
        eventType,
        timestamp: Date.now(),
        data
      };

      // Add to buffer for batch processing
      this.eventBuffer.push(event);

      // Process immediately if real-time updates are enabled
      if (this.config.realTimeUpdates) {
        this.processEvent(event);
      }

      logger.debug(`Tracked analytics event: ${eventType} for guild ${guildId}`);

    } catch (error) {
      logger.error('Error tracking analytics event:', error);
    }
  }

  /**
   * Process individual event
   * @param {object} event - Event data
   */
  processEvent(event) {
    try {
      const { guildId, eventType, timestamp, data } = event;
      
      // Get or create guild metrics
      if (!this.metrics.has(guildId)) {
        this.metrics.set(guildId, this.createGuildMetrics(guildId));
      }

      const metrics = this.metrics.get(guildId);

      // Update event counters
      metrics.events[eventType] = (metrics.events[eventType] || 0) + 1;

      // Update specific metrics based on event type
      switch (eventType) {
        case 'message_sent':
          this.updateMessageMetrics(metrics, data);
          break;
        case 'voice_join':
        case 'voice_leave':
          this.updateVoiceMetrics(metrics, data);
          break;
        case 'command_used':
          this.updateCommandMetrics(metrics, data);
          break;
        case 'member_join':
        case 'member_leave':
          this.updateMemberMetrics(metrics, data);
          break;
        case 'ticket_created':
          this.updateTicketMetrics(metrics, data);
          break;
        case 'moderation_action':
          this.updateModerationMetrics(metrics, data);
          break;
        case 'level_up':
          this.updateLevelMetrics(metrics, data);
          break;
        case 'premium_upgrade':
          this.updatePremiumMetrics(metrics, data);
          break;
      }

      // Update last activity timestamp
      metrics.lastActivity = timestamp;

    } catch (error) {
      logger.error('Error processing event:', error);
    }
  }

  /**
   * Create guild metrics object
   * @param {string} guildId - Guild ID
   * @returns {object} Guild metrics
   */
  createGuildMetrics(guildId) {
    return {
      guildId,
      createdAt: Date.now(),
      lastActivity: Date.now(),
      events: {},
      messages: {
        total: 0,
        today: 0,
        thisWeek: 0,
        thisMonth: 0,
        averageLength: 0,
        characters: 0
      },
      voice: {
        totalMinutes: 0,
        todayMinutes: 0,
        thisWeekMinutes: 0,
        thisMonthMinutes: 0,
        activeUsers: new Set(),
        peakUsers: 0
      },
      commands: {
        total: 0,
        today: 0,
        thisWeek: 0,
        thisMonth: 0,
        popular: new Map()
      },
      members: {
        joins: 0,
        leaves: 0,
        current: 0,
        peak: 0,
        growth: 0
      },
      tickets: {
        created: 0,
        closed: 0,
        active: 0,
        averageResponseTime: 0,
        satisfaction: 0
      },
      moderation: {
        actions: 0,
        warnings: 0,
        kicks: 0,
        bans: 0,
        mutes: 0
      },
      levels: {
        levelUps: 0,
        totalXP: 0,
        averageLevel: 0,
        topUsers: []
      },
      premium: {
        upgrades: 0,
        revenue: 0,
        activeSubscriptions: 0,
        churnRate: 0
      }
    };
  }

  /**
   * Update message metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Message data
   */
  updateMessageMetrics(metrics, data) {
    metrics.messages.total++;
    metrics.messages.characters += data.contentLength || 0;
    
    // Update time-based counters
    const now = Date.now();
    const todayStart = new Date().setHours(0, 0, 0, 0);
    const weekStart = now - (7 * TIME.DAY);
    const monthStart = now - (30 * TIME.DAY);
    
    if (data.timestamp > todayStart) metrics.messages.today++;
    if (data.timestamp > weekStart) metrics.messages.thisWeek++;
    if (data.timestamp > monthStart) metrics.messages.thisMonth++;
    
    // Update average length
    metrics.messages.averageLength = metrics.messages.characters / metrics.messages.total;
  }

  /**
   * Update voice metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Voice data
   */
  updateVoiceMetrics(metrics, data) {
    if (data.eventType === 'voice_join') {
      metrics.voice.activeUsers.add(data.userId);
      metrics.voice.peakUsers = Math.max(metrics.voice.peakUsers, metrics.voice.activeUsers.size);
    } else if (data.eventType === 'voice_leave') {
      metrics.voice.activeUsers.delete(data.userId);
      metrics.voice.totalMinutes += data.duration || 0;
      
      // Update time-based counters
      const now = Date.now();
      const todayStart = new Date().setHours(0, 0, 0, 0);
      const weekStart = now - (7 * TIME.DAY);
      const monthStart = now - (30 * TIME.DAY);
      
      if (data.timestamp > todayStart) metrics.voice.todayMinutes += data.duration || 0;
      if (data.timestamp > weekStart) metrics.voice.thisWeekMinutes += data.duration || 0;
      if (data.timestamp > monthStart) metrics.voice.thisMonthMinutes += data.duration || 0;
    }
  }

  /**
   * Update command metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Command data
   */
  updateCommandMetrics(metrics, data) {
    metrics.commands.total++;
    
    // Track popular commands
    const commandName = data.commandName || 'unknown';
    metrics.commands.popular.set(commandName, (metrics.commands.popular.get(commandName) || 0) + 1);
    
    // Update time-based counters
    const now = Date.now();
    const todayStart = new Date().setHours(0, 0, 0, 0);
    const weekStart = now - (7 * TIME.DAY);
    const monthStart = now - (30 * TIME.DAY);
    
    if (data.timestamp > todayStart) metrics.commands.today++;
    if (data.timestamp > weekStart) metrics.commands.thisWeek++;
    if (data.timestamp > monthStart) metrics.commands.thisMonth++;
  }

  /**
   * Update member metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Member data
   */
  updateMemberMetrics(metrics, data) {
    if (data.eventType === 'member_join') {
      metrics.members.joins++;
      metrics.members.current++;
      metrics.members.peak = Math.max(metrics.members.peak, metrics.members.current);
    } else if (data.eventType === 'member_leave') {
      metrics.members.leaves++;
      metrics.members.current = Math.max(0, metrics.members.current - 1);
    }
    
    // Calculate growth rate
    const totalEvents = metrics.members.joins + metrics.members.leaves;
    metrics.members.growth = totalEvents > 0 ? ((metrics.members.joins - metrics.members.leaves) / totalEvents) * 100 : 0;
  }

  /**
   * Update ticket metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Ticket data
   */
  updateTicketMetrics(metrics, data) {
    if (data.eventType === 'ticket_created') {
      metrics.tickets.created++;
      metrics.tickets.active++;
    } else if (data.eventType === 'ticket_closed') {
      metrics.tickets.closed++;
      metrics.tickets.active = Math.max(0, metrics.tickets.active - 1);
      
      // Update response time and satisfaction
      if (data.responseTime) {
        const totalTime = metrics.tickets.averageResponseTime * (metrics.tickets.closed - 1) + data.responseTime;
        metrics.tickets.averageResponseTime = totalTime / metrics.tickets.closed;
      }
      
      if (data.satisfaction) {
        const totalSatisfaction = metrics.tickets.satisfaction * (metrics.tickets.closed - 1) + data.satisfaction;
        metrics.tickets.satisfaction = totalSatisfaction / metrics.tickets.closed;
      }
    }
  }

  /**
   * Update moderation metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Moderation data
   */
  updateModerationMetrics(metrics, data) {
    metrics.moderation.actions++;
    
    switch (data.action) {
      case 'warning':
        metrics.moderation.warnings++;
        break;
      case 'kick':
        metrics.moderation.kicks++;
        break;
      case 'ban':
        metrics.moderation.bans++;
        break;
      case 'mute':
        metrics.moderation.mutes++;
        break;
    }
  }

  /**
   * Update level metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Level data
   */
  updateLevelMetrics(metrics, data) {
    metrics.levels.levelUps++;
    metrics.levels.totalXP += data.xpGained || 0;
    
    // Update average level (simplified)
    metrics.levels.averageLevel = data.newLevel || metrics.levels.averageLevel;
    
    // Update top users (placeholder)
    if (data.userId && data.level) {
      metrics.levels.topUsers.push({
        userId: data.userId,
        level: data.level,
        timestamp: data.timestamp
      });
      
      // Keep only top 100
      metrics.levels.topUsers = metrics.levels.topUsers
        .sort((a, b) => b.level - a.level)
        .slice(0, 100);
    }
  }

  /**
   * Update premium metrics
   * @param {object} metrics - Guild metrics
   * @param {object} data - Premium data
   */
  updatePremiumMetrics(metrics, data) {
    metrics.premium.upgrades++;
    metrics.premium.revenue += data.amount || 0;
    metrics.premium.activeSubscriptions++;
  }

  /**
   * Get guild analytics
   * @param {string} guildId - Guild ID
   * @param {string} timeRange - Time range ('day', 'week', 'month', 'year')
   * @returns {object} Analytics data
   */
  getGuildAnalytics(guildId, timeRange = 'week') {
    try {
      const metrics = this.metrics.get(guildId);
      if (!metrics) {
        return this.createGuildMetrics(guildId);
      }

      // Filter data based on time range
      const filteredMetrics = this.filterMetricsByTimeRange(metrics, timeRange);
      
      return {
        ...filteredMetrics,
        timeRange,
        generatedAt: Date.now()
      };

    } catch (error) {
      logger.error('Error getting guild analytics:', error);
      return null;
    }
  }

  /**
   * Filter metrics by time range
   * @param {object} metrics - Full metrics
   * @param {string} timeRange - Time range
   * @returns {object} Filtered metrics
   */
  filterMetricsByTimeRange(metrics, timeRange) {
    const now = Date.now();
    let cutoffTime;

    switch (timeRange) {
      case 'day':
        cutoffTime = new Date().setHours(0, 0, 0, 0);
        break;
      case 'week':
        cutoffTime = now - (7 * TIME.DAY);
        break;
      case 'month':
        cutoffTime = now - (30 * TIME.DAY);
        break;
      case 'year':
        cutoffTime = now - (365 * TIME.DAY);
        break;
      default:
        cutoffTime = now - (7 * TIME.DAY);
    }

    // This would filter events by timestamp in a real implementation
    // For now, return the current metrics with time-based counters
    return {
      ...metrics,
      messages: {
        total: timeRange === 'day' ? metrics.messages.today : 
               timeRange === 'week' ? metrics.messages.thisWeek :
               timeRange === 'month' ? metrics.messages.thisMonth :
               metrics.messages.total,
        averageLength: metrics.messages.averageLength
      },
      voice: {
        totalMinutes: timeRange === 'day' ? metrics.voice.todayMinutes :
                    timeRange === 'week' ? metrics.voice.thisWeekMinutes :
                    timeRange === 'month' ? metrics.voice.thisMonthMinutes :
                    metrics.voice.totalMinutes,
        activeUsers: metrics.voice.activeUsers.size,
        peakUsers: metrics.voice.peakUsers
      },
      commands: {
        total: timeRange === 'day' ? metrics.commands.today :
               timeRange === 'week' ? metrics.commands.thisWeek :
               timeRange === 'month' ? metrics.commands.thisMonth :
               metrics.commands.total,
        popular: Array.from(metrics.commands.popular.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
      }
    };
  }

  /**
   * Create analytics embed
   * @param {object} analytics - Analytics data
   * @param {Guild} guild - Discord guild
   * @returns {EmbedBuilder} Discord embed
   */
  createAnalyticsEmbed(analytics, guild) {
    const fields = [
      {
        name: '📊 Server Overview',
        value: `**Members:** ${analytics.members.current}\n**Peak:** ${analytics.members.peak}\n**Growth:** ${analytics.members.growth.toFixed(1)}%`,
        inline: true
      },
      {
        name: '💬 Activity',
        value: `**Messages:** ${analytics.messages.total.toLocaleString()}\n**Avg Length:** ${analytics.messages.averageLength.toFixed(0)} chars\n**Commands:** ${analytics.commands.total}`,
        inline: true
      },
      {
        name: '🎤 Voice Activity',
        value: `**Total Minutes:** ${analytics.voice.totalMinutes.toLocaleString()}\n**Active Users:** ${analytics.voice.activeUsers}\n**Peak Users:** ${analytics.voice.peakUsers}`,
        inline: true
      }
    ];

    // Add top commands if available
    if (analytics.commands.popular && analytics.commands.popular.length > 0) {
      const topCommands = analytics.commands.popular
        .slice(0, 5)
        .map(([cmd, count]) => `• ${cmd}: ${count}`)
        .join('\n');

      fields.push({
        name: '⚡ Top Commands',
        value: topCommands,
        inline: false
      });
    }

    // Add premium stats if available
    if (analytics.premium.upgrades > 0) {
      fields.push({
        name: '💎 Premium',
        value: `**Upgrades:** ${analytics.premium.upgrades}\n**Revenue:** $${analytics.premium.revenue.toFixed(2)}\n**Active:** ${analytics.premium.activeSubscriptions}`,
        inline: true
      });
    }

    return buildEmbed({
      type: 'info',
      title: `📈 Analytics - ${guild.name}`,
      description: `Analytics for the ${analytics.timeRange}`,
      fields,
      thumbnail: { url: guild.iconURL() },
      timestamp: true,
      footer: { text: `Generated at ${formatTimestamp(analytics.generatedAt, 'short')}` }
    });
  }

  /**
   * Generate detailed report
   * @param {string} guildId - Guild ID
   * @param {string} timeRange - Time range
   * @returns {object} Detailed report
   */
  generateDetailedReport(guildId, timeRange = 'month') {
    try {
      const analytics = this.getGuildAnalytics(guildId, timeRange);
      
      return {
        guildId,
        timeRange,
        generatedAt: Date.now(),
        summary: {
          totalEvents: Object.values(analytics.events).reduce((sum, count) => sum + count, 0),
          engagementRate: this.calculateEngagementRate(analytics),
          activityScore: this.calculateActivityScore(analytics)
        },
        breakdown: {
          messages: analytics.messages,
          voice: analytics.voice,
          commands: analytics.commands,
          members: analytics.members,
          tickets: analytics.tickets,
          moderation: analytics.moderation,
          levels: analytics.levels,
          premium: analytics.premium
        },
        trends: this.calculateTrends(analytics),
        recommendations: this.generateRecommendations(analytics)
      };

    } catch (error) {
      logger.error('Error generating detailed report:', error);
      return null;
    }
  }

  /**
   * Calculate engagement rate
   * @param {object} analytics - Analytics data
   * @returns {number} Engagement rate percentage
   */
  calculateEngagementRate(analytics) {
    const activeUsers = analytics.voice.activeUsers.size;
    const totalUsers = analytics.members.current;
    
    if (totalUsers === 0) return 0;
    
    return Math.round((activeUsers / totalUsers) * 100);
  }

  /**
   * Calculate activity score
   * @param {object} analytics - Analytics data
   * @returns {number} Activity score (0-100)
   */
  calculateActivityScore(analytics) {
    const messageScore = Math.min(100, (analytics.messages.total / 1000) * 100);
    const voiceScore = Math.min(100, (analytics.voice.totalMinutes / 1000) * 100);
    const commandScore = Math.min(100, (analytics.commands.total / 100) * 100);
    
    return Math.round((messageScore + voiceScore + commandScore) / 3);
  }

  /**
   * Calculate trends
   * @param {object} analytics - Analytics data
   * @returns {object} Trend data
   */
  calculateTrends(analytics) {
    // This would compare current data with historical data
    // For now, return placeholder trends
    return {
      messages: 'increasing',
      voice: 'stable',
      commands: 'increasing',
      members: 'stable'
    };
  }

  /**
   * Generate recommendations
   * @param {object} analytics - Analytics data
   * @returns {Array} Array of recommendations
   */
  generateRecommendations(analytics) {
    const recommendations = [];
    
    if (analytics.engagementRate < 20) {
      recommendations.push({
        type: 'engagement',
        priority: 'high',
        title: 'Low Engagement',
        description: 'Consider running events or contests to increase member engagement.'
      });
    }
    
    if (analytics.activityScore < 30) {
      recommendations.push({
        type: 'activity',
        priority: 'medium',
        title: 'Low Activity',
        description: 'Server activity is low. Try creating more interactive channels or bots.'
      });
    }
    
    if (analytics.commands.total < 50) {
      recommendations.push({
        type: 'commands',
        priority: 'low',
        title: 'Low Command Usage',
        description: 'Members may not be aware of available commands. Consider creating a help guide.'
      });
    }
    
    return recommendations;
  }

  /**
   * Start batch processing
   */
  startBatchProcessing() {
    setInterval(() => {
      this.flushEventBuffer();
    }, this.config.flushInterval);
  }

  /**
   * Flush event buffer
   */
  async flushEventBuffer() {
    try {
      if (this.eventBuffer.length === 0) return;

      const events = this.eventBuffer.splice(0, this.config.batchSize);
      
      // Process events in batch
      for (const event of events) {
        this.processEvent(event);
      }

      // Save to database
      await this.saveMetrics();

      logger.debug(`Flushed ${events.length} analytics events`);

    } catch (error) {
      logger.error('Error flushing event buffer:', error);
    }
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    // Clean up old data daily
    setInterval(async () => {
      await this.cleanupOldData();
    }, 24 * TIME.HOUR);
  }

  /**
   * Clean up old data
   */
  async cleanupOldData() {
    try {
      const cutoffTime = Date.now() - (this.config.retentionDays * TIME.DAY);
      let cleanedCount = 0;

      for (const [guildId, metrics] of this.metrics.entries()) {
        // Clean up old events (placeholder)
        // In a real implementation, this would remove old event data
        cleanedCount++;
      }

      if (cleanedCount > 0) {
        await this.saveMetrics();
        logger.info(`Cleaned up old analytics data for ${cleanedCount} guilds`);
      }

    } catch (error) {
      logger.error('Error cleaning up old data:', error);
    }
  }

  /**
   * Save metrics to database
   */
  async saveMetrics() {
    try {
      const jsonStore = getService('jsonStore');
      const metricsData = {};
      
      for (const [guildId, metrics] of this.metrics.entries()) {
        metricsData[guildId] = metrics;
      }
      
      await jsonStore.write('analytics_metrics', metricsData);
    } catch (error) {
      logger.error('Error saving metrics:', error);
    }
  }

  /**
   * Get analytics statistics
   * @returns {object} Analytics statistics
   */
  getStatistics() {
    return {
      trackedGuilds: this.metrics.size,
      eventBufferSize: this.eventBuffer.length,
      config: this.config
    };
  }
}

module.exports = { AnalyticsService };
