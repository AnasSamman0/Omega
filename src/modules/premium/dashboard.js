/**
 * =============================================================================
 *  Dashboard Service
 *  Premium dashboard, reporting tools, and web interface
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class DashboardService {
  constructor() {
    this.dashboardData = new Map(); // userId -> dashboard data
    this.reports = new Map(); // reportId -> report data
    this.widgets = new Map(); // widgetId -> widget configuration
    this.config = {
      enabled: true,
      port: 3000,
      host: 'localhost',
      authRequired: true,
      sessionTimeout: 3600000, // 1 hour
      maxReports: 100,
      refreshInterval: 30000 // 30 seconds
    };
  }

  /**
   * Initialize dashboard service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load dashboard data
      await this.loadDashboardData();
      
      // Load reports
      await this.loadReports();
      
      // Load widgets
      await this.loadWidgets();
      
      // Start data refresh
      this.startDataRefresh();
      
      logger.info('Dashboard service initialized');
    } catch (error) {
      logger.error('Failed to initialize dashboard service:', error);
      throw error;
    }
  }

  /**
   * Load dashboard configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('dashboard_config', {
        enabled: true,
        port: 3000,
        host: 'localhost',
        authRequired: true,
        sessionTimeout: 3600000,
        maxReports: 100,
        refreshInterval: 30000,
        themes: ['light', 'dark', 'auto'],
        defaultWidgets: [
          'overview_stats',
          'user_activity',
          'revenue_chart',
          'subscription_status',
          'feature_usage',
          'server_performance'
        ]
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard configuration:', error);
    }
  }

  /**
   * Load dashboard data
   */
  async loadDashboardData() {
    try {
      const jsonStore = getService('jsonStore');
      const dashboardData = await jsonStore.read('dashboard_data', {});
      
      for (const [userId, data] of Object.entries(dashboardData)) {
        this.dashboardData.set(userId, data);
      }
      
      logger.debug(`Loaded dashboard data for ${this.dashboardData.size} users`);
    } catch (error) {
      logger.error('Error loading dashboard data:', error);
    }
  }

  /**
   * Load reports
   */
  async loadReports() {
    try {
      const jsonStore = getService('jsonStore');
      const reports = await jsonStore.read('dashboard_reports', {});
      
      for (const [reportId, report] of Object.entries(reports)) {
        this.reports.set(reportId, report);
      }
      
      logger.debug(`Loaded ${this.reports.size} dashboard reports`);
    } catch (error) {
      logger.error('Error loading reports:', error);
    }
  }

  /**
   * Load widgets
   */
  async loadWidgets() {
    try {
      const jsonStore = getService('jsonStore');
      const widgets = await jsonStore.read('dashboard_widgets', {});
      
      for (const [widgetId, widget] of Object.entries(widgets)) {
        this.widgets.set(widgetId, widget);
      }
      
      logger.debug(`Loaded ${this.widgets.size} dashboard widgets`);
    } catch (error) {
      logger.error('Error loading widgets:', error);
    }
  }

  /**
   * Get dashboard data for user
   * @param {string} userId - User ID
   * @returns {object} Dashboard data
   */
  async getDashboardData(userId) {
    try {
      if (!this.dashboardData.has(userId)) {
        this.dashboardData.set(userId, this.createDefaultDashboard(userId));
      }

      const dashboardData = this.dashboardData.get(userId);
      
      // Refresh live data
      await this.refreshDashboardData(userId, dashboardData);
      
      return dashboardData;

    } catch (error) {
      logger.error('Error getting dashboard data:', error);
      return this.createDefaultDashboard(userId);
    }
  }

  /**
   * Create default dashboard configuration
   * @param {string} userId - User ID
   * @returns {object} Default dashboard data
   */
  createDefaultDashboard(userId) {
    return {
      userId,
      theme: 'auto',
      layout: 'grid',
      widgets: this.config.defaultWidgets,
      customWidgets: [],
      filters: {
        timeRange: 'week',
        guildId: null,
        features: []
      },
      preferences: {
        autoRefresh: true,
        refreshInterval: this.config.refreshInterval,
        notifications: true,
        compactMode: false
      },
      lastAccess: Date.now(),
      createdAt: Date.now()
    };
  }

  /**
   * Refresh dashboard data
   * @param {string} userId - User ID
   * @param {object} dashboardData - Dashboard data
   */
  async refreshDashboardData(userId, dashboardData) {
    try {
      const premiumService = getService('premiumService');
      const analyticsService = getService('analyticsService');
      const featuresService = getService('featuresService');
      const subscriptionService = getService('subscriptionService');

      // Get user's premium status
      const isPremium = premiumService.isUserPremium(userId);
      const userTier = premiumService.getUserTier(userId);
      const subscription = subscriptionService.getActiveSubscription(userId);

      // Get analytics data
      const analyticsData = await this.getAnalyticsData(userId, dashboardData.filters);

      // Get feature usage data
      const featureUsage = await this.getFeatureUsageData(userId);

      // Get subscription data
      const subscriptionData = subscription ? {
        status: subscription.status,
        tier: subscription.tier,
        billingCycle: subscription.billingCycle,
        nextBilling: subscription.currentPeriodEnd,
        autoRenew: subscription.autoRenew
      } : null;

      // Update dashboard data
      dashboardData.overview = {
        isPremium,
        userTier,
        subscription: subscriptionData,
        totalRevenue: analyticsData.revenue || 0,
        activeUsers: analyticsData.activeUsers || 0,
        totalUsage: analyticsData.totalUsage || 0
      };

      dashboardData.analytics = analyticsData;
      dashboardData.features = featureUsage;
      dashboardData.lastRefresh = Date.now();
      dashboardData.lastAccess = Date.now();

      // Save updated data
      await this.saveDashboardData(userId, dashboardData);

    } catch (error) {
      logger.error('Error refreshing dashboard data:', error);
    }
  }

  /**
   * Get analytics data for dashboard
   * @param {string} userId - User ID
   * @param {object} filters - Data filters
   * @returns {object} Analytics data
   */
  async getAnalyticsData(userId, filters) {
    try {
      const analyticsService = getService('analyticsService');
      
      if (filters.guildId) {
        // Return specific guild analytics
        return analyticsService.getGuildAnalytics(filters.guildId, filters.timeRange);
      }

      // Return aggregated analytics for all user's guilds
      const premiumService = getService('premiumService');
      const userGuilds = await this.getUserGuilds(userId);
      
      let totalRevenue = 0;
      let totalActiveUsers = 0;
      let totalUsage = 0;
      const guildAnalytics = [];

      for (const guildId of userGuilds) {
        if (premiumService.isGuildPremium(guildId)) {
          const analytics = analyticsService.getGuildAnalytics(guildId, filters.timeRange);
          
          totalRevenue += analytics.premium?.revenue || 0;
          totalActiveUsers += analytics.members?.current || 0;
          totalUsage += analytics.commands?.total || 0;
          
          guildAnalytics.push({
            guildId,
            guildName: analytics.guildName,
            revenue: analytics.premium?.revenue || 0,
            activeUsers: analytics.members?.current || 0,
            usage: analytics.commands?.total || 0
          });
        }
      }

      return {
        timeRange: filters.timeRange,
        totalRevenue,
        totalActiveUsers,
        totalUsage,
        guilds: guildAnalytics,
        generatedAt: Date.now()
      };

    } catch (error) {
      logger.error('Error getting analytics data:', error);
      return {};
    }
  }

  /**
   * Get feature usage data
   * @param {string} userId - User ID
   * @returns {object} Feature usage data
   */
  async getFeatureUsageData(userId) {
    try {
      const featuresService = getService('featuresService');
      const accessibleFeatures = featuresService.getUserAccessibleFeatures(userId, null);
      
      const usageData = {};
      for (const feature of accessibleFeatures) {
        usageData[feature.id] = {
          name: feature.name,
          category: feature.category,
          usage: feature.usage || 0,
          limit: feature.usage?.limit || null,
          percentage: feature.usage?.limit ? (feature.usage / feature.usage.limit) * 100 : null
        };
      }

      return usageData;

    } catch (error) {
      logger.error('Error getting feature usage data:', error);
      return {};
    }
  }

  /**
   * Get user's guilds
   * @param {string} userId - User ID
   * @returns {Array} Array of guild IDs
   */
  async getUserGuilds(userId) {
    try {
      const client = getService('bot').getClient();
      const user = await client.users.fetch(userId).catch(() => null);
      
      if (!user) return [];

      // Get guilds where user has admin permissions
      const guilds = client.guilds.cache.filter(guild => {
        const member = guild.members.cache.get(userId);
        return member && member.permissions.has('Administrator');
      });

      return guilds.map(guild => guild.id);

    } catch (error) {
      logger.error('Error getting user guilds:', error);
      return [];
    }
  }

  /**
   * Create report
   * @param {string} userId - User ID
   * @param {object} reportData - Report configuration
   * @returns {object} Report creation result
   */
  async createReport(userId, reportData) {
    try {
      const reportId = `rpt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      
      const report = {
        id: reportId,
        userId,
        ...reportData,
        status: 'generating',
        createdAt: Date.now(),
        completedAt: null,
        data: null,
        error: null
      };

      this.reports.set(reportId, report);
      await this.saveReport(reportId, report);

      // Generate report data
      await this.generateReportData(reportId, report);

      logger.info(`Created report ${reportId} for user ${userId}`);

      return { success: true, report };

    } catch (error) {
      logger.error('Error creating report:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Generate report data
   * @param {string} reportId - Report ID
   * @param {object} report - Report configuration
   */
  async generateReportData(reportId, report) {
    try {
      let data = null;
      let error = null;

      switch (report.type) {
        case 'analytics':
          data = await this.generateAnalyticsReport(report);
          break;
        case 'financial':
          data = await this.generateFinancialReport(report);
          break;
        case 'usage':
          data = await this.generateUsageReport(report);
          break;
        case 'custom':
          data = await this.generateCustomReport(report);
          break;
        default:
          error = 'Unknown report type';
      }

      // Update report
      report.status = error ? 'failed' : 'completed';
      report.completedAt = Date.now();
      report.data = data;
      report.error = error;

      this.reports.set(reportId, report);
      await this.saveReport(reportId, report);

    } catch (error) {
      logger.error('Error generating report data:', error);
      
      // Update report with error
      report.status = 'failed';
      report.completedAt = Date.now();
      report.error = error.message;

      this.reports.set(reportId, report);
      await this.saveReport(reportId, report);
    }
  }

  /**
   * Generate analytics report
   * @param {object} report - Report configuration
   * @returns {object} Analytics report data
   */
  async generateAnalyticsReport(report) {
    const analyticsService = getService('analyticsService');
    
    if (report.guildId) {
      return analyticsService.generateDetailedReport(report.guildId, report.timeRange);
    }

    // Generate aggregated report for all guilds
    const userGuilds = await this.getUserGuilds(report.userId);
    const guildReports = [];

    for (const guildId of userGuilds) {
      const guildReport = analyticsService.generateDetailedReport(guildId, report.timeRange);
      guildReports.push(guildReport);
    }

    return {
      type: 'analytics',
      timeRange: report.timeRange,
      guilds: guildReports,
      summary: this.summarizeGuildReports(guildReports),
      generatedAt: Date.now()
    };
  }

  /**
   * Generate financial report
   * @param {object} report - Report configuration
   * @returns {object} Financial report data
   */
  async generateFinancialReport(report) {
    const subscriptionService = getService('subscriptionService');
    const billingHistory = subscriptionService.getBillingHistory(report.userId, 1000);
    
    const transactions = billingHistory.filter(entry => {
      const entryDate = new Date(entry.timestamp);
      const startDate = new Date(report.startDate);
      const endDate = new Date(report.endDate);
      
      return entryDate >= startDate && entryDate <= endDate;
    });

    const revenue = transactions
      .filter(t => t.type === 'subscription_created' || t.type === 'subscription_renewed')
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    const refunds = transactions
      .filter(t => t.type === 'refund')
      .reduce((sum, t) => sum + (t.amount || 0), 0);

    return {
      type: 'financial',
      period: {
        start: report.startDate,
        end: report.endDate
      },
      transactions,
      revenue,
      refunds,
      netRevenue: revenue - refunds,
      generatedAt: Date.now()
    };
  }

  /**
   * Generate usage report
   * @param {object} report - Report configuration
   * @returns {object} Usage report data
   */
  async generateUsageReport(report) {
    const featuresService = getService('featuresService');
    const accessibleFeatures = featuresService.getUserAccessibleFeatures(report.userId, report.guildId);
    
    const usageData = {};
    for (const feature of accessibleFeatures) {
      usageData[feature.id] = {
        name: feature.name,
        category: feature.category,
        usage: feature.usage || 0,
        limit: feature.usage?.limit || null,
        efficiency: feature.usage?.limit ? (feature.usage / feature.usage.limit) * 100 : null
      };
    }

    return {
      type: 'usage',
      period: report.timeRange,
      features: usageData,
      summary: this.summarizeUsageData(usageData),
      generatedAt: Date.now()
    };
  }

  /**
   * Generate custom report
   * @param {object} report - Report configuration
   * @returns {object} Custom report data
   */
  async generateCustomReport(report) {
    // This would execute custom report logic
    return {
      type: 'custom',
      configuration: report.customConfig,
      data: 'Custom report data would be generated here',
      generatedAt: Date.now()
    };
  }

  /**
   * Summarize guild reports
   * @param {Array} guildReports - Array of guild reports
   * @returns {object} Summary data
   */
  summarizeGuildReports(guildReports) {
    const summary = {
      totalGuilds: guildReports.length,
      totalRevenue: 0,
      totalUsers: 0,
      totalMessages: 0,
      totalCommands: 0
    };

    for (const report of guildReports) {
      if (report.summary) {
        summary.totalRevenue += report.summary.revenue || 0;
        summary.totalUsers += report.summary.totalUsers || 0;
        summary.totalMessages += report.summary.totalMessages || 0;
        summary.totalCommands += report.summary.totalCommands || 0;
      }
    }

    return summary;
  }

  /**
   * Summarize usage data
   * @param {object} usageData - Usage data
   * @returns {object} Summary data
   */
  summarizeUsageData(usageData) {
    const features = Object.values(usageData);
    
    return {
      totalFeatures: features.length,
      totalUsage: features.reduce((sum, f) => sum + f.usage, 0),
      averageUsage: features.length > 0 ? features.reduce((sum, f) => sum + f.usage, 0) / features.length : 0,
      mostUsed: features.reduce((max, f) => f.usage > (max?.usage || 0) ? f : max, null),
      leastUsed: features.reduce((min, f) => f.usage < (min?.usage || Infinity) ? f : min, null)
    };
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
   * Get user reports
   * @param {string} userId - User ID
   * @param {number} limit - Number of reports to return
   * @returns {Array} Array of reports
   */
  getUserReports(userId, limit = 50) {
    return Array.from(this.reports.values())
      .filter(report => report.userId === userId)
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit);
  }

  /**
   * Delete report
   * @param {string} reportId - Report ID
   * @param {string} userId - User ID (for authorization)
   * @returns {object} Deletion result
   */
  async deleteReport(reportId, userId) {
    try {
      const report = this.reports.get(reportId);
      if (!report) {
        return { success: false, reason: 'report_not_found' };
      }

      if (report.userId !== userId) {
        return { success: false, reason: 'unauthorized' };
      }

      this.reports.delete(reportId);
      await this.saveReport(reportId, null);

      logger.info(`Deleted report ${reportId}`);

      return { success: true };

    } catch (error) {
      logger.error('Error deleting report:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Update dashboard preferences
   * @param {string} userId - User ID
   * @param {object} preferences - New preferences
   */
  async updateDashboardPreferences(userId, preferences) {
    try {
      if (!this.dashboardData.has(userId)) {
        this.dashboardData.set(userId, this.createDefaultDashboard(userId));
      }

      const dashboardData = this.dashboardData.get(userId);
      Object.assign(dashboardData.preferences, preferences);
      dashboardData.updatedAt = Date.now();

      await this.saveDashboardData(userId, dashboardData);

      logger.info(`Updated dashboard preferences for user ${userId}`);

    } catch (error) {
      logger.error('Error updating dashboard preferences:', error);
    }
  }

  /**
   * Create dashboard embed
   * @param {object} dashboardData - Dashboard data
   * @param {User} user - Discord user
   * @returns {EmbedBuilder} Discord embed
   */
  createDashboardEmbed(dashboardData, user) {
    const overview = dashboardData.overview;
    
    const fields = [
      {
        name: '👑 Premium Status',
        value: overview.isPremium ? `✅ ${overview.userTier}` : '❌ Free',
        inline: true
      },
      {
        name: '💰 Revenue',
        value: `$${overview.totalRevenue.toFixed(2)}`,
        inline: true
      },
      {
        name: '👥 Active Users',
        value: overview.totalUsers.toLocaleString(),
        inline: true
      }
    ];

    if (overview.subscription) {
      fields.push({
        name: '📅 Next Billing',
        value: formatTimestamp(overview.subscription.nextBilling),
        inline: true
      });
    }

    return buildEmbed({
      type: 'info',
      title: '📊 Premium Dashboard',
      description: `Here's your premium dashboard overview, ${user.username}!`,
      fields,
      thumbnail: { url: user.displayAvatarURL() },
      timestamp: true,
      footer: { text: `Last updated: ${formatTimestamp(dashboardData.lastRefresh, 'short')}` }
    });
  }

  /**
   * Start data refresh interval
   */
  startDataRefresh() {
    if (this.config.refreshInterval > 0) {
      setInterval(async () => {
        await this.refreshAllDashboards();
      }, this.config.refreshInterval);
    }
  }

  /**
   * Refresh all active dashboards
   */
  async refreshAllDashboards() {
    try {
      for (const [userId, dashboardData] of this.dashboardData.entries()) {
        if (dashboardData.preferences?.autoRefresh) {
          await this.refreshDashboardData(userId, dashboardData);
        }
      }

      logger.debug('Refreshed all active dashboards');

    } catch (error) {
      logger.error('Error refreshing dashboards:', error);
    }
  }

  /**
   * Save dashboard data to database
   */
  async saveDashboardData(userId, dashboardData) {
    try {
      const jsonStore = getService('jsonStore');
      const dashboardDataMap = await jsonStore.read('dashboard_data', {});
      
      if (dashboardData) {
        dashboardDataMap[userId] = dashboardData;
      } else {
        delete dashboardDataMap[userId];
      }
      
      await jsonStore.write('dashboard_data', dashboardDataMap);
    } catch (error) {
      logger.error('Error saving dashboard data:', error);
    }
  }

  /**
   * Save report to database
   */
  async saveReport(reportId, report) {
    try {
      const jsonStore = getService('jsonStore');
      const reports = await jsonStore.read('dashboard_reports', {});
      
      if (report) {
        reports[reportId] = report;
      } else {
        delete reports[reportId];
      }
      
      await jsonStore.write('dashboard_reports', reports);
    } catch (error) {
      logger.error('Error saving report:', error);
    }
  }

  /**
   * Get dashboard statistics
   * @returns {object} Dashboard statistics
   */
  getStatistics() {
    const activeDashboards = Array.from(this.dashboardData.values())
      .filter(data => Date.now() - data.lastAccess < 24 * 60 * 60 * 1000); // Active in last 24h

    const reportStats = {};
    for (const report of this.reports.values()) {
      reportStats[report.status] = (reportStats[report.status] || 0) + 1;
    }

    return {
      totalDashboards: this.dashboardData.size,
      activeDashboards: activeDashboards.length,
      totalReports: this.reports.size,
      reportStats,
      widgets: this.widgets.size,
      config: this.config
    };
  }
}

module.exports = { DashboardService };
