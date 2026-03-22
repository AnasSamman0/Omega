/**
 * =============================================================================
 *  Dashboard API
 *  Dashboard-specific API endpoints and services
 * =============================================================================
 */

"use strict";

const express = require('express');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardAPI {
  constructor() {
    this.router = express.Router();
    this.endpoints = new Map();
  }

  /**
   * Get Express router
   * @returns {Router} Express router
   */
  getRouter() {
    this.setupRoutes();
    return this.router;
  }

  /**
   * Setup API routes
   */
  setupRoutes() {
    // Dashboard data endpoints
    this.router.get('/data', this.getDashboardData.bind(this));
    this.router.put('/data', this.updateDashboardData.bind(this));

    // Widget endpoints
    this.router.get('/widgets', this.getWidgets.bind(this));
    this.router.get('/widgets/:widgetId', this.getWidget.bind(this));
    this.router.put('/widgets/:widgetId', this.updateWidget.bind(this));
    this.router.post('/widgets', this.createWidget.bind(this));
    this.router.delete('/widgets/:widgetId', this.deleteWidget.bind(this));

    // Layout endpoints
    this.router.get('/layout', this.getLayout.bind(this));
    this.router.put('/layout', this.updateLayout.bind(this));

    // Theme endpoints
    this.router.get('/themes', this.getThemes.bind(this));
    this.router.get('/themes/:themeId', this.getTheme.bind(this));
    this.router.put('/theme', this.updateTheme.bind(this));

    // Notification endpoints
    this.router.get('/notifications', this.getNotifications.bind(this));
    this.router.put('/notifications/:notificationId/read', this.markNotificationRead.bind(this));
    this.router.delete('/notifications/:notificationId', this.deleteNotification.bind(this));

    // Preferences endpoints
    this.router.get('/preferences', this.getPreferences.bind(this));
    this.router.put('/preferences', this.updatePreferences.bind(this));

    // Analytics endpoints
    this.router.get('/analytics/overview', this.getAnalyticsOverview.bind(this));
    this.router.get('/analytics/widgets/:widgetId', this.getWidgetAnalytics.bind(this));

    // Real-time data endpoints
    this.router.get('/realtime/status', this.getRealtimeStatus.bind(this));
    this.router.post('/realtime/subscribe', this.subscribeToRealtime.bind(this));

    // Export endpoints
    this.router.get('/export/:type', this.exportData.bind(this));

    logger.debug('Dashboard API routes configured');
  }

  /**
   * Get dashboard data
   */
  async getDashboardData(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;

      const dashboardData = await dashboardService.getUserDashboardData(userId);

      res.json({
        success: true,
        data: dashboardData
      });

    } catch (error) {
      logger.error('Error getting dashboard data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get dashboard data'
      });
    }
  }

  /**
   * Update dashboard data
   */
  async updateDashboardData(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const updates = req.body;

      const result = await dashboardService.updateUserDashboardData(userId, updates);

      if (result.success) {
        // Broadcast update to other user sessions
        const webSocketService = getService('dashboardWebSocket');
        if (webSocketService) {
          webSocketService.broadcastToUser(userId, 'dashboard_updated', updates);
        }

        res.json({
          success: true,
          data: result.data
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason || 'Failed to update dashboard data'
        });
      }

    } catch (error) {
      logger.error('Error updating dashboard data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update dashboard data'
      });
    }
  }

  /**
   * Get widgets
   */
  async getWidgets(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;

      const widgets = await dashboardService.getUserWidgets(userId);

      res.json({
        success: true,
        data: widgets
      });

    } catch (error) {
      logger.error('Error getting widgets:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get widgets'
      });
    }
  }

  /**
   * Get specific widget
   */
  async getWidget(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const { widgetId } = req.params;
      const userId = req.user.id;

      const widget = await dashboardService.getUserWidget(userId, widgetId);

      if (!widget) {
        return res.status(404).json({
          success: false,
          error: 'Widget not found'
        });
      }

      res.json({
        success: true,
        data: widget
      });

    } catch (error) {
      logger.error('Error getting widget:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get widget'
      });
    }
  }

  /**
   * Update widget
   */
  async updateWidget(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const { widgetId } = req.params;
      const userId = req.user.id;
      const updates = req.body;

      const result = await dashboardService.updateWidget(userId, widgetId, updates);

      if (result.success) {
        // Broadcast update to other user sessions
        const webSocketService = getService('dashboardWebSocket');
        if (webSocketService) {
          webSocketService.broadcastToUser(userId, 'widget_updated', { widgetId, updates });
        }

        res.json({
          success: true,
          data: result.widget
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason || 'Failed to update widget'
        });
      }

    } catch (error) {
      logger.error('Error updating widget:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update widget'
      });
    }
  }

  /**
   * Create widget
   */
  async createWidget(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const widgetData = req.body;

      const result = await dashboardService.createWidget(userId, widgetData);

      if (result.success) {
        // Broadcast to other user sessions
        const webSocketService = getService('dashboardWebSocket');
        if (webSocketService) {
          webSocketService.broadcastToUser(userId, 'widget_created', result.widget);
        }

        res.status(201).json({
          success: true,
          data: result.widget
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason || 'Failed to create widget'
        });
      }

    } catch (error) {
      logger.error('Error creating widget:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to create widget'
      });
    }
  }

  /**
   * Delete widget
   */
  async deleteWidget(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const { widgetId } = req.params;
      const userId = req.user.id;

      const result = await dashboardService.deleteWidget(userId, widgetId);

      if (result.success) {
        // Broadcast to other user sessions
        const webSocketService = getService('dashboardWebSocket');
        if (webSocketService) {
          webSocketService.broadcastToUser(userId, 'widget_deleted', { widgetId });
        }

        res.json({
          success: true,
          message: 'Widget deleted successfully'
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason || 'Failed to delete widget'
        });
      }

    } catch (error) {
      logger.error('Error deleting widget:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete widget'
      });
    }
  }

  /**
   * Get layout
   */
  async getLayout(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;

      const layout = await dashboardService.getUserLayout(userId);

      res.json({
        success: true,
        data: layout
      });

    } catch (error) {
      logger.error('Error getting layout:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get layout'
      });
    }
  }

  /**
   * Update layout
   */
  async updateLayout(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const layout = req.body;

      const result = await dashboardService.updateUserLayout(userId, layout);

      if (result.success) {
        // Broadcast to other user sessions
        const webSocketService = getService('dashboardWebSocket');
        if (webSocketService) {
          webSocketService.broadcastToUser(userId, 'layout_updated', layout);
        }

        res.json({
          success: true,
          data: result.layout
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason || 'Failed to update layout'
        });
      }

    } catch (error) {
      logger.error('Error updating layout:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update layout'
      });
    }
  }

  /**
   * Get themes
   */
  async getThemes(req, res) {
    try {
      const dashboardThemes = getService('dashboardThemes');
      const themes = dashboardThemes.getAllThemes();

      res.json({
        success: true,
        data: themes
      });

    } catch (error) {
      logger.error('Error getting themes:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get themes'
      });
    }
  }

  /**
   * Get specific theme
   */
  async getTheme(req, res) {
    try {
      const dashboardThemes = getService('dashboardThemes');
      const { themeId } = req.params;

      const theme = dashboardThemes.getTheme(themeId);

      if (!theme) {
        return res.status(404).json({
          success: false,
          error: 'Theme not found'
        });
      }

      res.json({
        success: true,
        data: theme
      });

    } catch (error) {
      logger.error('Error getting theme:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get theme'
      });
    }
  }

  /**
   * Update theme
   */
  async updateTheme(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const { theme } = req.body;

      const result = await dashboardService.updateUserPreference(userId, 'theme', theme);

      if (result.success) {
        // Broadcast to other user sessions
        const webSocketService = getService('dashboardWebSocket');
        if (webSocketService) {
          webSocketService.broadcastToUser(userId, 'theme_changed', { theme });
        }

        res.json({
          success: true,
          data: { theme }
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason || 'Failed to update theme'
        });
      }

    } catch (error) {
      logger.error('Error updating theme:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update theme'
      });
    }
  }

  /**
   * Get notifications
   */
  async getNotifications(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const { limit = 20, offset = 0, unread = false } = req.query;

      const notifications = dashboardService.getUserNotifications(userId);
      
      let filteredNotifications = notifications;
      if (unread === 'true') {
        filteredNotifications = notifications.filter(n => !n.read);
      }

      const paginatedNotifications = filteredNotifications
        .slice(parseInt(offset), parseInt(offset) + parseInt(limit));

      res.json({
        success: true,
        data: {
          notifications: paginatedNotifications,
          total: filteredNotifications.length,
          unreadCount: notifications.filter(n => !n.read).length
        }
      });

    } catch (error) {
      logger.error('Error getting notifications:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get notifications'
      });
    }
  }

  /**
   * Mark notification as read
   */
  async markNotificationRead(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const { notificationId } = req.params;

      await dashboardService.markNotificationRead(userId, notificationId);

      // Broadcast to other user sessions
      const webSocketService = getService('dashboardWebSocket');
      if (webSocketService) {
        webSocketService.broadcastToUser(userId, 'notification_read', { notificationId });
      }

      res.json({
        success: true,
        message: 'Notification marked as read'
      });

    } catch (error) {
      logger.error('Error marking notification as read:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to mark notification as read'
      });
    }
  }

  /**
   * Delete notification
   */
  async deleteNotification(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const { notificationId } = req.params;

      const result = await dashboardService.deleteNotification(userId, notificationId);

      if (result.success) {
        // Broadcast to other user sessions
        const webSocketService = getService('dashboardWebSocket');
        if (webSocketService) {
          webSocketService.broadcastToUser(userId, 'notification_deleted', { notificationId });
        }

        res.json({
          success: true,
          message: 'Notification deleted successfully'
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.reason || 'Failed to delete notification'
        });
      }

    } catch (error) {
      logger.error('Error deleting notification:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to delete notification'
      });
    }
  }

  /**
   * Get user preferences
   */
  async getPreferences(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;

      const preferences = dashboardService.getUserPreferences(userId);

      res.json({
        success: true,
        data: preferences
      });

    } catch (error) {
      logger.error('Error getting preferences:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get preferences'
      });
    }
  }

  /**
   * Update user preferences
   */
  async updatePreferences(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = req.user.id;
      const preferences = req.body;

      const results = {};
      for (const [key, value] of Object.entries(preferences)) {
        const result = await dashboardService.updateUserPreference(userId, key, value);
        results[key] = result.success;
      }

      // Broadcast to other user sessions
      const webSocketService = getService('dashboardWebSocket');
      if (webSocketService) {
        webSocketService.broadcastToUser(userId, 'preferences_updated', preferences);
      }

      res.json({
        success: true,
        data: results
      });

    } catch (error) {
      logger.error('Error updating preferences:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to update preferences'
      });
    }
  }

  /**
   * Get analytics overview
   */
  async getAnalyticsOverview(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const userId = req.user.id;
      const { timeframe = 'week', guildId } = req.query;

      // Check guild permission if specified
      if (guildId && !await this.hasGuildPermission(userId, guildId)) {
        return res.status(403).json({
          success: false,
          error: 'Insufficient permissions'
        });
      }

      const overview = analyticsService.getOverview(timeframe, guildId);

      res.json({
        success: true,
        data: overview
      });

    } catch (error) {
      logger.error('Error getting analytics overview:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get analytics overview'
      });
    }
  }

  /**
   * Get widget analytics
   */
  async getWidgetAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { widgetId } = req.params;
      const userId = req.user.id;
      const { timeframe = 'week' } = req.query;

      const widgetAnalytics = analyticsService.getWidgetAnalytics(widgetId, timeframe, userId);

      res.json({
        success: true,
        data: widgetAnalytics
      });

    } catch (error) {
      logger.error('Error getting widget analytics:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get widget analytics'
      });
    }
  }

  /**
   * Get real-time status
   */
  async getRealtimeStatus(req, res) {
    try {
      const webSocketService = getService('dashboardWebSocket');
      const userId = req.user.id;

      const status = {
        connected: webSocketService.isUserConnected(userId),
        subscriptions: webSocketService.getUserSubscriptions(userId),
        lastActivity: webSocketService.getUserLastActivity(userId)
      };

      res.json({
        success: true,
        data: status
      });

    } catch (error) {
      logger.error('Error getting real-time status:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to get real-time status'
      });
    }
  }

  /**
   * Subscribe to real-time updates
   */
  async subscribeToRealtime(req, res) {
    try {
      const webSocketService = getService('dashboardWebSocket');
      const userId = req.user.id;
      const { channels } = req.body;

      const results = {};
      for (const channel of channels) {
        const result = webSocketService.subscribeUser(userId, channel);
        results[channel] = result;
      }

      res.json({
        success: true,
        data: results
      });

    } catch (error) {
      logger.error('Error subscribing to real-time updates:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to subscribe to real-time updates'
      });
    }
  }

  /**
   * Export data
   */
  async exportData(req, res) {
    try {
      const { type } = req.params;
      const userId = req.user.id;
      const { format = 'json', timeframe = 'week' } = req.query;

      let data;
      let filename;
      let contentType;

      switch (type) {
        case 'analytics':
          const analyticsService = getService('analyticsService');
          data = analyticsService.exportUserAnalytics(userId, timeframe, format);
          filename = `analytics-${timeframe}.${format}`;
          contentType = format === 'csv' ? 'text/csv' : 'application/json';
          break;

        case 'dashboard':
          const dashboardService = getService('dashboardService');
          data = dashboardService.exportDashboardData(userId, format);
          filename = `dashboard-${timeframe}.${format}`;
          contentType = format === 'csv' ? 'text/csv' : 'application/json';
          break;

        default:
          return res.status(400).json({
            success: false,
            error: 'Invalid export type'
          });
      }

      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      res.send(data);

    } catch (error) {
      logger.error('Error exporting data:', error);
      res.status(500).json({
        success: false,
        error: 'Failed to export data'
      });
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

module.exports = { DashboardAPI };
