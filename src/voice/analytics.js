/**
 * =============================================================================
 *  Engagement Analyzer
 *  Cross-server activity analytics for leaderboards and insights
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class EngagementAnalyzer {
  constructor() {
    this.analytics = new Map(); // userId -> analytics data
    this.crossServer = new Map(); // userId -> cross-server data
    this.insights = new Map(); // insightId -> insight data
    this.reports = new Map(); // reportId -> report data
    this.config = {
      enabled: true,
      analysisInterval: 300000, // 5 minutes
      reportInterval: 3600000, // 1 hour
      insightThreshold: 0.8,
      maxReports: 50,
      retentionDays: 30
    };
  }

  /**
   * Initialize engagement analyzer
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load analytics
      await this.loadAnalytics();
      
      // Load cross-server data
      await this.loadCrossServer();
      
      // Load insights
      await this.loadInsights();
      
      // Load reports
      await this.loadReports();
      
      // Setup analysis intervals
      this.setupAnalysisIntervals();
      
      // Generate initial insights
      await this.generateInitialInsights();
      
      logger.info('Engagement analyzer initialized');
    } catch (error) {
      logger.error('Failed to initialize engagement analyzer:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('engagement_analyzer_config', {
        enabled: true,
        analysisInterval: 300000,
        reportInterval: 3600000,
        insightThreshold: 0.8,
        maxReports: 50,
        retentionDays: 30,
        features: {
          analytics: true,
          crossServer: true,
          insights: true,
          reports: true,
          trends: true,
          predictions: true
        },
        analytics: {
          realTime: true,
          historical: true,
          comparative: true,
          predictive: true,
          patterns: true
        },
        crossServer: {
          tracking: true,
          ranking: true,
          comparison: true,
          aggregation: true,
          insights: true
        },
        insights: {
          automatic: true,
          thresholds: true,
          patterns: true,
          anomalies: true,
          recommendations: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Engagement analyzer configuration loaded');
    } catch (error) {
      logger.error('Error loading engagement analyzer configuration:', error);
    }
  }

  /**
   * Load analytics
   */
  async loadAnalytics() {
    try {
      const jsonStore = getService('jsonStore');
      const analytics = await jsonStore.read('engagement_analytics', {});
      
      for (const [userId, analyticsData] of Object.entries(analytics)) {
        this.analytics.set(userId, analyticsData);
      }
      
      logger.debug(`Loaded analytics for ${this.analytics.size} users`);
    } catch (error) {
      logger.error('Error loading analytics:', error);
    }
  }

  /**
   * Load cross-server data
   */
  async loadCrossServer() {
    try {
      const jsonStore = getService('jsonStore');
      const crossServer = await jsonStore.read('cross_server_analytics', {});
      
      for (const [userId, crossServerData] of Object.entries(crossServer)) {
        this.crossServer.set(userId, crossServerData);
      }
      
      logger.debug(`Loaded cross-server data for ${this.crossServer.size} users`);
    } catch (error) {
      logger.error('Error loading cross-server data:', error);
    }
  }

  /**
   * Load insights
   */
  async loadInsights() {
    try {
      const jsonStore = getService('jsonStore');
      const insights = await jsonStore.read('engagement_insights', {});
      
      for (const [insightId, insightData] of Object.entries(insights)) {
        this.insights.set(insightId, insightData);
      }
      
      logger.debug(`Loaded ${this.insights.size} engagement insights`);
    } catch (error) {
      logger.error('Error loading insights:', error);
    }
  }

  /**
   * Load reports
   */
  async loadReports() {
    try {
      const jsonStore = getService('jsonStore');
      const reports = await jsonStore.read('engagement_reports', {});
      
      for (const [reportId, reportData] of Object.entries(reports)) {
        this.reports.set(reportId, reportData);
      }
      
      logger.debug(`Loaded ${this.reports.size} engagement reports`);
    } catch (error) {
      logger.error('Error loading reports:', error);
    }
  }

  /**
   * Setup analysis intervals
   */
  setupAnalysisIntervals() {
    // Update analytics
    setInterval(() => {
      this.updateAnalytics();
    }, this.config.analysisInterval);

    // Generate insights
    setInterval(() => {
      this.generateInsights();
    }, 600000); // Every 10 minutes

    // Generate reports
    setInterval(() => {
      this.generateReports();
    }, this.config.reportInterval);

    // Update cross-server data
    setInterval(() => {
      this.updateCrossServerData();
    }, 300000); // Every 5 minutes

    // Clean up old data
    setInterval(() => {
      this.cleanupOldData();
    }, 3600000); // Every hour

    // Save data periodically
    setInterval(() => {
      this.saveAnalyticsData();
    }, 600000); // Every 10 minutes
  }

  /**
   * Generate initial insights
   */
  async generateInitialInsights() {
    try {
      // Generate basic insights about user engagement patterns
      await this.generateEngagementInsights();
      await this.generateActivityInsights();
      await this.generateCrossServerInsights();

    } catch (error) {
      logger.error('Error generating initial insights:', error);
    }
  }

  /**
   * Update analytics
   */
  async updateAnalytics() {
    try {
      const activityTracker = getService('activityTracker');
      const voiceTracker = getService('voiceTracker');
      const socialLeaderboard = getService('socialLeaderboard');
      
      if (!activityTracker) return;

      // Update analytics for all users
      for (const [userId, activity] of activityTracker.activities.entries()) {
        await this.updateUserAnalytics(userId, activity);
      }

      // Update cross-server rankings
      await this.updateCrossServerRankings();

    } catch (error) {
      logger.error('Error updating analytics:', error);
    }
  }

  /**
   * Update user analytics
   * @param {string} userId - User ID
   * @param {object} activity - User activity data
   */
  async updateUserAnalytics(userId, activity) {
    try {
      let analytics = this.analytics.get(userId);
      
      if (!analytics) {
        analytics = {
          userId,
          engagement: {
            score: 0,
            level: 0,
            rank: 0,
            percentile: 0
          },
          activity: {
            messages: 0,
            reactions: 0,
            voiceTime: 0,
            gameTime: 0,
            interactions: 0
          },
          patterns: {
            daily: new Map(),
            weekly: new Map(),
            hourly: new Map(),
            channels: new Map(),
            servers: new Map()
          },
          trends: {
            growth: [],
            engagement: [],
            activity: []
          },
          predictions: {
            nextLevel: null,
            streakBreak: null,
            peakHours: [],
            preferredChannels: []
          },
          insights: [],
          lastUpdated: Date.now
        };
        this.analytics.set(userId, analytics);
      }

      // Calculate engagement metrics
      analytics.engagement.score = this.calculateEngagementScore(activity);
      analytics.engagement.level = this.calculateEngagementLevel(analytics.engagement.score);
      
      // Update activity metrics
      analytics.activity.messages = activity.total.messages || 0;
      analytics.activity.reactions = activity.total.reactions || 0;
      analytics.activity.voiceTime = activity.total.voiceTime || 0;
      analytics.activity.gameTime = activity.total.gameTime || 0;
      analytics.activity.interactions = (activity.total.messages || 0) + (activity.total.reactions || 0);

      // Update patterns
      await this.updateActivityPatterns(userId, analytics, activity);

      // Update trends
      await this.updateActivityTrends(userId, analytics, activity);

      // Generate predictions
      await this.generatePredictions(userId, analytics, activity);

      analytics.lastUpdated = Date.now;

    } catch (error) {
      logger.error('Error updating user analytics:', error);
    }
  }

  /**
   * Calculate engagement score
   * @param {object} activity - User activity data
   * @returns {number} Engagement score
   */
  calculateEngagementScore(activity) {
    try {
      let score = 0;

      // Message engagement (weight: 1)
      score += (activity.total.messages || 0) * 1;

      // Reaction engagement (weight: 0.5)
      score += (activity.total.reactions || 0) * 0.5;

      // Voice engagement (weight: 2)
      score += Math.floor((activity.total.voiceTime || 0) / 60000) * 2; // Convert to minutes

      // Game engagement (weight: 3)
      score += (activity.total.games || 0) * 3;

      // Quality factors
      if (activity.total.characters && activity.total.messages > 0) {
        const avgMessageLength = activity.total.characters / activity.total.messages;
        if (avgMessageLength > 20) score *= 1.1; // Bonus for meaningful messages
      }

      if (activity.total.words && activity.total.messages > 0) {
        const avgWords = activity.total.words / activity.total.messages;
        if (avgWords > 5) score *= 1.05; // Bonus for detailed messages
      }

      return Math.floor(score);

    } catch (error) {
      logger.error('Error calculating engagement score:', error);
      return 0;
    }
  }

  /**
   * Calculate engagement level
   * @param {number} score - Engagement score
   * @returns {number} Engagement level
   */
  calculateEngagementLevel(score) {
    if (score < 50) return 1;
    if (score < 150) return 2;
    if (score < 300) return 3;
    if (score < 500) return 4;
    if (score < 1000) return 5;
    if (score < 2500) return 6;
    if (score < 5000) return 7;
    if (score < 10000) return 8;
    if (score < 25000) return 9;
    return 10; // Max level
  }

  /**
   * Update activity patterns
   * @param {string} userId - User ID
   * @param {object} analytics - Analytics data
   * @param {object} activity - Activity data
   */
  async updateActivityPatterns(userId, analytics, activity) {
    try {
      // Update daily patterns
      const today = new Date().toDateString();
      analytics.patterns.daily.set(today, analytics.activity.interactions);

      // Update hourly patterns
      const currentHour = new Date().getHours();
      analytics.patterns.hourly.set(currentHour, (analytics.patterns.hourly.get(currentHour) || 0) + 1);

      // Update channel patterns (would need channel data from activity)
      // Update server patterns (would need server data from activity)

      // Keep only recent data
      const cutoffDate = new Date(Date.now - (30 * 24 * 60 * 60 * 1000));
      
      for (const [date] of analytics.patterns.daily.entries()) {
        if (new Date(date) < cutoffDate) {
          analytics.patterns.daily.delete(date);
        }
      }

    } catch (error) {
      logger.error('Error updating activity patterns:', error);
    }
  }

  /**
   * Update activity trends
   * @param {string} userId - User ID
   * @param {object} analytics - Analytics data
   * @param {object} activity - Activity data
   */
  async updateActivityTrends(userId, analytics, activity) {
    try {
      const now = Date.now;
      
      // Add current engagement to trend
      analytics.trends.engagement.push({
        timestamp: now,
        value: analytics.engagement.score
      });

      // Add current activity to trend
      analytics.trends.activity.push({
        timestamp: now,
        value: analytics.activity.interactions
      });

      // Keep only last 100 data points
      if (analytics.trends.engagement.length > 100) {
        analytics.trends.engagement = analytics.trends.engagement.slice(-100);
      }
      
      if (analytics.trends.activity.length > 100) {
        analytics.trends.activity = analytics.trends.activity.slice(-100);
      }

      // Calculate growth trend
      if (analytics.trends.engagement.length >= 2) {
        const recent = analytics.trends.engagement.slice(-7); // Last 7 data points
        const older = analytics.trends.engagement.slice(-14, -7); // Previous 7 data points
        
        if (recent.length === 7 && older.length === 7) {
          const recentAvg = recent.reduce((sum, point) => sum + point.value, 0) / recent.length;
          const olderAvg = older.reduce((sum, point) => sum + point.value, 0) / older.length;
          
          const growth = ((recentAvg - olderAvg) / olderAvg) * 100;
          
          analytics.trends.growth.push({
            timestamp: now,
            value: growth
          });

          // Keep only last 50 growth points
          if (analytics.trends.growth.length > 50) {
            analytics.trends.growth = analytics.trends.growth.slice(-50);
          }
        }
      }

    } catch (error) {
      logger.error('Error updating activity trends:', error);
    }
  }

  /**
   * Generate predictions
   * @param {string} userId - User ID
   * @param {object} analytics - Analytics data
   * @param {object} activity - Activity data
   */
  async generatePredictions(userId, analytics, activity) {
    try {
      // Predict next level
      const currentXP = analytics.engagement.score;
      const nextLevelXP = this.getXPForLevel(analytics.engagement.level + 1);
      
      if (nextLevelXP > currentXP) {
        const recentGrowth = this.getRecentGrowth(analytics.trends.growth);
        if (recentGrowth > 0) {
          const daysToNextLevel = Math.ceil((nextLevelXP - currentXP) / (recentGrowth * currentXP / 100));
          analytics.predictions.nextLevel = {
            targetLevel: analytics.engagement.level + 1,
            estimatedDays: daysToNextLevel,
            confidence: Math.min(0.9, recentGrowth / 10)
          };
        }
      }

      // Predict streak break
      const activityTracker = getService('activityTracker');
      if (activityTracker) {
        const streak = activityTracker.getUserStreak(userId);
        if (streak && streak.current > 0) {
          const pattern = this.getStreakPattern(userId, analytics);
          analytics.predictions.streakBreak = {
            currentStreak: streak.current,
            riskLevel: this.calculateStreakRisk(pattern),
            confidence: 0.7
          };
        }
      }

      // Predict peak hours
      analytics.predictions.peakHours = this.getPeakHours(analytics.patterns.hourly);

      // Predict preferred channels
      analytics.predictions.preferredChannels = this.getPreferredChannels(analytics.patterns.channels);

    } catch (error) {
      logger.error('Error generating predictions:', error);
    }
  }

  /**
   * Get XP for level
   * @param {number} level - Target level
   * @returns {number} Required XP
   */
  getXPForLevel(level) {
    const xpRequirements = [0, 50, 150, 300, 500, 1000, 2500, 5000, 10000, 25000];
    return xpRequirements[level] || 50000;
  }

  /**
   * Get recent growth
   * @param {Array} growthTrend - Growth trend data
   * @returns {number} Recent growth percentage
   */
  getRecentGrowth(growthTrend) {
    if (growthTrend.length < 2) return 0;
    
    const recent = growthTrend.slice(-5); // Last 5 points
    return recent.reduce((sum, point) => sum + point.value, 0) / recent.length;
  }

  /**
   * Get streak pattern
   * @param {string} userId - User ID
   * @param {object} analytics - Analytics data
   * @returns {object} Streak pattern
   */
  getStreakPattern(userId, analytics) {
    // This would analyze streak patterns
    return {
      consistency: 0.8,
      averageGap: 1.2,
      riskFactors: []
    };
  }

  /**
   * Calculate streak risk
   * @param {object} pattern - Streak pattern
   * @returns {string} Risk level
   */
  calculateStreakRisk(pattern) {
    if (pattern.consistency > 0.9) return 'low';
    if (pattern.consistency > 0.7) return 'medium';
    return 'high';
  }

  /**
   * Get peak hours
   * @param {Map} hourlyPattern - Hourly pattern data
   * @returns {Array} Peak hours
   */
  getPeakHours(hourlyPattern) {
    const hours = Array.from(hourlyPattern.entries())
      .sort(([, a], [, b]) => b - a)
      .slice(0, 3)
      .map(([hour]) => parseInt(hour));

    return hours;
  }

  /**
   * Get preferred channels
   * @param {Map} channelPattern - Channel pattern data
   * @returns {Array} Preferred channels
   */
  getPreferredChannels(channelPattern) {
    // This would return most active channels
    return [];
  }

  /**
   * Update cross-server rankings
   */
  async updateCrossServerRankings() {
    try {
      if (!this.config.enabled) return;

      // Get all user analytics
      const allAnalytics = Array.from(this.analytics.values());

      // Sort by engagement score
      allAnalytics.sort((a, b) => b.engagement.score - a.engagement.score);

      // Update ranks and percentiles
      const totalUsers = allAnalytics.length;
      
      for (let i = 0; i < allAnalytics.length; i++) {
        const analytics = allAnalytics[i];
        analytics.engagement.rank = i + 1;
        analytics.engagement.percentile = ((totalUsers - i) / totalUsers) * 100;

        // Update cross-server data
        await this.updateCrossServerData(analytics.userId, analytics);
      }

    } catch (error) {
      logger.error('Error updating cross-server rankings:', error);
    }
  }

  /**
   * Update cross-server data
   * @param {string} userId - User ID
   * @param {object} analytics - Analytics data
   */
  async updateCrossServerData(userId, analytics) {
    try {
      let crossServer = this.crossServer.get(userId);
      
      if (!crossServer) {
        crossServer = {
          userId,
          servers: new Map(),
          totalScore: 0,
          globalRank: 0,
          serverRanks: new Map(),
          achievements: new Set(),
          firstSeen: Date.now,
          lastActive: Date.now
        };
        this.crossServer.set(userId, crossServer);
      }

      crossServer.totalScore = analytics.engagement.score;
      crossServer.globalRank = analytics.engagement.rank;
      crossServer.lastActive = Date.now;

    } catch (error) {
      logger.error('Error updating cross-server data:', error);
    }
  }

  /**
   * Generate insights
   */
  async generateInsights() {
    try {
      await this.generateEngagementInsights();
      await this.generateActivityInsights();
      await this.generateCrossServerInsights();
      await this.generateAnomalyInsights();

    } catch (error) {
      logger.error('Error generating insights:', error);
    }
  }

  /**
   * Generate engagement insights
   */
  async generateEngagementInsights() {
    try {
      const allAnalytics = Array.from(this.analytics.values());
      
      // Find highly engaged users
      const highlyEngaged = allAnalytics.filter(a => a.engagement.percentile >= 90);
      
      if (highlyEngaged.length > 0) {
        const insight = {
          id: `engagement_high_${Date.now()}`,
          type: 'engagement',
          category: 'positive',
          title: 'High Engagement Detected',
          description: `${highlyEngaged.length} users showing exceptional engagement levels`,
          data: {
            users: highlyEngaged.map(a => a.userId),
            averageScore: highlyEngaged.reduce((sum, a) => sum + a.engagement.score, 0) / highlyEngaged.length,
            percentile: 90
          },
          timestamp: Date.now,
          confidence: 0.9
        };

        this.insights.set(insight.id, insight);
      }

      // Find disengaged users
      const disengaged = allAnalytics.filter(a => a.engagement.percentile <= 10);
      
      if (disengaged.length > 0) {
        const insight = {
          id: `engagement_low_${Date.now()}`,
          type: 'engagement',
          category: 'concern',
          title: 'Low Engagement Detected',
          description: `${disengaged.length} users showing minimal engagement`,
          data: {
            users: disengaged.map(a => a.userId),
            averageScore: disengaged.reduce((sum, a) => sum + a.engagement.score, 0) / disengaged.length,
            percentile: 10
          },
          timestamp: Date.now,
          confidence: 0.8
        };

        this.insights.set(insight.id, insight);
      }

    } catch (error) {
      logger.error('Error generating engagement insights:', error);
    }
  }

  /**
   * Generate activity insights
   */
  async generateActivityInsights() {
    try {
      // Analyze activity patterns
      const allAnalytics = Array.from(this.analytics.values());
      
      // Find users with unusual activity patterns
      for (const analytics of allAnalytics) {
        const pattern = this.analyzeActivityPattern(analytics);
        
        if (pattern.unusual && pattern.confidence >= this.config.insightThreshold) {
          const insight = {
            id: `activity_pattern_${analytics.userId}_${Date.now()}`,
            type: 'activity',
            category: pattern.positive ? 'opportunity' : 'concern',
            title: `Unusual Activity Pattern: ${analytics.userId}`,
            description: pattern.description,
            data: {
              userId: analytics.userId,
              pattern: pattern,
              confidence: pattern.confidence
            },
            timestamp: Date.now,
            confidence: pattern.confidence
          };

          this.insights.set(insight.id, insight);
        }
      }

    } catch (error) {
      logger.error('Error generating activity insights:', error);
    }
  }

  /**
   * Analyze activity pattern
   * @param {object} analytics - User analytics
   * @returns {object} Pattern analysis
   */
  analyzeActivityPattern(analytics) {
    try {
      // Check for sudden activity spikes
      const recentActivity = analytics.trends.activity.slice(-7);
      const olderActivity = analytics.trends.activity.slice(-14, -7);
      
      if (recentActivity.length >= 3 && olderActivity.length >= 3) {
        const recentAvg = recentActivity.reduce((sum, point) => sum + point.value, 0) / recentActivity.length;
        const olderAvg = olderActivity.reduce((sum, point) => sum + point.value, 0) / olderActivity.length;
        
        const change = (recentAvg - olderAvg) / olderAvg;
        
        if (Math.abs(change) > 0.5) { // 50% change
          return {
            unusual: true,
            positive: change > 0,
            description: change > 0 ? 'Significant activity increase detected' : 'Significant activity decrease detected',
            confidence: Math.min(0.9, Math.abs(change)),
            change: change
          };
        }
      }

      return { unusual: false };

    } catch (error) {
      logger.error('Error analyzing activity pattern:', error);
      return { unusual: false };
    }
  }

  /**
   * Generate cross-server insights
   */
  async generateCrossServerInsights() {
    try {
      const crossServerData = Array.from(this.crossServer.values());
      
      // Find cross-server power users
      const powerUsers = crossServerData.filter(cs => cs.servers.size >= 3 && cs.globalRank <= 100);
      
      if (powerUsers.length > 0) {
        const insight = {
          id: `cross_server_power_${Date.now()}`,
          type: 'cross_server',
          category: 'positive',
          title: 'Cross-Server Power Users',
          description: `${powerUsers.length} users active across multiple servers with high rankings`,
          data: {
            users: powerUsers.map(cs => cs.userId),
            averageServers: powerUsers.reduce((sum, cs) => sum + cs.servers.size, 0) / powerUsers.length,
            averageRank: powerUsers.reduce((sum, cs) => sum + cs.globalRank, 0) / powerUsers.length
          },
          timestamp: Date.now,
          confidence: 0.85
        };

        this.insights.set(insight.id, insight);
      }

    } catch (error) {
      logger.error('Error generating cross-server insights:', error);
    }
  }

  /**
   * Generate anomaly insights
   */
  async generateAnomalyInsights() {
    try {
      // This would detect anomalies in user behavior
      logger.debug('Generating anomaly insights');
    } catch (error) {
      logger.error('Error generating anomaly insights:', error);
    }
  }

  /**
   * Generate reports
   */
  async generateReports() {
    try {
      // Generate daily engagement report
      await this.generateEngagementReport();
      
      // Generate activity trends report
      await this.generateActivityReport();
      
      // Generate cross-server report
      await this.generateCrossServerReport();

    } catch (error) {
      logger.error('Error generating reports:', error);
    }
  }

  /**
   * Generate engagement report
   */
  async generateEngagementReport() {
    try {
      const allAnalytics = Array.from(this.analytics.values());
      
      const report = {
        id: `engagement_report_${Date.now()}`,
        type: 'engagement',
        title: 'Daily Engagement Report',
        generated: Date.now,
        period: 'daily',
        metrics: {
          totalUsers: allAnalytics.length,
          averageEngagement: allAnalytics.reduce((sum, a) => sum + a.engagement.score, 0) / allAnalytics.length,
          averageLevel: allAnalytics.reduce((sum, a) => sum + a.engagement.level, 0) / allAnalytics.length,
          topEngagers: allAnalytics.sort((a, b) => b.engagement.score - a.engagement.score).slice(0, 10),
          levelDistribution: this.calculateLevelDistribution(allAnalytics)
        },
        insights: Array.from(this.insights.values())
          .filter(i => i.type === 'engagement')
          .slice(-10)
      };

      this.reports.set(report.id, report);

    } catch (error) {
      logger.error('Error generating engagement report:', error);
    }
  }

  /**
   * Generate activity report
   */
  async generateActivityReport() {
    try {
      const allAnalytics = Array.from(this.analytics.values());
      
      const report = {
        id: `activity_report_${Date.now()}`,
        type: 'activity',
        title: 'Daily Activity Report',
        generated: Date.now,
        period: 'daily',
        metrics: {
          totalMessages: allAnalytics.reduce((sum, a) => sum + a.activity.messages, 0),
          totalReactions: allAnalytics.reduce((sum, a) => sum + a.activity.reactions, 0),
          totalVoiceTime: allAnalytics.reduce((sum, a) => sum + a.activity.voiceTime, 0),
          totalGameTime: allAnalytics.reduce((sum, a) => sum + a.activity.gameTime, 0),
          averageInteractions: allAnalytics.reduce((sum, a) => sum + a.activity.interactions, 0) / allAnalytics.length
        },
        insights: Array.from(this.insights.values())
          .filter(i => i.type === 'activity')
          .slice(-10)
      };

      this.reports.set(report.id, report);

    } catch (error) {
      logger.error('Error generating activity report:', error);
    }
  }

  /**
   * Generate cross-server report
   */
  async generateCrossServerReport() {
    try {
      const crossServerData = Array.from(this.crossServer.values());
      
      const report = {
        id: `cross_server_report_${Date.now()}`,
        type: 'cross_server',
        title: 'Cross-Server Report',
        generated: Date.now,
        period: 'daily',
        metrics: {
          totalCrossServerUsers: crossServerData.length,
          averageServersPerUser: crossServerData.reduce((sum, cs) => sum + cs.servers.size, 0) / crossServerData.length,
          topGlobalUsers: crossServerData.sort((a, b) => a.globalRank - b.globalRank).slice(0, 10),
          serverDistribution: this.calculateServerDistribution(crossServerData)
        },
        insights: Array.from(this.insights.values())
          .filter(i => i.type === 'cross_server')
          .slice(-10)
      };

      this.reports.set(report.id, report);

    } catch (error) {
      logger.error('Error generating cross-server report:', error);
    }
  }

  /**
   * Calculate level distribution
   * @param {Array} analytics - Analytics data
   * @returns {object} Level distribution
   */
  calculateLevelDistribution(analytics) {
    const distribution = {};
    
    for (let level = 1; level <= 10; level++) {
      distribution[level] = analytics.filter(a => a.engagement.level === level).length;
    }
    
    return distribution;
  }

  /**
   * Calculate server distribution
   * @param {Array} crossServerData - Cross-server data
   * @returns {object} Server distribution
   */
  calculateServerDistribution(crossServerData) {
    const distribution = {};
    
    for (const cs of crossServerData) {
      const serverCount = cs.servers.size;
      distribution[serverCount] = (distribution[serverCount] || 0) + 1;
    }
    
    return distribution;
  }

  /**
   * Clean up old data
   */
  async cleanupOldData() {
    try {
      const cutoffTime = Date.now - (this.config.retentionDays * 24 * 60 * 60 * 1000);
      let cleaned = 0;

      // Clean up old insights
      for (const [insightId, insight] of this.insights.entries()) {
        if (insight.timestamp < cutoffTime) {
          this.insights.delete(insightId);
          cleaned++;
        }
      }

      // Clean up old reports
      for (const [reportId, report] of this.reports.entries()) {
        if (report.generated < cutoffTime) {
          this.reports.delete(reportId);
          cleaned++;
        }
      }

      // Keep only recent reports
      if (this.reports.size > this.config.maxReports) {
        const reports = Array.from(this.reports.entries())
          .sort(([, a], [, b]) => b.generated - a.generated);
        
        const toRemove = reports.slice(this.config.maxReports);
        for (const [reportId] of toRemove) {
          this.reports.delete(reportId);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} old analytics data`);
      }

    } catch (error) {
      logger.error('Error cleaning up old data:', error);
    }
  }

  /**
   * Save analytics data
   */
  async saveAnalyticsData() {
    try {
      const jsonStore = getService('jsonStore');

      // Save analytics
      const analytics = await jsonStore.read('engagement_analytics', {});
      
      for (const [userId, userAnalytics] of this.analytics.entries()) {
        const analyticsData = {
          ...userAnalytics,
          patterns: {
            daily: Object.fromEntries(userAnalytics.patterns.daily),
            weekly: Object.fromEntries(userAnalytics.patterns.weekly),
            hourly: Object.fromEntries(userAnalytics.patterns.hourly),
            channels: Object.fromEntries(userAnalytics.patterns.channels),
            servers: Object.fromEntries(userAnalytics.patterns.servers)
          }
        };
        
        analytics[userId] = analyticsData;
      }
      
      await jsonStore.write('engagement_analytics', analytics);

      // Save cross-server data
      const crossServer = await jsonStore.read('cross_server_analytics', {});
      
      for (const [userId, crossServerData] of this.crossServer.entries()) {
        const crossServerDataToSave = {
          ...crossServerData,
          servers: Object.fromEntries(crossServerData.servers),
          serverRanks: Object.fromEntries(crossServerData.serverRanks),
          achievements: Array.from(crossServerData.achievements)
        };
        
        crossServer[userId] = crossServerDataToSave;
      }
      
      await jsonStore.write('cross_server_analytics', crossServer);

      // Save insights
      const insights = await jsonStore.read('engagement_insights', {});
      
      for (const [insightId, insight] of this.insights.entries()) {
        insights[insightId] = insight;
      }
      
      await jsonStore.write('engagement_insights', insights);

      // Save reports
      const reports = await jsonStore.read('engagement_reports', {});
      
      for (const [reportId, report] of this.reports.entries()) {
        reports[reportId] = report;
      }
      
      await jsonStore.write('engagement_reports', reports);

    } catch (error) {
      logger.error('Error saving analytics data:', error);
    }
  }

  /**
   * Get user analytics
   * @param {string} userId - User ID
   * @returns {object|null} User analytics
   */
  getUserAnalytics(userId) {
    return this.analytics.get(userId) || null;
  }

  /**
   * Get cross-server data
   * @param {string} userId - User ID
   * @returns {object|null} Cross-server data
   */
  getCrossServerData(userId) {
    return this.crossServer.get(userId) || null;
  }

  /**
   * Get insights
   * @param {string} type - Insight type (optional)
   * @param {string} category - Insight category (optional)
   * @returns {Array} Insights
   */
  getInsights(type = null, category = null) {
    let insights = Array.from(this.insights.values());
    
    if (type) {
      insights = insights.filter(i => i.type === type);
    }
    
    if (category) {
      insights = insights.filter(i => i.category === category);
    }

    return insights.sort((a, b) => b.timestamp - a.timestamp);
  }

  /**
   * Get reports
   * @param {string} type - Report type (optional)
   * @returns {Array} Reports
   */
  getReports(type = null) {
    let reports = Array.from(this.reports.values());
    
    if (type) {
      reports = reports.filter(r => r.type === type);
    }

    return reports.sort((a, b) => b.generated - a.generated);
  }

  /**
   * Get engagement analyzer statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalUsers = this.analytics.size;
    const totalCrossServer = this.crossServer.size;
    const totalInsights = this.insights.size;
    const totalReports = this.reports.size;
    const averageEngagement = Array.from(this.analytics.values())
      .reduce((sum, analytics) => sum + analytics.engagement.score, 0) / totalUsers || 0;

    return {
      totalUsers,
      totalCrossServer,
      totalInsights,
      totalReports,
      averageEngagement,
      averageLevel: Array.from(this.analytics.values())
        .reduce((sum, analytics) => sum + analytics.engagement.level, 0) / totalUsers || 0,
      config: this.config
    };
  }
}

module.exports = { EngagementAnalyzer };
