/**
 * =============================================================================
 *  Analytics API
 *  Analytics and reporting API endpoints
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class AnalyticsAPI {
  constructor() {
    this.endpoints = new Map();
  }

  /**
   * Register analytics API endpoints
   * @param {APIService} apiService - API service instance
   */
  async registerEndpoints(apiService) {
    // Overview endpoints
    apiService.registerEndpoint('GET', '/analytics/overview', this.getOverview.bind(this), {
      description: 'Get analytics overview',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'overview']
    });

    // Guild analytics endpoints
    apiService.registerEndpoint('GET', '/analytics/guild/:guildId', this.getGuildAnalytics.bind(this), {
      description: 'Get guild analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'guild']
    });

    apiService.registerEndpoint('GET', '/analytics/guilds', this.getGuildsAnalytics.bind(this), {
      description: 'Get analytics for all guilds',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'guild']
    });

    // User analytics endpoints
    apiService.registerEndpoint('GET', '/analytics/users/:userId', this.getUserAnalytics.bind(this), {
      description: 'Get user analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'user']
    });

    apiService.registerEndpoint('GET', '/analytics/users/top', this.getTopUsers.bind(this), {
      description: 'Get top users by activity',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'user']
    });

    // Message analytics endpoints
    apiService.registerEndpoint('GET', '/analytics/messages', this.getMessageAnalytics.bind(this), {
      description: 'Get message analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'messages']
    });

    apiService.registerEndpoint('GET', '/analytics/messages/trends', this.getMessageTrends.bind(this), {
      description: 'Get message trends',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'messages', 'trends']
    });

    // Voice analytics endpoints
    apiService.registerEndpoint('GET', '/analytics/voice', this.getVoiceAnalytics.bind(this), {
      description: 'Get voice analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'voice']
    });

    apiService.registerEndpoint('GET', '/analytics/voice/channels', this.getVoiceChannelAnalytics.bind(this), {
      description: 'Get voice channel analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'voice', 'channels']
    });

    // Command analytics endpoints
    apiService.registerEndpoint('GET', '/analytics/commands', this.getCommandAnalytics.bind(this), {
      description: 'Get command analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'commands']
    });

    apiService.registerEndpoint('GET', '/analytics/commands/popular', this.getPopularCommands.bind(this), {
      description: 'Get most popular commands',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'commands']
    });

    // Premium analytics endpoints
    apiService.registerEndpoint('GET', '/analytics/premium/revenue', this.getRevenueAnalytics.bind(this), {
      description: 'Get revenue analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'premium', 'revenue']
    });

    apiService.registerEndpoint('GET', '/analytics/premium/subscriptions', this.getSubscriptionAnalytics.bind(this), {
      description: 'Get subscription analytics',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'premium', 'subscriptions']
    });

    // Reports endpoints
    apiService.registerEndpoint('POST', '/analytics/reports', this.createReport.bind(this), {
      description: 'Create analytics report',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.write'],
      tags: ['analytics', 'reports']
    });

    apiService.registerEndpoint('GET', '/analytics/reports', this.getReports.bind(this), {
      description: 'Get analytics reports',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'reports']
    });

    apiService.registerEndpoint('GET', '/analytics/reports/:reportId', this.getReport.bind(this), {
      description: 'Get specific report',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'reports']
    });

    // Export endpoints
    apiService.registerEndpoint('GET', '/analytics/export', this.exportAnalytics.bind(this), {
      description: 'Export analytics data',
      auth: true,
      rateLimit: true,
      permissions: ['analytics.read'],
      tags: ['analytics', 'export']
    });

    logger.info('Analytics API endpoints registered');
  }

  /**
   * Get analytics overview
   */
  async getOverview(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { timeframe = 'week', guildId } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const overview = analyticsService.getOverview(timeframe, guildId);

      const overviewData = {
        timeframe,
        guildId: guildId || null,
        overview,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, overviewData);

    } catch (error) {
      logger.error('Error getting analytics overview:', error);
      req.apiService.sendError(res, 500, 'Failed to get analytics overview', error);
    }
  }

  /**
   * Get guild analytics
   */
  async getGuildAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId } = req.params;
      const { timeframe = 'week' } = req.query;

      // Check permissions
      if (!await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const analytics = analyticsService.getGuildAnalytics(guildId, timeframe);

      const analyticsData = {
        guildId,
        timeframe,
        analytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting guild analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get guild analytics', error);
    }
  }

  /**
   * Get analytics for all guilds
   */
  async getGuildsAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { timeframe = 'week' } = req.query;

      // Get user's guilds
      const userGuilds = await this.getUserGuilds(req.user.id);
      
      const guildsAnalytics = {};
      for (const guildId of userGuilds) {
        if (await this.hasGuildPermission(req.user.id, guildId)) {
          guildsAnalytics[guildId] = analyticsService.getGuildAnalytics(guildId, timeframe);
        }
      }

      const analyticsData = {
        timeframe,
        guilds: guildsAnalytics,
        totalGuilds: Object.keys(guildsAnalytics).length,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting guilds analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get guilds analytics', error);
    }
  }

  /**
   * Get user analytics
   */
  async getUserAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { userId } = req.params;
      const { guildId, timeframe = 'week' } = req.query;

      // Check permissions
      if (userId !== req.user.id) {
        if (!guildId || !await this.hasGuildPermission(req.user.id, guildId)) {
          req.apiService.sendError(res, 403, 'Insufficient permissions');
          return;
        }
      }

      const analytics = analyticsService.getUserAnalytics(userId, timeframe, guildId);

      const analyticsData = {
        userId,
        guildId: guildId || null,
        timeframe,
        analytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting user analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get user analytics', error);
    }
  }

  /**
   * Get top users by activity
   */
  async getTopUsers(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week', metric = 'xp', limit = 10 } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const topUsers = analyticsService.getTopUsers(metric, timeframe, guildId, parseInt(limit));

      const usersData = {
        guildId: guildId || null,
        timeframe,
        metric,
        limit: parseInt(limit),
        users: topUsers.map(user => ({
          userId: user.userId,
          value: user.value,
          rank: user.rank,
          details: user.details
        })),
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, usersData);

    } catch (error) {
      logger.error('Error getting top users:', error);
      req.apiService.sendError(res, 500, 'Failed to get top users', error);
    }
  }

  /**
   * Get message analytics
   */
  async getMessageAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const messageAnalytics = analyticsService.getMessageAnalytics(timeframe, guildId);

      const analyticsData = {
        guildId: guildId || null,
        timeframe,
        analytics: messageAnalytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting message analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get message analytics', error);
    }
  }

  /**
   * Get message trends
   */
  async getMessageTrends(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week', granularity = 'day' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const trends = analyticsService.getMessageTrends(timeframe, granularity, guildId);

      const trendsData = {
        guildId: guildId || null,
        timeframe,
        granularity,
        trends,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, trendsData);

    } catch (error) {
      logger.error('Error getting message trends:', error);
      req.apiService.sendError(res, 500, 'Failed to get message trends', error);
    }
  }

  /**
   * Get voice analytics
   */
  async getVoiceAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const voiceAnalytics = analyticsService.getVoiceAnalytics(timeframe, guildId);

      const analyticsData = {
        guildId: guildId || null,
        timeframe,
        analytics: voiceAnalytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting voice analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get voice analytics', error);
    }
  }

  /**
   * Get voice channel analytics
   */
  async getVoiceChannelAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const channelAnalytics = analyticsService.getVoiceChannelAnalytics(timeframe, guildId);

      const analyticsData = {
        guildId: guildId || null,
        timeframe,
        channels: channelAnalytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting voice channel analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get voice channel analytics', error);
    }
  }

  /**
   * Get command analytics
   */
  async getCommandAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const commandAnalytics = analyticsService.getCommandAnalytics(timeframe, guildId);

      const analyticsData = {
        guildId: guildId || null,
        timeframe,
        analytics: commandAnalytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting command analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get command analytics', error);
    }
  }

  /**
   * Get most popular commands
   */
  async getPopularCommands(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week', limit = 10 } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const popularCommands = analyticsService.getPopularCommands(timeframe, guildId, parseInt(limit));

      const commandsData = {
        guildId: guildId || null,
        timeframe,
        limit: parseInt(limit),
        commands: popularCommands.map(cmd => ({
          name: cmd.name,
          uses: cmd.uses,
          rank: cmd.rank,
          category: cmd.category
        })),
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, commandsData);

    } catch (error) {
      logger.error('Error getting popular commands:', error);
      req.apiService.sendError(res, 500, 'Failed to get popular commands', error);
    }
  }

  /**
   * Get revenue analytics
   */
  async getRevenueAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'month' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const revenueAnalytics = analyticsService.getRevenueAnalytics(timeframe, guildId);

      const analyticsData = {
        guildId: guildId || null,
        timeframe,
        analytics: revenueAnalytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting revenue analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get revenue analytics', error);
    }
  }

  /**
   * Get subscription analytics
   */
  async getSubscriptionAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'month' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const subscriptionAnalytics = analyticsService.getSubscriptionAnalytics(timeframe, guildId);

      const analyticsData = {
        guildId: guildId || null,
        timeframe,
        analytics: subscriptionAnalytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting subscription analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get subscription analytics', error);
    }
  }

  /**
   * Create analytics report
   */
  async createReport(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const { type, config, guildId } = req.body;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const reportData = {
        type,
        config: config || {},
        guildId: guildId || null,
        userId: req.user.id
      };

      const result = await dashboardService.createReport(req.user.id, reportData);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          reportId: result.report.id,
          report: result.report,
          message: 'Report created successfully'
        }, 201);
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to create report');
      }

    } catch (error) {
      logger.error('Error creating report:', error);
      req.apiService.sendError(res, 500, 'Failed to create report', error);
    }
  }

  /**
   * Get analytics reports
   */
  async getReports(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const { limit = 20, offset = 0 } = req.query;

      const reports = dashboardService.getUserReports(req.user.id, parseInt(limit));

      const paginatedReports = reports.slice(parseInt(offset), parseInt(offset) + parseInt(limit));

      const reportsData = {
        reports: paginatedReports,
        total: reports.length,
        limit: parseInt(limit),
        offset: parseInt(offset)
      };

      req.apiService.sendSuccess(res, reportsData);

    } catch (error) {
      logger.error('Error getting reports:', error);
      req.apiService.sendError(res, 500, 'Failed to get reports', error);
    }
  }

  /**
   * Get specific report
   */
  async getReport(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const { reportId } = req.params;

      const report = dashboardService.getReport(reportId);

      if (!report) {
        req.apiService.sendError(res, 404, 'Report not found');
        return;
      }

      // Check if user owns the report
      if (report.userId !== req.user.id) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      req.apiService.sendSuccess(res, { report });

    } catch (error) {
      logger.error('Error getting report:', error);
      req.apiService.sendError(res, 500, 'Failed to get report', error);
    }
  }

  /**
   * Export analytics data
   */
  async exportAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week', format = 'json', type = 'overview' } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const data = analyticsService.exportAnalytics(type, timeframe, guildId, format);

      if (format === 'csv') {
        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename="analytics-${type}-${timeframe}.csv"`);
        res.send(data);
      } else {
        res.setHeader('Content-Type', 'application/json');
        res.setHeader('Content-Disposition', `attachment; filename="analytics-${type}-${timeframe}.json"`);
        res.json(data);
      }

    } catch (error) {
      logger.error('Error exporting analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to export analytics', error);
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
   * Check if user has guild permission
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {boolean} True if has permission
   */
  async hasGuildPermission(userId, guildId) {
    try {
      const client = getService('bot').getClient();
      const guild = client.guilds.cache.get(guildId);
      
      if (!guild) {
        return false;
      }

      const member = guild.members.cache.get(userId);
      return member && member.permissions.has('Administrator');

    } catch (error) {
      logger.error('Error checking guild permission:', error);
      return false;
    }
  }
}

module.exports = { AnalyticsAPI };
