/**
 * =============================================================================
 *  Social Leaderboard Manager
 *  Cross-server leaderboards and competitions with rankings and rewards
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class SocialLeaderboard {
  constructor() {
    this.leaderboards = new Map(); // leaderboardId -> leaderboard data
    this.rankings = new Map(); // leaderboardId -> ranking data
    this.competitions = new Map(); // competitionId -> competition data
    this.crossServerData = new Map(); // userId -> cross-server data
    this.config = {
      enabled: true,
      maxLeaderboards: 20,
      maxEntriesPerLeaderboard: 1000,
      updateInterval: 300000, // 5 minutes
      resetInterval: 604800000, // 7 days
      crossServerEnabled: true,
      rewardTopN: 10
    };
  }

  /**
   * Initialize social leaderboard manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load leaderboards
      await this.loadLeaderboards();
      
      // Load rankings
      await this.loadRankings();
      
      // Load competitions
      await this.loadCompetitions();
      
      // Load cross-server data
      await this.loadCrossServerData();
      
      // Setup default leaderboards
      this.setupDefaultLeaderboards();
      
      // Setup leaderboard intervals
      this.setupLeaderboardIntervals();
      
      logger.info('Social leaderboard manager initialized');
    } catch (error) {
      logger.error('Failed to initialize social leaderboard manager:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('social_leaderboard_config', {
        enabled: true,
        maxLeaderboards: 20,
        maxEntriesPerLeaderboard: 1000,
        updateInterval: 300000,
        resetInterval: 604800000,
        crossServerEnabled: true,
        rewardTopN: 10,
        features: {
          leaderboards: true,
          rankings: true,
          competitions: true,
          crossServer: true,
          rewards: true,
          analytics: true
        },
        leaderboards: {
          global: true,
          server: true,
          weekly: true,
          monthly: true,
          seasonal: true,
          allTime: true
        },
        rankings: {
          experience: true,
          reputation: true,
          games: true,
          economy: true,
          social: true,
          custom: true
        },
        competitions: {
          enabled: true,
          automatic: true,
          manual: true,
          seasonal: true,
          special: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Social leaderboard configuration loaded');
    } catch (error) {
      logger.error('Error loading social leaderboard configuration:', error);
    }
  }

  /**
   * Load leaderboards
   */
  async loadLeaderboards() {
    try {
      const jsonStore = getService('jsonStore');
      const leaderboards = await jsonStore.read('social_leaderboards', {});
      
      for (const [leaderboardId, leaderboardData] of Object.entries(leaderboards)) {
        this.leaderboards.set(leaderboardId, leaderboardData);
      }
      
      logger.debug(`Loaded ${this.leaderboards.size} leaderboards`);
    } catch (error) {
      logger.error('Error loading leaderboards:', error);
    }
  }

  /**
   * Load rankings
   */
  async loadRankings() {
    try {
      const jsonStore = getService('jsonStore');
      const rankings = await jsonStore.read('social_rankings', {});
      
      for (const [leaderboardId, rankingData] of Object.entries(rankings)) {
        this.rankings.set(leaderboardId, rankingData);
      }
      
      logger.debug(`Loaded rankings for ${this.rankings.size} leaderboards`);
    } catch (error) {
      logger.error('Error loading rankings:', error);
    }
  }

  /**
   * Load competitions
   */
  async loadCompetitions() {
    try {
      const jsonStore = getService('jsonStore');
      const competitions = await jsonStore.read('social_competitions', {});
      
      for (const [competitionId, competitionData] of Object.entries(competitions)) {
        this.competitions.set(competitionId, competitionData);
      }
      
      logger.debug(`Loaded ${this.competitions.size} competitions`);
    } catch (error) {
      logger.error('Error loading competitions:', error);
    }
  }

  /**
   * Load cross-server data
   */
  async loadCrossServerData() {
    try {
      const jsonStore = getService('jsonStore');
      const crossServerData = await jsonStore.read('cross_server_data', {});
      
      for (const [userId, userData] of Object.entries(crossServerData)) {
        this.crossServerData.set(userId, userData);
      }
      
      logger.debug(`Loaded cross-server data for ${this.crossServerData.size} users`);
    } catch (error) {
      logger.error('Error loading cross-server data:', error);
    }
  }

  /**
   * Setup default leaderboards
   */
  setupDefaultLeaderboards() {
    // Global reputation leaderboard
    this.addLeaderboard('global_reputation', {
      name: 'Global Reputation',
      description: 'Top reputation across all servers',
      type: 'global',
      category: 'reputation',
      scoring: 'reputation',
      timeframe: 'all_time',
      maxEntries: 100,
      resetSchedule: null,
      rewards: {
        1: { coins: 1000, xp: 500, badge: 'reputation_champion' },
        2: { coins: 500, xp: 250, badge: 'reputation_master' },
        3: { coins: 250, xp: 125, badge: 'reputation_expert' }
      },
      created: Date.now,
      active: true
    });

    // Global games leaderboard
    this.addLeaderboard('global_games', {
      name: 'Global Games Master',
      description: 'Top gamers across all servers',
      type: 'global',
      category: 'games',
      scoring: 'game_score',
      timeframe: 'weekly',
      maxEntries: 50,
      resetSchedule: 'weekly',
      rewards: {
        1: { coins: 750, xp: 375, badge: 'gaming_champion' },
        2: { coins: 375, xp: 188, badge: 'gaming_master' },
        3: { coins: 188, xp: 94, badge: 'gaming_expert' }
      },
      created: Date.now,
      active: true
    });

    // Cross-server social leaderboard
    this.addLeaderboard('cross_server_social', {
      name: 'Cross-Server Social',
      description: 'Most social users across all servers',
      type: 'cross_server',
      category: 'social',
      scoring: 'social_score',
      timeframe: 'monthly',
      maxEntries: 100,
      resetSchedule: 'monthly',
      rewards: {
        1: { coins: 1500, xp: 750, badge: 'social_champion' },
        2: { coins: 750, xp: 375, badge: 'social_master' },
        3: { coins: 375, xp: 188, badge: 'social_expert' }
      },
      created: Date.now,
      active: true
    });

    // Weekly economy leaderboard
    this.addLeaderboard('weekly_economy', {
      name: 'Weekly Economy Master',
      description: 'Top economy performers this week',
      type: 'global',
      category: 'economy',
      scoring: 'wealth',
      timeframe: 'weekly',
      maxEntries: 25,
      resetSchedule: 'weekly',
      rewards: {
        1: { coins: 2000, xp: 1000, badge: 'economy_champion' },
        2: { coins: 1000, xp: 500, badge: 'economy_master' },
        3: { coins: 500, xp: 250, badge: 'economy_expert' }
      },
      created: Date.now,
      active: true
    });

    // Server-specific reputation leaderboard
    this.addLeaderboard('server_reputation', {
      name: 'Server Reputation',
      description: 'Top reputation in this server',
      type: 'server',
      category: 'reputation',
      scoring: 'reputation',
      timeframe: 'all_time',
      maxEntries: 20,
      resetSchedule: null,
      rewards: {
        1: { coins: 100, xp: 50, title: 'Server_Reputation_Master' },
        2: { coins: 50, xp: 25, title: 'Server_Reputation_Expert' },
        3: { coins: 25, xp: 13, title: 'Server_Reputation_Advanced' }
      },
      created: Date.now,
      active: true
    });

    logger.debug('Setup default leaderboards');
  }

  /**
   * Setup leaderboard intervals
   */
  setupLeaderboardIntervals() {
    // Update leaderboards
    setInterval(() => {
      this.updateAllLeaderboards();
    }, this.config.updateInterval);

    // Reset periodic leaderboards
    setInterval(() => {
      this.resetPeriodicLeaderboards();
    }, this.config.resetInterval);

    // Process competitions
    setInterval(() => {
      this.processCompetitions();
    }, 600000); // Every 10 minutes

    // Update cross-server data
    setInterval(() => {
      this.updateCrossServerData();
    }, 600000); // Every 10 minutes
  }

  /**
   * Add leaderboard
   * @param {string} leaderboardId - Leaderboard ID
   * @param {object} leaderboard - Leaderboard data
   */
  addLeaderboard(leaderboardId, leaderboard) {
    try {
      const leaderboardData = {
        id: leaderboardId,
        name: leaderboard.name,
        description: leaderboard.description,
        type: leaderboard.type || 'global',
        category: leaderboard.category || 'general',
        scoring: leaderboard.scoring || 'points',
        timeframe: leaderboard.timeframe || 'all_time',
        maxEntries: leaderboard.maxEntries || 100,
        resetSchedule: leaderboard.resetSchedule || null,
        rewards: leaderboard.rewards || {},
        created: leaderboard.created || Date.now,
        active: leaderboard.active !== false,
        statistics: {
          totalEntries: 0,
          lastUpdated: null,
          averageScore: 0
        }
      };

      this.leaderboards.set(leaderboardId, leaderboardData);
      
      // Initialize rankings
      this.rankings.set(leaderboardId, {
        leaderboardId,
        entries: new Map(),
        lastUpdated: Date.now
      });

      logger.info(`Added leaderboard: ${leaderboardId}`);

    } catch (error) {
      logger.error('Error adding leaderboard:', error);
    }
  }

  /**
   * Update user score
   * @param {string} leaderboardId - Leaderboard ID
   * @param {string} userId - User ID
   * @param {string} serverId - Server ID
   * @param {number} score - Score to add
   * @returns {object} Update result
   */
  async updateUserScore(leaderboardId, userId, serverId, score) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      if (!leaderboard || !leaderboard.active) {
        return { success: false, error: 'Leaderboard not found or inactive' };
      }

      const rankings = this.rankings.get(leaderboardId);
      if (!rankings) {
        return { success: false, error: 'Rankings not found' };
      }

      // Get existing entry or create new one
      const entryKey = this.getEntryKey(userId, serverId, leaderboard.type);
      let entry = rankings.entries.get(entryKey);

      if (!entry) {
        entry = {
          userId,
          serverId,
          score: 0,
          rank: 0,
          lastUpdated: Date.now,
          data: {}
        };
      }

      // Update score
      entry.score += score;
      entry.lastUpdated = Date.now;

      // Store entry
      rankings.entries.set(entryKey, entry);
      rankings.lastUpdated = Date.now;

      // Update cross-server data if enabled
      if (this.config.crossServerEnabled && leaderboard.type === 'global') {
        await this.updateUserCrossServerData(userId, leaderboard.category, score);
      }

      // Recalculate rankings
      await this.recalculateRankings(leaderboardId);

      await this.saveRankings(leaderboardId, rankings);

      logger.debug(`Updated score for user ${userId} in leaderboard ${leaderboardId}: +${score}`);
      return { success: true, newScore: entry.score };

    } catch (error) {
      logger.error('Error updating user score:', error);
      return { success: false, error: 'Failed to update score' };
    }
  }

  /**
   * Get entry key
   * @param {string} userId - User ID
   * @param {string} serverId - Server ID
   * @param {string} type - Leaderboard type
   * @returns {string} Entry key
   */
  getEntryKey(userId, serverId, type) {
    switch (type) {
      case 'server':
        return `${serverId}:${userId}`;
      case 'cross_server':
        return `cross:${userId}`;
      case 'global':
      default:
        return `global:${userId}`;
    }
  }

  /**
   * Update user cross-server data
   * @param {string} userId - User ID
   * @param {string} category - Category
   * @param {number} score - Score
   */
  async updateUserCrossServerData(userId, category, score) {
    try {
      let userData = this.crossServerData.get(userId);
      
      if (!userData) {
        userData = {
          userId,
          servers: new Set(),
          categories: {},
          totalScore: 0,
          lastUpdated: Date.now
        };
      }

      // Update category score
      userData.categories[category] = (userData.categories[category] || 0) + score;
      userData.totalScore += score;
      userData.lastUpdated = Date.now;

      this.crossServerData.set(userId, userData);

    } catch (error) {
      logger.error('Error updating user cross-server data:', error);
    }
  }

  /**
   * Recalculate rankings
   * @param {string} leaderboardId - Leaderboard ID
   */
  async recalculateRankings(leaderboardId) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      const rankings = this.rankings.get(leaderboardId);
      
      if (!leaderboard || !rankings) return;

      // Sort entries by score
      const sortedEntries = Array.from(rankings.entries.values())
        .sort((a, b) => b.score - a.score)
        .slice(0, leaderboard.maxEntries);

      // Update ranks
      for (let i = 0; i < sortedEntries.length; i++) {
        sortedEntries[i].rank = i + 1;
        rankings.entries.set(this.getEntryKey(sortedEntries[i].userId, sortedEntries[i].serverId, leaderboard.type), sortedEntries[i]);
      }

      // Update statistics
      leaderboard.statistics.totalEntries = rankings.entries.size;
      leaderboard.statistics.lastUpdated = Date.now;
      leaderboard.statistics.averageScore = sortedEntries.length > 0 ? 
        sortedEntries.reduce((sum, entry) => sum + entry.score, 0) / sortedEntries.length : 0;

    } catch (error) {
      logger.error('Error recalculating rankings:', error);
    }
  }

  /**
   * Get leaderboard rankings
   * @param {string} leaderboardId - Leaderboard ID
   * @param {number} limit - Result limit
   * @param {string} serverId - Server ID (for server-specific leaderboards)
   * @returns {Array} Rankings
   */
  getLeaderboardRankings(leaderboardId, limit = 50, serverId = null) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      const rankings = this.rankings.get(leaderboardId);
      
      if (!leaderboard || !rankings) {
        return [];
      }

      let entries = Array.from(rankings.entries.values());

      // Filter by server if server-specific
      if (leaderboard.type === 'server' && serverId) {
        entries = entries.filter(entry => entry.serverId === serverId);
      }

      // Sort by rank and limit
      return entries
        .sort((a, b) => a.rank - b.rank)
        .slice(0, limit);

    } catch (error) {
      logger.error('Error getting leaderboard rankings:', error);
      return [];
    }
  }

  /**
   * Get user rank
   * @param {string} leaderboardId - Leaderboard ID
   * @param {string} userId - User ID
   * @param {string} serverId - Server ID
   * @returns {object|null} User rank data
   */
  getUserRank(leaderboardId, userId, serverId = null) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      const rankings = this.rankings.get(leaderboardId);
      
      if (!leaderboard || !rankings) {
        return null;
      }

      const entryKey = this.getEntryKey(userId, serverId || 'global', leaderboard.type);
      const entry = rankings.entries.get(entryKey);
      
      if (!entry) {
        return null;
      }

      return {
        userId: entry.userId,
        rank: entry.rank,
        score: entry.score,
        serverId: entry.serverId,
        lastUpdated: entry.lastUpdated
      };

    } catch (error) {
      logger.error('Error getting user rank:', error);
      return null;
    }
  }

  /**
   * Create competition
   * @param {string} serverId - Server ID
   * @param {object} competitionData - Competition data
   * @returns {object} Creation result
   */
  async createCompetition(serverId, competitionData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Competition system disabled' };
      }

      const competitionId = `comp_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      
      const competition = {
        id: competitionId,
        serverId,
        name: competitionData.name,
        description: competitionData.description || '',
        type: competitionData.type || 'leaderboard',
        leaderboardId: competitionData.leaderboardId,
        startTime: competitionData.startTime || Date.now,
        endTime: competitionData.endTime || Date.now + (7 * 24 * 60 * 60 * 1000), // 1 week
        requirements: competitionData.requirements || [],
        rewards: competitionData.rewards || {},
        settings: {
          autoStart: competitionData.autoStart !== false,
          public: competitionData.public !== false,
          allowJoin: competitionData.allowJoin !== false
        },
        created: Date.now,
        createdBy: competitionData.createdBy,
        status: 'upcoming',
        statistics: {
          participants: 0,
          totalScore: 0,
          averageScore: 0
        }
      };

      this.competitions.set(competitionId, competition);

      // Create temporary leaderboard for competition
      if (competition.leaderboardId) {
        const tempLeaderboardId = `comp_${competitionId}`;
        this.addLeaderboard(tempLeaderboardId, {
          name: competition.name,
          description: `Competition leaderboard for ${competition.name}`,
          type: 'server',
          category: 'competition',
          scoring: 'competition_score',
          timeframe: 'competition',
          maxEntries: 50,
          resetSchedule: null,
          rewards: competition.rewards
        });
      }

      await this.saveCompetition(competitionId, competition);

      logger.info(`Created competition: ${competitionId}`);
      return { success: true, competitionId };

    } catch (error) {
      logger.error('Error creating competition:', error);
      return { success: false, error: 'Failed to create competition' };
    }
  }

  /**
   * Join competition
   * @param {string} competitionId - Competition ID
   * @param {string} userId - User ID
   * @returns {object} Join result
   */
  async joinCompetition(competitionId, userId) {
    try {
      const competition = this.competitions.get(competitionId);
      if (!competition) {
        return { success: false, error: 'Competition not found' };
      }

      if (competition.status !== 'active') {
        return { success: false, error: 'Competition is not active' };
      }

      if (!competition.settings.allowJoin) {
        return { success: false, error: 'Joining not allowed' };
      }

      // Check requirements
      const requirementCheck = await this.checkRequirements(userId, competition.requirements);
      if (!requirementCheck.met) {
        return { success: false, error: requirementCheck.reason };
      }

      // Add user to competition leaderboard
      if (competition.leaderboardId) {
        const tempLeaderboardId = `comp_${competitionId}`;
        await this.updateUserScore(tempLeaderboardId, userId, competition.serverId, 0);
      }

      competition.statistics.participants++;

      await this.saveCompetition(competitionId, competition);

      logger.info(`User ${userId} joined competition ${competitionId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error joining competition:', error);
      return { success: false, error: 'Failed to join competition' };
    }
  }

  /**
   * Check requirements
   * @param {string} userId - User ID
   * @param {Array} requirements - Requirements array
   * @returns {object} Requirement check result
   */
  async checkRequirements(userId, requirements) {
    try {
      for (const requirement of requirements) {
        switch (requirement.type) {
          case 'level':
            const profileManager = getService('profileManager');
            const profile = profileManager ? await profileManager.getUserProfile(userId) : null;
            
            if (!profile || (profile.data.level || 1) < requirement.value) {
              return { met: false, reason: `Level ${requirement.value} required` };
            }
            break;

          case 'reputation':
            const reputationManager = getService('reputationManager');
            const reputation = reputationManager ? reputationManager.getReputation(userId) : null;
            
            if (!reputation || reputation.reputation < requirement.value) {
              return { met: false, reason: `${requirement.value} reputation required` };
            }
            break;

          case 'role':
            const hasRole = await this.checkUserRole(userId, requirement.value);
            if (!hasRole) {
              return { met: false, reason: `Role ${requirement.value} required` };
            }
            break;
        }
      }

      return { met: true };

    } catch (error) {
      logger.error('Error checking requirements:', error);
      return { met: false, reason: 'Requirement check failed' };
    }
  }

  /**
   * Check user role
   * @param {string} userId - User ID
   * @param {string} requiredRole - Required role
   * @returns {boolean} Has role
   */
  async checkUserRole(userId, requiredRole) {
    try {
      // This would check actual Discord roles
      // For now, simulate with random check
      return Math.random() > 0.3; // 70% chance of having required role
    } catch (error) {
      logger.error('Error checking user role:', error);
      return false;
    }
  }

  /**
   * Update all leaderboards
   */
  async updateAllLeaderboards() {
    try {
      for (const [leaderboardId, leaderboard] of this.leaderboards.entries()) {
        if (!leaderboard.active) continue;

        await this.updateLeaderboard(leaderboardId);
      }

    } catch (error) {
      logger.error('Error updating all leaderboards:', error);
    }
  }

  /**
   * Update leaderboard
   * @param {string} leaderboardId - Leaderboard ID
   */
  async updateLeaderboard(leaderboardId) {
    try {
      const leaderboard = this.leaderboards.get(leaderboardId);
      if (!leaderboard) return;

      // This would gather fresh data from various services
      // For now, we'll simulate with random updates
      const rankings = this.rankings.get(leaderboardId);
      if (rankings) {
        // Simulate some score changes
        for (const [key, entry] of rankings.entries.entries()) {
          if (Math.random() > 0.8) { // 20% chance of score change
            entry.score += Math.floor(Math.random() * 10) - 5; // Random change between -5 and +5
            entry.lastUpdated = Date.now;
          }
        }

        await this.recalculateRankings(leaderboardId);
        await this.saveRankings(leaderboardId, rankings);
      }

    } catch (error) {
      logger.error('Error updating leaderboard:', error);
    }
  }

  /**
   * Reset periodic leaderboards
   */
  async resetPeriodicLeaderboards() {
    try {
      const now = Date.now;
      let resetCount = 0;

      for (const [leaderboardId, leaderboard] of this.leaderboards.entries()) {
        if (!leaderboard.resetSchedule) continue;

        let shouldReset = false;

        switch (leaderboard.resetSchedule) {
          case 'daily':
            shouldReset = this.shouldResetDaily(leaderboard, now);
            break;
          case 'weekly':
            shouldReset = this.shouldResetWeekly(leaderboard, now);
            break;
          case 'monthly':
            shouldReset = this.shouldResetMonthly(leaderboard, now);
            break;
        }

        if (shouldReset) {
          await this.resetLeaderboard(leaderboardId);
          resetCount++;
        }
      }

      if (resetCount > 0) {
        logger.info(`Reset ${resetCount} periodic leaderboards`);
      }

    } catch (error) {
      logger.error('Error resetting periodic leaderboards:', error);
    }
  }

  /**
   * Check if should reset daily
   * @param {object} leaderboard - Leaderboard data
   * @param {number} now - Current timestamp
   * @returns {boolean} Should reset
   */
  shouldResetDaily(leaderboard, now) {
    // This would check if it's a new day
    // For now, simulate with random chance
    return Math.random() > 0.9; // 10% chance
  }

  /**
   * Check if should reset weekly
   * @param {object} leaderboard - Leaderboard data
   * @param {number} now - Current timestamp
   * @returns {boolean} Should reset
   */
  shouldResetWeekly(leaderboard, now) {
    // This would check if it's a new week
    // For now, simulate with random chance
    return Math.random() > 0.85; // 15% chance
  }

  /**
   * Check if should reset monthly
   * @param {object} leaderboard - Leaderboard data
   * @param {number} now - Current timestamp
   * @returns {boolean} Should reset
   */
  shouldResetMonthly(leaderboard, now) {
    // This would check if it's a new month
    // For now, simulate with random chance
    return Math.random() > 0.95; // 5% chance
  }

  /**
   * Reset leaderboard
   * @param {string} leaderboardId - Leaderboard ID
   */
  async resetLeaderboard(leaderboardId) {
    try {
      const rankings = this.rankings.get(leaderboardId);
      if (rankings) {
        // Clear all entries
        rankings.entries.clear();
        rankings.lastUpdated = Date.now;
        
        await this.saveRankings(leaderboardId, rankings);
      }

      logger.info(`Reset leaderboard: ${leaderboardId}`);

    } catch (error) {
      logger.error('Error resetting leaderboard:', error);
    }
  }

  /**
   * Process competitions
   */
  async processCompetitions() {
    try {
      const now = Date.now;

      for (const [competitionId, competition] of this.competitions.entries()) {
        let statusChanged = false;

        // Check if competition should start
        if (competition.status === 'upcoming' && now >= competition.startTime) {
          competition.status = 'active';
          statusChanged = true;
        }

        // Check if competition should end
        if (competition.status === 'active' && now >= competition.endTime) {
          competition.status = 'completed';
          statusChanged = true;
          
          // Process competition results
          await this.processCompetitionResults(competitionId);
        }

        if (statusChanged) {
          await this.saveCompetition(competitionId, competition);
        }
      }

    } catch (error) {
      logger.error('Error processing competitions:', error);
    }
  }

  /**
   * Process competition results
   * @param {string} competitionId - Competition ID
   */
  async processCompetitionResults(competitionId) {
    try {
      const competition = this.competitions.get(competitionId);
      if (!competition) return;

      const tempLeaderboardId = `comp_${competitionId}`;
      const rankings = this.getLeaderboardRankings(tempLeaderboardId, competition.settings.maxWinners || this.config.rewardTopN);

      // Distribute rewards
      for (let i = 0; i < rankings.length; i++) {
        const rank = i + 1;
        const entry = rankings[i];
        const reward = competition.rewards[rank];

        if (reward) {
          await this.distributeCompetitionReward(entry.userId, reward, competition);
        }
      }

      logger.info(`Processed results for competition ${competitionId}`);

    } catch (error) {
      logger.error('Error processing competition results:', error);
    }
  }

  /**
   * Distribute competition reward
   * @param {string} userId - User ID
   * @param {object} reward - Reward data
   * @param {object} competition - Competition data
   */
  async distributeCompetitionReward(userId, reward, competition) {
    try {
      const economyManager = getService('economyManager');
      const profileManager = getService('profileManager');

      // Distribute coins
      if (reward.coins && economyManager) {
        await economyManager.addCoins(userId, reward.coins, `competition_win:${competition.id}`);
      }

      // Distribute XP
      if (reward.xp) {
        // This would integrate with leveling system
        logger.debug(`Added ${reward.xp} XP to user ${userId} for competition win`);
      }

      // Distribute badge
      if (reward.badge && profileManager) {
        await profileManager.addBadge(userId, {
          name: reward.badge.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
          description: `Won in competition: ${competition.name}`,
          icon: '🏆',
          color: '#ffd700',
          rarity: 'rare',
          source: 'competition'
        });
      }

      // Distribute title
      if (reward.title && profileManager) {
        await profileManager.addTitle(userId, {
          name: reward.title,
          description: `Title from competition: ${competition.name}`,
          color: '#ffffff',
          source: 'competition'
        });
      }

    } catch (error) {
      logger.error('Error distributing competition reward:', error);
    }
  }

  /**
   * Update cross-server data
   */
  async updateCrossServerData() {
    try {
      if (!this.config.crossServerEnabled) return;

      // This would update cross-server statistics
      logger.debug('Updating cross-server data');

    } catch (error) {
      logger.error('Error updating cross-server data:', error);
    }
  }

  /**
   * Get leaderboards
   * @param {string} type - Leaderboard type (optional)
   * @param {string} category - Category (optional)
   * @returns {Array} Leaderboards
   */
  getLeaderboards(type = null, category = null) {
    let leaderboards = Array.from(this.leaderboards.values());
    
    if (type) {
      leaderboards = leaderboards.filter(l => l.type === type);
    }
    
    if (category) {
      leaderboards = leaderboards.filter(l => l.category === category);
    }

    return leaderboards;
  }

  /**
   * Get competitions
   * @param {string} serverId - Server ID (optional)
   * @param {string} status - Competition status (optional)
   * @returns {Array} Competitions
   */
  getCompetitions(serverId = null, status = null) {
    let competitions = Array.from(this.competitions.values());
    
    if (serverId) {
      competitions = competitions.filter(c => c.serverId === serverId);
    }
    
    if (status) {
      competitions = competitions.filter(c => c.status === status);
    }

    return competitions;
  }

  /**
   * Get user cross-server data
   * @param {string} userId - User ID
   * @returns {object|null} Cross-server data
   */
  getUserCrossServerData(userId) {
    return this.crossServerData.get(userId) || null;
  }

  /**
   * Save rankings
   */
  async saveRankings(leaderboardId, rankings) {
    try {
      const jsonStore = getService('jsonStore');
      const allRankings = await jsonStore.read('social_rankings', {});
      
      // Convert Map to object for storage
      const rankingsObject = {
        leaderboardId,
        entries: Object.fromEntries(rankings.entries),
        lastUpdated: rankings.lastUpdated
      };
      
      allRankings[leaderboardId] = rankingsObject;
      await jsonStore.write('social_rankings', allRankings);
    } catch (error) {
      logger.error('Error saving rankings:', error);
    }
  }

  /**
   * Save competition
   */
  async saveCompetition(competitionId, competition) {
    try {
      const jsonStore = getService('jsonStore');
      const competitions = await jsonStore.read('social_competitions', {});
      
      competitions[competitionId] = competition;
      await jsonStore.write('social_competitions', competitions);
    } catch (error) {
      logger.error('Error saving competition:', error);
    }
  }

  /**
   * Get social leaderboard statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalLeaderboards = this.leaderboards.size;
    const activeLeaderboards = Array.from(this.leaderboards.values())
      .filter(l => l.active).length;
    const totalRankings = Array.from(this.rankings.values())
      .reduce((sum, rankings) => sum + rankings.entries.size, 0);
    const totalCompetitions = this.competitions.size;
    const activeCompetitions = Array.from(this.competitions.values())
      .filter(c => c.status === 'active').length;

    return {
      totalLeaderboards,
      activeLeaderboards,
      totalRankings,
      totalCompetitions,
      activeCompetitions,
      crossServerUsers: this.crossServerData.size,
      averageRankingsPerLeaderboard: totalLeaderboards > 0 ? totalRankings / totalLeaderboards : 0,
      config: this.config
    };
  }
}

module.exports = { SocialLeaderboard };
