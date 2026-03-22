/**
 * =============================================================================
 *  Levels API
 *  Level and XP management API endpoints
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class LevelsAPI {
  constructor() {
    this.endpoints = new Map();
  }

  /**
   * Register levels API endpoints
   * @param {APIService} apiService - API service instance
   */
  async registerEndpoints(apiService) {
    // User level endpoints
    apiService.registerEndpoint('GET', '/levels/user/:userId', this.getUserLevel.bind(this), {
      description: 'Get user level information',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'user']
    });

    apiService.registerEndpoint('GET', '/levels/user/:userId/xp', this.getUserXP.bind(this), {
      description: 'Get user XP statistics',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'user', 'xp']
    });

    apiService.registerEndpoint('POST', '/levels/user/:userId/xp', this.addUserXP.bind(this), {
      description: 'Add XP to user',
      auth: true,
      rateLimit: true,
      permissions: ['levels.write'],
      tags: ['levels', 'user', 'xp']
    });

    // Leaderboard endpoints
    apiService.registerEndpoint('GET', '/levels/leaderboard', this.getLeaderboard.bind(this), {
      description: 'Get server leaderboard',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'leaderboard']
    });

    apiService.registerEndpoint('GET', '/levels/leaderboard/weekly', this.getWeeklyLeaderboard.bind(this), {
      description: 'Get weekly leaderboard',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'leaderboard', 'weekly']
    });

    apiService.registerEndpoint('GET', '/levels/user/:userId/rank', this.getUserRank.bind(this), {
      description: 'Get user rank on leaderboard',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'user', 'rank']
    });

    // Rewards endpoints
    apiService.registerEndpoint('GET', '/levels/rewards', this.getLevelRewards.bind(this), {
      description: 'Get level rewards',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'rewards']
    });

    apiService.registerEndpoint('GET', '/levels/user/:userId/rewards', this.getUserRewards.bind(this), {
      description: 'Get user earned rewards',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'user', 'rewards']
    });

    apiService.registerEndpoint('POST', '/levels/user/:userId/rewards/:rewardId/claim', this.claimReward.bind(this), {
      description: 'Claim level reward',
      auth: true,
      rateLimit: true,
      permissions: ['levels.write'],
      tags: ['levels', 'user', 'rewards']
    });

    // Milestones endpoints (premium)
    apiService.registerEndpoint('GET', '/levels/milestones', this.getMilestones.bind(this), {
      description: 'Get available milestones',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'milestones']
    });

    apiService.registerEndpoint('GET', '/levels/user/:userId/milestones', this.getUserMilestones.bind(this), {
      description: 'Get user milestones',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'user', 'milestones']
    });

    // Analytics endpoints
    apiService.registerEndpoint('GET', '/levels/analytics', this.getLevelAnalytics.bind(this), {
      description: 'Get level analytics',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'analytics']
    });

    apiService.registerEndpoint('GET', '/levels/analytics/xp', this.getXPAnalytics.bind(this), {
      description: 'Get XP analytics',
      auth: true,
      rateLimit: true,
      permissions: ['levels.read'],
      tags: ['levels', 'analytics', 'xp']
    });

    // Admin endpoints
    apiService.registerEndpoint('POST', '/levels/admin/user/:userId/level', this.setUserLevel.bind(this), {
      description: 'Set user level (admin)',
      auth: true,
      rateLimit: true,
      permissions: ['levels.admin'],
      tags: ['levels', 'admin']
    });

    apiService.registerEndpoint('POST', '/levels/admin/user/:userId/reset', this.resetUserXP.bind(this), {
      description: 'Reset user XP (admin)',
      auth: true,
      rateLimit: true,
      permissions: ['levels.admin'],
      tags: ['levels', 'admin']
    });

    apiService.registerEndpoint('POST', '/levels/admin/rewards', this.createLevelReward.bind(this), {
      description: 'Create level reward (admin)',
      auth: true,
      rateLimit: true,
      permissions: ['levels.admin'],
      tags: ['levels', 'admin', 'rewards']
    });

    logger.info('Levels API endpoints registered');
  }

  /**
   * Get user level information
   */
  async getUserLevel(req, res) {
    try {
      const levelsService = getService('levelsService');
      const { userId } = req.params;
      const { guildId } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check if user can access this data
      if (userId !== req.user.id && !await this.hasAdminPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const userStats = await levelsService.getUserStats(userId, guildId);

      if (!userStats) {
        req.apiService.sendSuccess(res, {
          userId,
          guildId,
          level: 1,
          xp: 0,
          message: 'User has not earned any XP yet'
        });
        return;
      }

      const nextLevelXP = levelsService.calculateXPForLevel(userStats.level + 1);
      const currentLevelXP = levelsService.calculateXPForLevel(userStats.level);
      const progressXP = userStats.xp - currentLevelXP;
      const requiredXP = nextLevelXP - currentLevelXP;
      const progress = Math.round((progressXP / requiredXP) * 100);

      const levelData = {
        userId,
        guildId,
        level: userStats.level,
        xp: userStats.xp,
        totalXP: userStats.totalXP || userStats.xp,
        progress: {
          current: progressXP,
          required: requiredXP,
          percentage: progress,
          nextLevelXP
        },
        statistics: {
          messageCount: userStats.messageCount || 0,
          voiceMinutes: userStats.voiceMinutes || 0,
          commandCount: userStats.commandCount || 0,
          lastActive: userStats.lastActive
        },
        createdAt: userStats.createdAt,
        updatedAt: userStats.updatedAt
      };

      req.apiService.sendSuccess(res, levelData);

    } catch (error) {
      logger.error('Error getting user level:', error);
      req.apiService.sendError(res, 500, 'Failed to get user level', error);
    }
  }

  /**
   * Get user XP statistics
   */
  async getUserXP(req, res) {
    try {
      const levelsService = getService('levelsService');
      const xpService = getService('xpService');
      const { userId } = req.params;
      const { guildId, timeframe = 'all' } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (userId !== req.user.id && !await this.hasAdminPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const userStats = await levelsService.getUserStats(userId, guildId);
      const weeklyStats = timeframe === 'week' ? await levelsService.getUserWeeklyStats(userId, guildId) : null;

      const xpMultiplier = xpService.getUserXPMultiplier(userId, guildId);

      const xpData = {
        userId,
        guildId,
        timeframe,
        current: {
          total: userStats?.xp || 0,
          level: userStats?.level || 1,
          multiplier: xpMultiplier
        },
        breakdown: {
          messages: userStats?.messageXP || 0,
          voice: userStats?.voiceXP || 0,
          commands: userStats?.commandXP || 0,
          bonuses: userStats?.bonusXP || 0
        },
        weekly: weeklyStats ? {
          total: weeklyStats.xp || 0,
          rank: weeklyStats.rank || null,
          change: weeklyStats.xpChange || 0
        } : null,
        sources: {
          messageCount: userStats?.messageCount || 0,
          voiceMinutes: userStats?.voiceMinutes || 0,
          commandCount: userStats?.commandCount || 0
        }
      };

      req.apiService.sendSuccess(res, xpData);

    } catch (error) {
      logger.error('Error getting user XP:', error);
      req.apiService.sendError(res, 500, 'Failed to get user XP', error);
    }
  }

  /**
   * Add XP to user
   */
  async addUserXP(req, res) {
    try {
      const levelsService = getService('levelsService');
      const { userId } = req.params;
      const { guildId, amount, source = 'api' } = req.body;

      if (!guildId || !amount) {
        req.apiService.sendError(res, 400, 'Guild ID and amount are required');
        return;
      }

      // Check permissions
      if (!await this.hasAdminPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      if (amount <= 0) {
        req.apiService.sendError(res, 400, 'Amount must be greater than 0');
        return;
      }

      const result = await levelsService.addXP(userId, guildId, amount, source);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          userId,
          guildId,
          amountAdded: amount,
          newTotal: result.newXP,
          newLevel: result.newLevel,
          levelUp: result.levelUp || false
        });
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to add XP');
      }

    } catch (error) {
      logger.error('Error adding user XP:', error);
      req.apiService.sendError(res, 500, 'Failed to add XP', error);
    }
  }

  /**
   * Get server leaderboard
   */
  async getLeaderboard(req, res) {
    try {
      const leaderboardService = getService('leaderboardService');
      const { guildId, page = 1, limit = 10, type = 'total' } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (!await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const leaderboardData = await leaderboardService.getLeaderboard(
        guildId, 
        type, 
        parseInt(page), 
        parseInt(limit)
      );

      const leaderboardResponse = {
        guildId,
        type,
        page: leaderboardData.currentPage,
        maxPage: leaderboardData.maxPage,
        totalUsers: leaderboardData.totalUsers,
        users: leaderboardData.users.map(user => ({
          userId: user.userId,
          level: user.level,
          xp: user.xp,
          rank: ((leaderboardData.currentPage - 1) * parseInt(limit)) + user.rank,
          statistics: {
            messageCount: user.messageCount,
            voiceMinutes: user.voiceMinutes,
            commandCount: user.commandCount
          }
        })),
        lastUpdated: leaderboardData.lastUpdated
      };

      req.apiService.sendSuccess(res, leaderboardResponse);

    } catch (error) {
      logger.error('Error getting leaderboard:', error);
      req.apiService.sendError(res, 500, 'Failed to get leaderboard', error);
    }
  }

  /**
   * Get weekly leaderboard
   */
  async getWeeklyLeaderboard(req, res) {
    try {
      const leaderboardService = getService('leaderboardService');
      const { guildId, page = 1, limit = 10 } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (!await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const leaderboardData = await leaderboardService.getLeaderboard(
        guildId, 
        'weekly', 
        parseInt(page), 
        parseInt(limit)
      );

      const weeklyLeaderboardResponse = {
        guildId,
        type: 'weekly',
        page: leaderboardData.currentPage,
        maxPage: leaderboardData.maxPage,
        totalUsers: leaderboardData.totalUsers,
        users: leaderboardData.users.map(user => ({
          userId: user.userId,
          weeklyXP: user.weeklyXP || 0,
          rank: ((leaderboardData.currentPage - 1) * parseInt(limit)) + user.rank,
          change: user.weeklyChange || 0
        })),
        weekStart: leaderboardData.weekStart,
        weekEnd: leaderboardData.weekEnd
      };

      req.apiService.sendSuccess(res, weeklyLeaderboardResponse);

    } catch (error) {
      logger.error('Error getting weekly leaderboard:', error);
      req.apiService.sendError(res, 500, 'Failed to get weekly leaderboard', error);
    }
  }

  /**
   * Get user rank
   */
  async getUserRank(req, res) {
    try {
      const leaderboardService = getService('leaderboardService');
      const { userId } = req.params;
      const { guildId, type = 'total' } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (userId !== req.user.id && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const rankData = await leaderboardService.getUserRank(userId, guildId, type);

      req.apiService.sendSuccess(res, {
        userId,
        guildId,
        type,
        rank: rankData.rank,
        totalUsers: rankData.totalUsers,
        percentile: rankData.percentile,
        xp: rankData.xp,
        level: rankData.level
      });

    } catch (error) {
      logger.error('Error getting user rank:', error);
      req.apiService.sendError(res, 500, 'Failed to get user rank', error);
    }
  }

  /**
   * Get level rewards
   */
  async getLevelRewards(req, res) {
    try {
      const rewardsService = getService('rewardsService');
      const { guildId, level } = req.query;

      let rewards;
      if (level) {
        rewards = rewardsService.getLevelReward(parseInt(level));
      } else {
        rewards = rewardsService.getAllLevelRewards();
      }

      const rewardsData = {
        guildId,
        level: level ? parseInt(level) : null,
        rewards: Array.isArray(rewards) ? rewards : [rewards].filter(r => r),
        total: Array.isArray(rewards) ? rewards.length : (rewards ? 1 : 0)
      };

      req.apiService.sendSuccess(res, rewardsData);

    } catch (error) {
      logger.error('Error getting level rewards:', error);
      req.apiService.sendError(res, 500, 'Failed to get level rewards', error);
    }
  }

  /**
   * Get user earned rewards
   */
  async getUserRewards(req, res) {
    try {
      const rewardsService = getService('rewardsService');
      const { userId } = req.params;
      const { guildId } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (userId !== req.user.id && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const userRewards = rewardsService.getUserRewards(userId, guildId);
      const claimedRewards = rewardsService.getUserClaimedRewards(userId, guildId);

      const rewardsData = {
        userId,
        guildId,
        earned: userRewards,
        claimed: claimedRewards,
        total: userRewards.length,
        claimedCount: claimedRewards.length
      };

      req.apiService.sendSuccess(res, rewardsData);

    } catch (error) {
      logger.error('Error getting user rewards:', error);
      req.apiService.sendError(res, 500, 'Failed to get user rewards', error);
    }
  }

  /**
   * Claim level reward
   */
  async claimReward(req, res) {
    try {
      const rewardsService = getService('rewardsService');
      const { userId, rewardId } = req.params;
      const { guildId } = req.body;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (userId !== req.user.id) {
        req.apiService.sendError(res, 403, 'Cannot claim rewards for other users');
        return;
      }

      const result = await rewardsService.claimReward(userId, guildId, rewardId);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          rewardId,
          claimed: true,
          reward: result.reward,
          message: 'Reward claimed successfully'
        });
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to claim reward');
      }

    } catch (error) {
      logger.error('Error claiming reward:', error);
      req.apiService.sendError(res, 500, 'Failed to claim reward', error);
    }
  }

  /**
   * Get available milestones
   */
  async getMilestones(req, res) {
    try {
      const milestoneService = getService('milestoneService');
      const { category, type } = req.query;

      let milestones = milestoneService.getAllMilestones();
      
      if (category) {
        milestones = milestones.filter(m => m.category === category);
      }
      
      if (type) {
        milestones = milestones.filter(m => m.type === type);
      }

      const milestonesData = {
        milestones,
        total: milestones.length,
        categories: [...new Set(milestones.map(m => m.category))],
        types: [...new Set(milestones.map(m => m.type))]
      };

      req.apiService.sendSuccess(res, milestonesData);

    } catch (error) {
      logger.error('Error getting milestones:', error);
      req.apiService.sendError(res, 500, 'Failed to get milestones', error);
    }
  }

  /**
   * Get user milestones
   */
  async getUserMilestones(req, res) {
    try {
      const milestoneService = getService('milestoneService');
      const { userId } = req.params;
      const { guildId } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (userId !== req.user.id && !await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const userMilestones = milestoneService.getUserMilestones(userId, guildId);
      const completionPercentage = milestoneService.getCompletionPercentage(userId, guildId);

      const milestonesData = {
        userId,
        guildId,
        milestones: userMilestones,
        total: userMilestones.length,
        completionPercentage,
        progress: {
          completed: userMilestones.filter(m => m.completed).length,
          inProgress: userMilestones.filter(m => !m.completed).length
        }
      };

      req.apiService.sendSuccess(res, milestonesData);

    } catch (error) {
      logger.error('Error getting user milestones:', error);
      req.apiService.sendError(res, 500, 'Failed to get user milestones', error);
    }
  }

  /**
   * Get level analytics
   */
  async getLevelAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week' } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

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
      logger.error('Error getting level analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get analytics', error);
    }
  }

  /**
   * Get XP analytics
   */
  async getXPAnalytics(req, res) {
    try {
      const analyticsService = getService('analyticsService');
      const { guildId, timeframe = 'week' } = req.query;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check permissions
      if (!await this.hasGuildPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const xpAnalytics = analyticsService.getXPAnalytics(guildId, timeframe);

      const analyticsData = {
        guildId,
        timeframe,
        xpAnalytics,
        generatedAt: new Date().toISOString()
      };

      req.apiService.sendSuccess(res, analyticsData);

    } catch (error) {
      logger.error('Error getting XP analytics:', error);
      req.apiService.sendError(res, 500, 'Failed to get XP analytics', error);
    }
  }

  /**
   * Set user level (admin)
   */
  async setUserLevel(req, res) {
    try {
      const levelsService = getService('levelsService');
      const { userId } = req.params;
      const { guildId, level } = req.body;

      if (!guildId || !level) {
        req.apiService.sendError(res, 400, 'Guild ID and level are required');
        return;
      }

      // Check admin permissions
      if (!await this.hasAdminPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const result = await levelsService.setUserLevel(userId, guildId, parseInt(level));

      if (result.success) {
        req.apiService.sendSuccess(res, {
          userId,
          guildId,
          newLevel: result.newLevel,
          newXP: result.newXP,
          message: 'User level set successfully'
        });
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to set user level');
      }

    } catch (error) {
      logger.error('Error setting user level:', error);
      req.apiService.sendError(res, 500, 'Failed to set user level', error);
    }
  }

  /**
   * Reset user XP (admin)
   */
  async resetUserXP(req, res) {
    try {
      const levelsService = getService('levelsService');
      const { userId } = req.params;
      const { guildId } = req.body;

      if (!guildId) {
        req.apiService.sendError(res, 400, 'Guild ID is required');
        return;
      }

      // Check admin permissions
      if (!await this.hasAdminPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const result = await levelsService.resetUserXP(userId, guildId);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          userId,
          guildId,
          message: 'User XP reset successfully'
        });
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to reset user XP');
      }

    } catch (error) {
      logger.error('Error resetting user XP:', error);
      req.apiService.sendError(res, 500, 'Failed to reset user XP', error);
    }
  }

  /**
   * Create level reward (admin)
   */
  async createLevelReward(req, res) {
    try {
      const rewardsService = getService('rewardsService');
      const { guildId, level, reward } = req.body;

      if (!guildId || !level || !reward) {
        req.apiService.sendError(res, 400, 'Guild ID, level, and reward are required');
        return;
      }

      // Check admin permissions
      if (!await this.hasAdminPermission(req.user.id, guildId)) {
        req.apiService.sendError(res, 403, 'Insufficient permissions');
        return;
      }

      const result = await rewardsService.createLevelReward(guildId, parseInt(level), reward);

      if (result.success) {
        req.apiService.sendSuccess(res, {
          guildId,
          level,
          rewardId: result.rewardId,
          message: 'Level reward created successfully'
        }, 201);
      } else {
        req.apiService.sendError(res, 400, result.reason || 'Failed to create level reward');
      }

    } catch (error) {
      logger.error('Error creating level reward:', error);
      req.apiService.sendError(res, 500, 'Failed to create level reward', error);
    }
  }

  /**
   * Check if user has admin permission
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {boolean} True if has admin permission
   */
  async hasAdminPermission(userId, guildId) {
    try {
      const client = getService('bot').getClient();
      const guild = client.guilds.cache.get(guildId);
      
      if (!guild) {
        return false;
      }

      const member = guild.members.cache.get(userId);
      return member && member.permissions.has('Administrator');

    } catch (error) {
      logger.error('Error checking admin permission:', error);
      return false;
    }
  }

  /**
   * Check if user has guild permission
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {boolean} True if has guild permission
   */
  async hasGuildPermission(userId, guildId) {
    try {
      const client = getService('bot').getClient();
      const guild = client.guilds.cache.get(guildId);
      
      if (!guild) {
        return false;
      }

      const member = guild.members.cache.get(userId);
      return member !== null;

    } catch (error) {
      logger.error('Error checking guild permission:', error);
      return false;
    }
  }
}

module.exports = { LevelsAPI };
