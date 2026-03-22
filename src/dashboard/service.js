/**
 * =============================================================================
 *  Dashboard Service
 *  Main dashboard management and coordination service
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardService {
  constructor() {
    this.sessions = new Map(); // sessionId -> session data
    this.widgets = new Map(); // widgetId -> widget configuration
    this.layouts = new Map(); // userId -> layout configuration
    this.themes = new Map(); // themeId -> theme configuration
    this.notifications = new Map(); // userId -> notification queue
    this.config = {
      enabled: true,
      port: 3002,
      host: 'localhost',
      sessionTimeout: 3600000, // 1 hour
      widgetRefreshInterval: 30000, // 30 seconds
      maxNotifications: 50,
      defaultTheme: 'light',
      autoSave: true,
      realTimeUpdates: true
    };
  }

  /**
   * Initialize dashboard service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load sessions
      await this.loadSessions();
      
      // Load widgets
      await this.loadWidgets();
      
      // Load layouts
      await this.loadLayouts();
      
      // Load themes
      await this.loadThemes();
      
      // Load notifications
      await this.loadNotifications();
      
      // Start cleanup intervals
      this.startCleanupIntervals();
      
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
        port: 3002,
        host: 'localhost',
        sessionTimeout: 3600000,
        widgetRefreshInterval: 30000,
        maxNotifications: 50,
        defaultTheme: 'light',
        autoSave: true,
        realTimeUpdates: true,
        features: {
          premiumWidgets: true,
          customThemes: true,
          realTimeData: true,
          exportData: true,
          apiAccess: true
        },
        security: {
          requireAuth: true,
          sessionEncryption: true,
          csrfProtection: true,
          rateLimiting: true
        },
        ui: {
          sidebarCollapsed: false,
          compactMode: false,
          showNotifications: true,
          autoRefresh: true,
          refreshInterval: 30000
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard configuration:', error);
    }
  }

  /**
   * Load dashboard sessions
   */
  async loadSessions() {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('dashboard_sessions', {});
      
      for (const [sessionId, sessionData] of Object.entries(sessions)) {
        // Only load non-expired sessions
        if (Date.now() < sessionData.expiresAt) {
          this.sessions.set(sessionId, sessionData);
        }
      }
      
      logger.debug(`Loaded ${this.sessions.size} active dashboard sessions`);
    } catch (error) {
      logger.error('Error loading dashboard sessions:', error);
    }
  }

  /**
   * Load dashboard widgets
   */
  async loadWidgets() {
    try {
      const jsonStore = getService('jsonStore');
      const widgets = await jsonStore.read('dashboard_widgets', {});
      
      for (const [widgetId, widgetData] of Object.entries(widgets)) {
        this.widgets.set(widgetId, widgetData);
      }
      
      logger.debug(`Loaded ${this.widgets.size} dashboard widgets`);
    } catch (error) {
      logger.error('Error loading dashboard widgets:', error);
    }
  }

  /**
   * Load dashboard layouts
   */
  async loadLayouts() {
    try {
      const jsonStore = getService('jsonStore');
      const layouts = await jsonStore.read('dashboard_layouts', {});
      
      for (const [userId, layoutData] of Object.entries(layouts)) {
        this.layouts.set(userId, layoutData);
      }
      
      logger.debug(`Loaded ${this.layouts.size} dashboard layouts`);
    } catch (error) {
      logger.error('Error loading dashboard layouts:', error);
    }
  }

  /**
   * Load dashboard themes
   */
  async loadThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const themes = await jsonStore.read('dashboard_themes', {});
      
      for (const [themeId, themeData] of Object.entries(themes)) {
        this.themes.set(themeId, themeData);
      }
      
      // Load default themes if none exist
      if (this.themes.size === 0) {
        await this.loadDefaultThemes();
      }
      
      logger.debug(`Loaded ${this.themes.size} dashboard themes`);
    } catch (error) {
      logger.error('Error loading dashboard themes:', error);
    }
  }

  /**
   * Load default themes
   */
  async loadDefaultThemes() {
    const defaultThemes = {
      light: {
        id: 'light',
        name: 'Light',
        colors: {
          primary: '#007bff',
          secondary: '#6c757d',
          success: '#28a745',
          danger: '#dc3545',
          warning: '#ffc107',
          info: '#17a2b8',
          background: '#ffffff',
          surface: '#f8f9fa',
          text: '#212529',
          textSecondary: '#6c757d'
        },
        darkMode: false
      },
      dark: {
        id: 'dark',
        name: 'Dark',
        colors: {
          primary: '#0d6efd',
          secondary: '#6c757d',
          success: '#198754',
          danger: '#dc3545',
          warning: '#ffc107',
          info: '#0dcaf0',
          background: '#121212',
          surface: '#1e1e1e',
          text: '#ffffff',
          textSecondary: '#adb5bd'
        },
        darkMode: true
      },
      auto: {
        id: 'auto',
        name: 'Auto',
        colors: {
          primary: '#007bff',
          secondary: '#6c757d',
          success: '#28a745',
          danger: '#dc3545',
          warning: '#ffc107',
          info: '#17a2b8',
          background: '#ffffff',
          surface: '#f8f9fa',
          text: '#212529',
          textSecondary: '#6c757d'
        },
        darkMode: false,
        autoSwitch: true
      }
    };

    for (const [themeId, themeData] of Object.entries(defaultThemes)) {
      this.themes.set(themeId, themeData);
    }

    await this.saveThemes();
  }

  /**
   * Load dashboard notifications
   */
  async loadNotifications() {
    try {
      const jsonStore = getService('jsonStore');
      const notifications = await jsonStore.read('dashboard_notifications', {});
      
      for (const [userId, notificationData] of Object.entries(notifications)) {
        this.notifications.set(userId, notificationData);
      }
      
      logger.debug(`Loaded notifications for ${this.notifications.size} users`);
    } catch (error) {
      logger.error('Error loading dashboard notifications:', error);
    }
  }

  /**
   * Create dashboard session
   * @param {string} userId - User ID
   * @param {object} sessionData - Session data
   * @returns {object} Session creation result
   */
  async createSession(userId, sessionData = {}) {
    try {
      const sessionId = this.generateSessionId();
      
      const session = {
        id: sessionId,
        userId,
        createdAt: Date.now(),
        lastAccessed: Date.now(),
        expiresAt: Date.now() + this.config.sessionTimeout,
        data: {
          userAgent: sessionData.userAgent,
          ipAddress: sessionData.ipAddress,
          preferences: sessionData.preferences || {},
          widgets: sessionData.widgets || [],
          layout: sessionData.layout || 'default'
        },
        active: true
      };

      this.sessions.set(sessionId, session);
      await this.saveSession(sessionId, session);

      logger.info(`Created dashboard session for user ${userId}`);

      return {
        success: true,
        sessionId,
        expiresAt: session.expiresAt
      };

    } catch (error) {
      logger.error('Error creating dashboard session:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get dashboard session
   * @param {string} sessionId - Session ID
   * @returns {object|null} Session data
   */
  async getSession(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      
      if (!session || !session.active) {
        return null;
      }

      // Check if session has expired
      if (Date.now() > session.expiresAt) {
        this.sessions.delete(sessionId);
        await this.saveSession(sessionId, null);
        return null;
      }

      // Update last accessed time
      session.lastAccessed = Date.now();
      await this.saveSession(sessionId, session);

      return session;

    } catch (error) {
      logger.error('Error getting dashboard session:', error);
      return null;
    }
  }

  /**
   * Update dashboard session
   * @param {string} sessionId - Session ID
   * @param {object} updates - Session updates
   * @returns {object} Update result
   */
  async updateSession(sessionId, updates) {
    try {
      const session = this.sessions.get(sessionId);
      
      if (!session) {
        return { success: false, reason: 'session_not_found' };
      }

      // Apply updates
      Object.assign(session.data, updates);
      session.lastAccessed = Date.now();
      
      await this.saveSession(sessionId, session);

      return { success: true, session };

    } catch (error) {
      logger.error('Error updating dashboard session:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Delete dashboard session
   * @param {string} sessionId - Session ID
   * @returns {object} Deletion result
   */
  async deleteSession(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      
      if (!session) {
        return { success: false, reason: 'session_not_found' };
      }

      this.sessions.delete(sessionId);
      await this.saveSession(sessionId, null);

      logger.info(`Deleted dashboard session ${sessionId}`);

      return { success: true };

    } catch (error) {
      logger.error('Error deleting dashboard session:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get user dashboard data
   * @param {string} userId - User ID
   * @returns {object} Dashboard data
   */
  async getUserDashboardData(userId) {
    try {
      // Get user layout
      const layout = this.layouts.get(userId) || this.getDefaultLayout();
      
      // Get user widgets
      const widgets = await this.getUserWidgets(userId);
      
      // Get user theme
      const theme = this.getUserTheme(userId);
      
      // Get user notifications
      const notifications = this.getUserNotifications(userId);
      
      // Get user preferences
      const preferences = this.getUserPreferences(userId);

      const dashboardData = {
        userId,
        layout,
        widgets,
        theme,
        notifications,
        preferences,
        lastUpdated: Date.now()
      };

      return dashboardData;

    } catch (error) {
      logger.error('Error getting user dashboard data:', error);
      return null;
    }
  }

  /**
   * Get user widgets
   * @param {string} userId - User ID
   * @returns {Array} Array of widgets
   */
  async getUserWidgets(userId) {
    try {
      const session = Array.from(this.sessions.values())
        .find(s => s.userId === userId && s.active);
      
      const widgetIds = session?.data?.widgets || this.getDefaultWidgets();
      
      const widgets = [];
      for (const widgetId of widgetIds) {
        const widget = this.widgets.get(widgetId);
        if (widget) {
          // Get widget data
          const widgetData = await this.getWidgetData(widgetId, userId);
          widgets.push({
            ...widget,
            data: widgetData,
            lastUpdated: Date.now()
          });
        }
      }

      return widgets;

    } catch (error) {
      logger.error('Error getting user widgets:', error);
      return [];
    }
  }

  /**
   * Get widget data
   * @param {string} widgetId - Widget ID
   * @param {string} userId - User ID
   * @returns {object} Widget data
   */
  async getWidgetData(widgetId, userId) {
    try {
      const widget = this.widgets.get(widgetId);
      if (!widget) return null;

      const data = {};

      switch (widget.type) {
        case 'premium_status':
          data.premiumStatus = await this.getPremiumStatusData(userId);
          break;
        case 'level_overview':
          data.levelData = await this.getLevelOverviewData(userId);
          break;
        case 'analytics_chart':
          data.analyticsData = await this.getAnalyticsData(userId);
          break;
        case 'leaderboard':
          data.leaderboardData = await this.getLeaderboardData(userId);
          break;
        case 'activity_feed':
          data.activityData = await this.getActivityData(userId);
          break;
        case 'revenue_chart':
          data.revenueData = await this.getRevenueData(userId);
          break;
        default:
          data.message = 'Widget data not available';
      }

      return data;

    } catch (error) {
      logger.error('Error getting widget data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get premium status data
   * @param {string} userId - User ID
   * @returns {object} Premium status data
   */
  async getPremiumStatusData(userId) {
    try {
      const premiumService = getService('premiumService');
      const isPremium = premiumService.isUserPremium(userId);
      const tier = premiumService.getUserTier(userId);
      const features = premiumService.getUserFeatures(userId);

      return {
        isPremium,
        tier,
        features,
        subscription: premiumService.getUserSubscription(userId)
      };

    } catch (error) {
      logger.error('Error getting premium status data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get level overview data
   * @param {string} userId - User ID
   * @returns {object} Level overview data
   */
  async getLevelOverviewData(userId) {
    try {
      const levelsService = getService('levelsService');
      const userStats = await levelsService.getUserStats(userId, 'global');

      if (!userStats) {
        return { level: 1, xp: 0, message: 'No level data available' };
      }

      return {
        level: userStats.level,
        xp: userStats.xp,
        progress: userStats.progress,
        statistics: {
          messageCount: userStats.messageCount || 0,
          voiceMinutes: userStats.voiceMinutes || 0,
          commandCount: userStats.commandCount || 0
        }
      };

    } catch (error) {
      logger.error('Error getting level overview data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get analytics data
   * @param {string} userId - User ID
   * @returns {object} Analytics data
   */
  async getAnalyticsData(userId) {
    try {
      const analyticsService = getService('analyticsService');
      const analytics = analyticsService.getUserAnalytics(userId, 'week');

      return {
        timeframe: 'week',
        data: analytics,
        generatedAt: Date.now()
      };

    } catch (error) {
      logger.error('Error getting analytics data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get leaderboard data
   * @param {string} userId - User ID
   * @returns {object} Leaderboard data
   */
  async getLeaderboardData(userId) {
    try {
      const leaderboardService = getService('leaderboardService');
      const leaderboard = leaderboardService.getLeaderboard('global', 'total', 1, 10);
      const userRank = leaderboardService.getUserRank(userId, 'global', 'total');

      return {
        leaderboard: leaderboard.users.slice(0, 5),
        userRank: userRank.rank,
        totalUsers: userRank.totalUsers
      };

    } catch (error) {
      logger.error('Error getting leaderboard data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get activity data
   * @param {string} userId - User ID
   * @returns {object} Activity data
   */
  async getActivityData(userId) {
    try {
      // This would get recent activity from the activity service
      return {
        activities: [
          { type: 'message', description: 'Recent message activity', timestamp: Date.now() - 3600000 },
          { type: 'command', description: 'Used command', timestamp: Date.now() - 7200000 },
          { type: 'level_up', description: 'Leveled up!', timestamp: Date.now() - 86400000 }
        ]
      };

    } catch (error) {
      logger.error('Error getting activity data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get revenue data
   * @param {string} userId - User ID
   * @returns {object} Revenue data
   */
  async getRevenueData(userId) {
    try {
      const analyticsService = getService('analyticsService');
      const revenue = analyticsService.getRevenueAnalytics('month');

      return {
        timeframe: 'month',
        revenue,
        generatedAt: Date.now()
      };

    } catch (error) {
      logger.error('Error getting revenue data:', error);
      return { error: error.message };
    }
  }

  /**
   * Get default layout
   * @returns {object} Default layout
   */
  getDefaultLayout() {
    return {
      name: 'default',
      columns: 3,
      widgets: [
        { id: 'premium_status', column: 0, row: 0, width: 1, height: 1 },
        { id: 'level_overview', column: 1, row: 0, width: 1, height: 1 },
        { id: 'analytics_chart', column: 2, row: 0, width: 1, height: 2 },
        { id: 'leaderboard', column: 0, row: 1, width: 1, height: 2 },
        { id: 'activity_feed', column: 1, row: 1, width: 1, height: 2 }
      ]
    };
  }

  /**
   * Get default widgets
   * @returns {Array} Array of default widget IDs
   */
  getDefaultWidgets() {
    return ['premium_status', 'level_overview', 'analytics_chart', 'leaderboard', 'activity_feed'];
  }

  /**
   * Get user theme
   * @param {string} userId - User ID
   * @returns {object} Theme data
   */
  getUserTheme(userId) {
    const session = Array.from(this.sessions.values())
      .find(s => s.userId === userId && s.active);
    
    const themeId = session?.data?.preferences?.theme || this.config.defaultTheme;
    return this.themes.get(themeId) || this.themes.get(this.config.defaultTheme);
  }

  /**
   * Get user notifications
   * @param {string} userId - User ID
   * @returns {Array} Array of notifications
   */
  getUserNotifications(userId) {
    const notifications = this.notifications.get(userId) || [];
    return notifications.slice(-this.config.maxNotifications);
  }

  /**
   * Get user preferences
   * @param {string} userId - User ID
   * @returns {object} User preferences
   */
  getUserPreferences(userId) {
    const session = Array.from(this.sessions.values())
      .find(s => s.userId === userId && s.active);
    
    return session?.data?.preferences || {
      theme: this.config.defaultTheme,
      sidebarCollapsed: false,
      compactMode: false,
      showNotifications: true,
      autoRefresh: true,
      refreshInterval: this.config.widgetRefreshInterval
    };
  }

  /**
   * Add notification
   * @param {string} userId - User ID
   * @param {object} notification - Notification data
   */
  async addNotification(userId, notification) {
    try {
      if (!this.notifications.has(userId)) {
        this.notifications.set(userId, []);
      }

      const notificationData = {
        id: this.generateNotificationId(),
        ...notification,
        timestamp: Date.now(),
        read: false
      };

      this.notifications.get(userId).push(notificationData);

      // Keep only recent notifications
      const userNotifications = this.notifications.get(userId);
      if (userNotifications.length > this.config.maxNotifications) {
        this.notifications.set(userId, userNotifications.slice(-this.config.maxNotifications));
      }

      await this.saveNotifications(userId);

      // Send real-time notification if WebSocket is available
      const webSocketService = getService('dashboardWebSocket');
      if (webSocketService) {
        webSocketService.sendNotification(userId, notificationData);
      }

      logger.info(`Added notification for user ${userId}`);

    } catch (error) {
      logger.error('Error adding notification:', error);
    }
  }

  /**
   * Mark notification as read
   * @param {string} userId - User ID
   * @param {string} notificationId - Notification ID
   */
  async markNotificationRead(userId, notificationId) {
    try {
      const notifications = this.notifications.get(userId);
      if (!notifications) return;

      const notification = notifications.find(n => n.id === notificationId);
      if (notification) {
        notification.read = true;
        await this.saveNotifications(userId);
      }

    } catch (error) {
      logger.error('Error marking notification as read:', error);
    }
  }

  /**
   * Generate session ID
   * @returns {string} Session ID
   */
  generateSessionId() {
    return `dash_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
  }

  /**
   * Generate notification ID
   * @returns {string} Notification ID
   */
  generateNotificationId() {
    return `notif_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
  }

  /**
   * Start cleanup intervals
   */
  startCleanupIntervals() {
    // Clean up expired sessions every 5 minutes
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, 5 * 60 * 1000);

    // Clean up old notifications every hour
    setInterval(() => {
      this.cleanupOldNotifications();
    }, 60 * 60 * 1000);
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions() {
    try {
      const now = Date.now();
      const expiredSessions = [];

      for (const [sessionId, session] of this.sessions.entries()) {
        if (now > session.expiresAt) {
          expiredSessions.push(sessionId);
        }
      }

      for (const sessionId of expiredSessions) {
        this.sessions.delete(sessionId);
        this.saveSession(sessionId, null);
      }

      if (expiredSessions.length > 0) {
        logger.debug(`Cleaned up ${expiredSessions.length} expired dashboard sessions`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired sessions:', error);
    }
  }

  /**
   * Clean up old notifications
   */
  cleanupOldNotifications() {
    try {
      const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days ago
      let cleanedCount = 0;

      for (const [userId, notifications] of this.notifications.entries()) {
        const originalLength = notifications.length;
        const filteredNotifications = notifications.filter(n => n.timestamp > cutoffTime);
        
        if (filteredNotifications.length < originalLength) {
          this.notifications.set(userId, filteredNotifications);
          cleanedCount += originalLength - filteredNotifications.length;
        }
      }

      if (cleanedCount > 0) {
        logger.debug(`Cleaned up ${cleanedCount} old notifications`);
      }

    } catch (error) {
      logger.error('Error cleaning up old notifications:', error);
    }
  }

  /**
   * Save session to database
   */
  async saveSession(sessionId, session) {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('dashboard_sessions', {});
      
      if (session) {
        sessions[sessionId] = session;
      } else {
        delete sessions[sessionId];
      }
      
      await jsonStore.write('dashboard_sessions', sessions);
    } catch (error) {
      logger.error('Error saving session:', error);
    }
  }

  /**
   * Save notifications to database
   */
  async saveNotifications(userId) {
    try {
      const jsonStore = getService('jsonStore');
      const notifications = await jsonStore.read('dashboard_notifications', {});
      
      notifications[userId] = this.notifications.get(userId) || [];
      await jsonStore.write('dashboard_notifications', notifications);
    } catch (error) {
      logger.error('Error saving notifications:', error);
    }
  }

  /**
   * Save widgets to database
   */
  async saveWidgets() {
    try {
      const jsonStore = getService('jsonStore');
      const widgetsData = {};
      
      for (const [widgetId, widget] of this.widgets.entries()) {
        widgetsData[widgetId] = widget;
      }
      
      await jsonStore.write('dashboard_widgets', widgetsData);
    } catch (error) {
      logger.error('Error saving widgets:', error);
    }
  }

  /**
   * Save layouts to database
   */
  async saveLayouts() {
    try {
      const jsonStore = getService('jsonStore');
      const layoutsData = {};
      
      for (const [userId, layout] of this.layouts.entries()) {
        layoutsData[userId] = layout;
      }
      
      await jsonStore.write('dashboard_layouts', layoutsData);
    } catch (error) {
      logger.error('Error saving layouts:', error);
    }
  }

  /**
   * Save themes to database
   */
  async saveThemes() {
    try {
      const jsonStore = getService('jsonStore');
      const themesData = {};
      
      for (const [themeId, theme] of this.themes.entries()) {
        themesData[themeId] = theme;
      }
      
      await jsonStore.write('dashboard_themes', themesData);
    } catch (error) {
      logger.error('Error saving themes:', error);
    }
  }

  /**
   * Get dashboard service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      activeSessions: this.sessions.size,
      totalWidgets: this.widgets.size,
      totalLayouts: this.layouts.size,
      totalThemes: this.themes.size,
      notificationQueues: this.notifications.size,
      config: this.config
    };
  }
}

module.exports = { DashboardService };
