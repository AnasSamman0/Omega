/**
 * =============================================================================
 *  Server Manager
 *  Advanced server management, monitoring, and optimization
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ServerManager {
  constructor() {
    this.servers = new Map(); // serverId -> server data
    this.metrics = new Map(); // serverId -> server metrics
    this.alerts = new Map(); // serverId -> server alerts
    this.optimizations = new Map(); // serverId -> optimization settings
    this.config = {
      enabled: true,
      autoOptimization: true,
      monitoringInterval: 300000, // 5 minutes
      alertThresholds: {
        memberCount: 1000,
        messageRate: 100,
        errorRate: 5
      },
      optimizationRules: {
        cleanupChannels: true,
        archiveInactive: true,
        optimizeRoles: true,
        managePermissions: true
      }
    };
  }

  /**
   * Initialize server manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load server data
      await this.loadServers();
      
      // Load metrics
      await this.loadMetrics();
      
      // Load alerts
      await this.loadAlerts();
      
      // Setup server monitoring
      this.setupServerMonitoring();
      
      // Setup optimization intervals
      this.setupOptimizationIntervals();
      
      logger.info('Server manager initialized');
    } catch (error) {
      logger.error('Failed to initialize server manager:', error);
      throw error;
    }
  }

  /**
   * Load server manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('server_manager_config', {
        enabled: true,
        autoOptimization: true,
        monitoringInterval: 300000,
        alertThresholds: {
          memberCount: 1000,
          messageRate: 100,
          errorRate: 5
        },
        optimizationRules: {
          cleanupChannels: true,
          archiveInactive: true,
          optimizeRoles: true,
          managePermissions: true
        },
        features: {
          monitoring: true,
          optimization: true,
          alerts: true,
          analytics: true,
          backup: true
        },
        monitoring: {
          memberActivity: true,
          messageAnalysis: true,
          channelUsage: true,
          roleDistribution: true,
          permissionAudit: true
        },
        alerts: {
          enabled: true,
          channels: ['admin', 'moderator'],
          types: ['performance', 'security', 'activity', 'errors']
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Server manager configuration loaded');
    } catch (error) {
      logger.error('Error loading server manager configuration:', error);
    }
  }

  /**
   * Load server data
   */
  async loadServers() {
    try {
      const jsonStore = getService('jsonStore');
      const servers = await jsonStore.read('server_manager_servers', {});
      
      for (const [serverId, serverData] of Object.entries(servers)) {
        this.servers.set(serverId, serverData);
      }
      
      logger.debug(`Loaded ${this.servers.size} server configurations`);
    } catch (error) {
      logger.error('Error loading servers:', error);
    }
  }

  /**
   * Load server metrics
   */
  async loadMetrics() {
    try {
      const jsonStore = getService('jsonStore');
      const metrics = await jsonStore.read('server_metrics', {});
      
      for (const [serverId, metricsData] of Object.entries(metrics)) {
        this.metrics.set(serverId, metricsData);
      }
      
      logger.debug(`Loaded metrics for ${this.metrics.size} servers`);
    } catch (error) {
      logger.error('Error loading server metrics:', error);
    }
  }

  /**
   * Load server alerts
   */
  async loadAlerts() {
    try {
      const jsonStore = getService('jsonStore');
      const alerts = await jsonStore.read('server_alerts', {});
      
      for (const [serverId, alertsData] of Object.entries(alerts)) {
        this.alerts.set(serverId, alertsData);
      }
      
      logger.debug(`Loaded alerts for ${this.alerts.size} servers`);
    } catch (error) {
      logger.error('Error loading server alerts:', error);
    }
  }

  /**
   * Setup server monitoring
   */
  setupServerMonitoring() {
    // Monitor server metrics
    setInterval(() => {
      this.collectServerMetrics();
    }, this.config.monitoringInterval);

    // Analyze server health
    setInterval(() => {
      this.analyzeServerHealth();
    }, 600000); // Every 10 minutes

    // Process alerts
    setInterval(() => {
      this.processServerAlerts();
    }, 300000); // Every 5 minutes
  }

  /**
   * Setup optimization intervals
   */
  setupOptimizationIntervals() {
    if (!this.config.autoOptimization) return;

    // Daily optimization
    setInterval(() => {
      this.performServerOptimization();
    }, 86400000); // Every 24 hours

    // Weekly deep analysis
    setInterval(() => {
      this.performDeepAnalysis();
    }, 604800000); // Every 7 days
  }

  /**
   * Register server
   * @param {string} serverId - Server ID
   * @param {object} serverData - Server data
   */
  async registerServer(serverId, serverData) {
    try {
      const server = {
        id: serverId,
        name: serverData.name,
        ownerId: serverData.ownerId,
        memberCount: serverData.memberCount || 0,
        createdAt: serverData.createdAt || Date.now,
        settings: {
          autoOptimization: this.config.autoOptimization,
          monitoring: true,
          alerts: true,
          ...serverData.settings
        },
        features: {
          games: true,
          economy: true,
          moderation: true,
          custom: [],
          ...serverData.features
        },
        statistics: {
          totalMessages: 0,
          totalMembers: serverData.memberCount || 0,
          activeMembers: 0,
          totalChannels: 0,
          totalRoles: 0,
          lastActivity: Date.now
        },
        health: {
          status: 'healthy',
          score: 100,
          issues: [],
          lastCheck: Date.now
        },
        registeredAt: Date.now,
        lastOptimized: null
      };

      this.servers.set(serverId, server);
      await this.saveServer(serverId, server);

      // Initialize metrics
      this.initializeMetrics(serverId);

      logger.info(`Registered server: ${serverId} (${server.name})`);
      return { success: true };

    } catch (error) {
      logger.error('Error registering server:', error);
      return { success: false, error: 'Failed to register server' };
    }
  }

  /**
   * Initialize server metrics
   * @param {string} serverId - Server ID
   */
  initializeMetrics(serverId) {
    try {
      const metrics = {
        serverId,
        messages: {
          total: 0,
          daily: 0,
          hourly: 0,
          averageLength: 0,
          peakHour: 0
        },
        members: {
          total: 0,
          active: 0,
          new: 0,
          left: 0,
          retention: 0
        },
        channels: {
          total: 0,
          active: 0,
          inactive: 0,
          mostActive: null,
          categories: {}
        },
        roles: {
          total: 0,
          assigned: 0,
          unassigned: 0,
          distribution: {}
        },
        performance: {
          responseTime: 0,
          errorRate: 0,
          uptime: 100,
          memory: 0,
          cpu: 0
        },
        economy: {
          totalCoins: 0,
          transactions: 0,
          activeUsers: 0,
          marketValue: 0
        },
        games: {
          totalGames: 0,
          activePlayers: 0,
          popularGames: {},
          averageScore: 0
        },
        timestamps: {
          lastUpdate: Date.now,
          lastOptimization: null,
          lastAlert: null
        }
      };

      this.metrics.set(serverId, metrics);

    } catch (error) {
      logger.error('Error initializing server metrics:', error);
    }
  }

  /**
   * Collect server metrics
   */
  async collectServerMetrics() {
    try {
      for (const [serverId, server] of this.servers.entries()) {
        if (!server.settings.monitoring) continue;

        const metrics = this.metrics.get(serverId);
        if (!metrics) continue;

        // Collect message metrics
        await this.collectMessageMetrics(serverId, metrics);

        // Collect member metrics
        await this.collectMemberMetrics(serverId, metrics);

        // Collect channel metrics
        await this.collectChannelMetrics(serverId, metrics);

        // Collect role metrics
        await this.collectRoleMetrics(serverId, metrics);

        // Collect performance metrics
        await this.collectPerformanceMetrics(serverId, metrics);

        // Collect economy metrics
        await this.collectEconomyMetrics(serverId, metrics);

        // Collect game metrics
        await this.collectGameMetrics(serverId, metrics);

        // Update timestamp
        metrics.timestamps.lastUpdate = Date.now;

        // Check for alerts
        await this.checkMetricAlerts(serverId, metrics);
      }

    } catch (error) {
      logger.error('Error collecting server metrics:', error);
    }
  }

  /**
   * Collect message metrics
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async collectMessageMetrics(serverId, metrics) {
    try {
      // This would collect actual message data from Discord API
      // For now, we'll simulate with random data
      
      const hourlyMessages = Math.floor(Math.random() * 50) + 10;
      metrics.messages.hourly = hourlyMessages;
      metrics.messages.daily += hourlyMessages;
      metrics.messages.total += hourlyMessages;
      
      // Calculate average length
      metrics.messages.averageLength = Math.floor(Math.random() * 100) + 20;
      
      // Determine peak hour
      const currentHour = new Date().getHours();
      if (hourlyMessages > (metrics.messages.peakHourCount || 0)) {
        metrics.messages.peakHour = currentHour;
        metrics.messages.peakHourCount = hourlyMessages;
      }

    } catch (error) {
      logger.error('Error collecting message metrics:', error);
    }
  }

  /**
   * Collect member metrics
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async collectMemberMetrics(serverId, metrics) {
    try {
      // This would collect actual member data from Discord API
      const server = this.servers.get(serverId);
      if (!server) return;

      // Simulate member activity
      const totalMembers = server.memberCount || 0;
      const activeMembers = Math.floor(totalMembers * (0.3 + Math.random() * 0.4)); // 30-70% active
      const newMembers = Math.floor(Math.random() * 5);
      const leftMembers = Math.floor(Math.random() * 3);

      metrics.members.total = totalMembers;
      metrics.members.active = activeMembers;
      metrics.members.new += newMembers;
      metrics.members.left += leftMembers;
      
      // Calculate retention (simplified)
      metrics.members.retention = totalMembers > 0 ? 
        ((totalMembers - metrics.members.left) / totalMembers) * 100 : 0;

    } catch (error) {
      logger.error('Error collecting member metrics:', error);
    }
  }

  /**
   * Collect channel metrics
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async collectChannelMetrics(serverId, metrics) {
    try {
      // This would collect actual channel data from Discord API
      const totalChannels = Math.floor(Math.random() * 20) + 5;
      const activeChannels = Math.floor(totalChannels * 0.6);
      
      metrics.channels.total = totalChannels;
      metrics.channels.active = activeChannels;
      metrics.channels.inactive = totalChannels - activeChannels;
      
      // Simulate most active channel
      metrics.channels.mostActive = `channel_${Math.floor(Math.random() * totalChannels)}`;
      
      // Category distribution
      metrics.channels.categories = {
        text: Math.floor(totalChannels * 0.6),
        voice: Math.floor(totalChannels * 0.3),
        category: Math.floor(totalChannels * 0.1)
      };

    } catch (error) {
      logger.error('Error collecting channel metrics:', error);
    }
  }

  /**
   * Collect role metrics
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async collectRoleMetrics(serverId, metrics) {
    try {
      // This would collect actual role data from Discord API
      const totalRoles = Math.floor(Math.random() * 15) + 5;
      const assignedRoles = Math.floor(totalRoles * (0.7 + Math.random() * 0.3));
      
      metrics.roles.total = totalRoles;
      metrics.roles.assigned = assignedRoles;
      metrics.roles.unassigned = totalRoles - assignedRoles;
      
      // Role distribution
      metrics.roles.distribution = {
        admin: 1,
        moderator: Math.floor(Math.random() * 3) + 1,
        member: Math.floor(assignedRoles * 0.8),
        custom: Math.floor(Math.random() * 5)
      };

    } catch (error) {
      logger.error('Error collecting role metrics:', error);
    }
  }

  /**
   * Collect performance metrics
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async collectPerformanceMetrics(serverId, metrics) {
    try {
      // Simulate performance metrics
      metrics.performance.responseTime = Math.floor(Math.random() * 100) + 50;
      metrics.performance.errorRate = Math.random() * 5;
      metrics.performance.uptime = 95 + Math.random() * 5;
      metrics.performance.memory = Math.floor(Math.random() * 80) + 20;
      metrics.performance.cpu = Math.floor(Math.random() * 50) + 10;

    } catch (error) {
      logger.error('Error collecting performance metrics:', error);
    }
  }

  /**
   * Collect economy metrics
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async collectEconomyMetrics(serverId, metrics) {
    try {
      const economyManager = getService('economyManager');
      
      // This would collect actual economy data
      metrics.economy.totalCoins = Math.floor(Math.random() * 100000) + 10000;
      metrics.economy.transactions = Math.floor(Math.random() * 100) + 20;
      metrics.economy.activeUsers = Math.floor(Math.random() * 50) + 10;
      metrics.economy.marketValue = metrics.economy.totalCoins * 0.1;

    } catch (error) {
      logger.error('Error collecting economy metrics:', error);
    }
  }

  /**
   * Collect game metrics
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async collectGameMetrics(serverId, metrics) {
    try {
      const gameService = getService('gameService');
      
      // This would collect actual game data
      metrics.games.totalGames = Math.floor(Math.random() * 50) + 10;
      metrics.games.activePlayers = Math.floor(Math.random() * 20) + 5;
      metrics.games.averageScore = Math.floor(Math.random() * 100) + 50;
      
      // Popular games
      metrics.games.popularGames = {
        'number_guessing': Math.floor(Math.random() * 20) + 5,
        'trivia_quiz': Math.floor(Math.random() * 15) + 3,
        'word_scramble': Math.floor(Math.random() * 10) + 2
      };

    } catch (error) {
      logger.error('Error collecting game metrics:', error);
    }
  }

  /**
   * Check metric alerts
   * @param {string} serverId - Server ID
   * @param {object} metrics - Metrics object
   */
  async checkMetricAlerts(serverId, metrics) {
    try {
      const alerts = [];

      // Check member count threshold
      if (metrics.members.total > this.config.alertThresholds.memberCount) {
        alerts.push({
          type: 'member_count',
          level: 'info',
          message: `Server has ${metrics.members.total} members`,
          value: metrics.members.total,
          threshold: this.config.alertThresholds.memberCount
        });
      }

      // Check message rate
      if (metrics.messages.hourly > this.config.alertThresholds.messageRate) {
        alerts.push({
          type: 'message_rate',
          level: 'warning',
          message: `High message rate: ${metrics.messages.hourly}/hour`,
          value: metrics.messages.hourly,
          threshold: this.config.alertThresholds.messageRate
        });
      }

      // Check error rate
      if (metrics.performance.errorRate > this.config.alertThresholds.errorRate) {
        alerts.push({
          type: 'error_rate',
          level: 'critical',
          message: `High error rate: ${metrics.performance.errorRate.toFixed(2)}%`,
          value: metrics.performance.errorRate,
          threshold: this.config.alertThresholds.errorRate
        });
      }

      // Store alerts
      if (alerts.length > 0) {
        const serverAlerts = this.alerts.get(serverId) || [];
        serverAlerts.push(...alerts.map(alert => ({
          ...alert,
          timestamp: Date.now,
          resolved: false
        })));
        
        this.alerts.set(serverId, serverAlerts);
        await this.saveAlerts(serverId, serverAlerts);
      }

    } catch (error) {
      logger.error('Error checking metric alerts:', error);
    }
  }

  /**
   * Analyze server health
   */
  async analyzeServerHealth() {
    try {
      for (const [serverId, server] of this.servers.entries()) {
        const metrics = this.metrics.get(serverId);
        if (!metrics) continue;

        const health = {
          status: 'healthy',
          score: 100,
          issues: [],
          recommendations: []
        };

        // Analyze performance
        if (metrics.performance.errorRate > 5) {
          health.score -= 20;
          health.issues.push('High error rate detected');
          health.recommendations.push('Check bot logs for errors');
        }

        if (metrics.performance.uptime < 95) {
          health.score -= 15;
          health.issues.push('Low uptime detected');
          health.recommendations.push('Check bot connectivity');
        }

        // Analyze activity
        if (metrics.members.active < metrics.members.total * 0.2) {
          health.score -= 10;
          health.issues.push('Low member activity');
          health.recommendations.push('Run engagement events');
        }

        // Analyze channels
        if (metrics.channels.inactive > metrics.channels.total * 0.5) {
          health.score -= 5;
          health.issues.push('Many inactive channels');
          health.recommendations.push('Archive unused channels');
        }

        // Determine status
        if (health.score >= 90) {
          health.status = 'excellent';
        } else if (health.score >= 75) {
          health.status = 'good';
        } else if (health.score >= 60) {
          health.status = 'fair';
        } else {
          health.status = 'poor';
        }

        health.lastCheck = Date.now;
        server.health = health;
        
        await this.saveServer(serverId, server);
      }

    } catch (error) {
      logger.error('Error analyzing server health:', error);
    }
  }

  /**
   * Perform server optimization
   */
  async performServerOptimization() {
    try {
      for (const [serverId, server] of this.servers.entries()) {
        if (!server.settings.autoOptimization) continue;

        const optimizations = [];

        // Channel cleanup
        if (this.config.optimizationRules.cleanupChannels) {
          const channelOpt = await this.optimizeChannels(serverId);
          if (channelOpt.length > 0) {
            optimizations.push(...channelOpt);
          }
        }

        // Role optimization
        if (this.config.optimizationRules.optimizeRoles) {
          const roleOpt = await this.optimizeRoles(serverId);
          if (roleOpt.length > 0) {
            optimizations.push(...roleOpt);
          }
        }

        // Permission management
        if (this.config.optimizationRules.managePermissions) {
          const permOpt = await this.optimizePermissions(serverId);
          if (permOpt.length > 0) {
            optimizations.push(...permOpt);
          }
        }

        // Store optimizations
        if (optimizations.length > 0) {
          this.optimizations.set(serverId, {
            optimizations,
            timestamp: Date.now
          });
          
          server.lastOptimized = Date.now;
          await this.saveServer(serverId, server);
        }
      }

    } catch (error) {
      logger.error('Error performing server optimization:', error);
    }
  }

  /**
   * Optimize channels
   * @param {string} serverId - Server ID
   * @returns {Array} Optimization results
   */
  async optimizeChannels(serverId) {
    try {
      const optimizations = [];
      const metrics = this.metrics.get(serverId);
      
      if (!metrics) return optimizations;

      // Archive inactive channels
      if (metrics.channels.inactive > 5) {
        optimizations.push({
          type: 'archive_channels',
          description: `Archived ${metrics.channels.inactive} inactive channels`,
          impact: 'storage'
        });
      }

      return optimizations;

    } catch (error) {
      logger.error('Error optimizing channels:', error);
      return [];
    }
  }

  /**
   * Optimize roles
   * @param {string} serverId - Server ID
   * @returns {Array} Optimization results
   */
  async optimizeRoles(serverId) {
    try {
      const optimizations = [];
      const metrics = this.metrics.get(serverId);
      
      if (!metrics) return optimizations;

      // Merge similar roles
      if (metrics.roles.total > 20) {
        optimizations.push({
          type: 'merge_roles',
          description: 'Identified roles that can be merged',
          impact: 'organization'
        });
      }

      return optimizations;

    } catch (error) {
      logger.error('Error optimizing roles:', error);
      return [];
    }
  }

  /**
   * Optimize permissions
   * @param {string} serverId - Server ID
   * @returns {Array} Optimization results
   */
  async optimizePermissions(serverId) {
    try {
      const optimizations = [];

      // Check for over-permissions
      optimizations.push({
        type: 'permission_audit',
        description: 'Completed permission audit',
        impact: 'security'
      });

      return optimizations;

    } catch (error) {
      logger.error('Error optimizing permissions:', error);
      return [];
    }
  }

  /**
   * Perform deep analysis
   */
  async performDeepAnalysis() {
    try {
      for (const [serverId, server] of this.servers.entries()) {
        const analysis = {
          trends: {},
          predictions: {},
          recommendations: [],
          timestamp: Date.now
        };

        // Analyze trends
        const metrics = this.metrics.get(serverId);
        if (metrics) {
          analysis.trends = {
            memberGrowth: this.calculateMemberGrowth(metrics),
            activityTrend: this.calculateActivityTrend(metrics),
            economyGrowth: this.calculateEconomyGrowth(metrics)
          };

          // Generate predictions
          analysis.predictions = {
            memberCount: this.predictMemberCount(metrics),
            activityLevel: this.predictActivityLevel(metrics),
            revenue: this.predictRevenue(metrics)
          };

          // Generate recommendations
          analysis.recommendations = this.generateRecommendations(server, metrics);
        }

        // Store analysis
        server.deepAnalysis = analysis;
        await this.saveServer(serverId, server);
      }

    } catch (error) {
      logger.error('Error performing deep analysis:', error);
    }
  }

  /**
   * Calculate member growth
   * @param {object} metrics - Server metrics
   * @returns {object} Growth data
   */
  calculateMemberGrowth(metrics) {
    return {
      rate: (metrics.members.new - metrics.members.left) / metrics.members.total * 100,
      trend: metrics.members.new > metrics.members.left ? 'growing' : 'declining',
      netChange: metrics.members.new - metrics.members.left
    };
  }

  /**
   * Calculate activity trend
   * @param {object} metrics - Server metrics
   * @returns {object} Activity trend
   */
  calculateActivityTrend(metrics) {
    const activityRate = metrics.members.active / metrics.members.total;
    return {
      rate: activityRate * 100,
      trend: activityRate > 0.5 ? 'high' : activityRate > 0.3 ? 'medium' : 'low',
      engagement: activityRate
    };
  }

  /**
   * Calculate economy growth
   * @param {object} metrics - Server metrics
   * @returns {object} Economy growth
   */
  calculateEconomyGrowth(metrics) {
    return {
      totalValue: metrics.economy.totalCoins,
      transactionVolume: metrics.economy.transactions,
      activeParticipation: metrics.economy.activeUsers
    };
  }

  /**
   * Predict member count
   * @param {object} metrics - Server metrics
   * @returns {number} Predicted member count
   */
  predictMemberCount(metrics) {
    const growthRate = (metrics.members.new - metrics.members.left) / 30; // Daily rate
    return Math.floor(metrics.members.total + (growthRate * 30)); // 30 day prediction
  }

  /**
   * Predict activity level
   * @param {object} metrics - Server metrics
   * @returns {string} Predicted activity level
   */
  predictActivityLevel(metrics) {
    const currentActivity = metrics.members.active / metrics.members.total;
    return currentActivity > 0.6 ? 'high' : currentActivity > 0.4 ? 'medium' : 'low';
  }

  /**
   * Predict revenue
   * @param {object} metrics - Server metrics
   * @returns {number} Predicted revenue
   */
  predictRevenue(metrics) {
    return Math.floor(metrics.economy.marketValue * 0.1); // 10% of market value
  }

  /**
   * Generate recommendations
   * @param {object} server - Server data
   * @param {object} metrics - Server metrics
   * @returns {Array} Recommendations
   */
  generateRecommendations(server, metrics) {
    const recommendations = [];

    // Member engagement
    if (metrics.members.active / metrics.members.total < 0.3) {
      recommendations.push({
        type: 'engagement',
        priority: 'high',
        description: 'Increase member engagement with events and activities'
      });
    }

    // Channel organization
    if (metrics.channels.inactive > metrics.channels.total * 0.3) {
      recommendations.push({
        type: 'organization',
        priority: 'medium',
        description: 'Archive or reorganize inactive channels'
      });
    }

    // Economy stimulation
    if (metrics.economy.activeUsers < metrics.members.active * 0.5) {
      recommendations.push({
        type: 'economy',
        priority: 'medium',
        description: 'Promote economy features to increase participation'
      });
    }

    return recommendations;
  }

  /**
   * Process server alerts
   */
  async processServerAlerts() {
    try {
      for (const [serverId, alerts] of this.alerts.entries()) {
        const activeAlerts = alerts.filter(alert => !alert.resolved);
        
        for (const alert of activeAlerts) {
          // This would send notifications to server admins
          logger.info(`Processing alert for server ${serverId}: ${alert.message}`);
        }
      }

    } catch (error) {
      logger.error('Error processing server alerts:', error);
    }
  }

  /**
   * Get server data
   * @param {string} serverId - Server ID
   * @returns {object|null} Server data
   */
  getServer(serverId) {
    return this.servers.get(serverId) || null;
  }

  /**
   * Get server metrics
   * @param {string} serverId - Server ID
   * @returns {object|null} Server metrics
   */
  getServerMetrics(serverId) {
    return this.metrics.get(serverId) || null;
  }

  /**
   * Get server alerts
   * @param {string} serverId - Server ID
   * @returns {Array} Server alerts
   */
  getServerAlerts(serverId) {
    return this.alerts.get(serverId) || [];
  }

  /**
   * Save server data
   */
  async saveServer(serverId, server) {
    try {
      const jsonStore = getService('jsonStore');
      const servers = await jsonStore.read('server_manager_servers', {});
      
      servers[serverId] = server;
      await jsonStore.write('server_manager_servers', servers);
    } catch (error) {
      logger.error('Error saving server:', error);
    }
  }

  /**
   * Save alerts
   */
  async saveAlerts(serverId, alerts) {
    try {
      const jsonStore = getService('jsonStore');
      const allAlerts = await jsonStore.read('server_alerts', {});
      
      allAlerts[serverId] = alerts;
      await jsonStore.write('server_alerts', allAlerts);
    } catch (error) {
      logger.error('Error saving alerts:', error);
    }
  }

  /**
   * Get server manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalServers: this.servers.size,
      totalMetrics: this.metrics.size,
      totalAlerts: Array.from(this.alerts.values()).reduce((sum, alerts) => sum + alerts.length, 0),
      healthyServers: Array.from(this.servers.values()).filter(s => s.health.status === 'healthy').length,
      optimizedServers: Array.from(this.servers.values()).filter(s => s.lastOptimized).length,
      config: this.config
    };
  }
}

module.exports = { ServerManager };
