/**
 * =============================================================================
 *  Reputation Manager
 *  Advanced reputation and karma system with social interactions and rewards
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ReputationManager {
  constructor() {
    this.reputations = new Map(); // userId -> reputation data
    this.interactions = new Map(); // interactionId -> interaction data
    this.leaderboards = new Map(); // type -> leaderboard data
    this.rewards = new Map(); // level -> reward data
    this.config = {
      enabled: true,
      cooldown: 60000, // 1 minute
      maxDailyGives: 10,
      maxDailyReceives: 20,
      reputationPerGive: 1,
      reputationPerReceive: 1,
      decayRate: 0.01, // 1% per day
      minReputation: -100,
      maxReputation: 1000
    };
  }

  /**
   * Initialize reputation manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load reputations
      await this.loadReputations();
      
      // Load interactions
      await this.loadInteractions();
      
      // Load leaderboards
      await this.loadLeaderboards();
      
      // Load rewards
      await this.loadRewards();
      
      // Setup default rewards
      this.setupDefaultRewards();
      
      // Setup reputation intervals
      this.setupReputationIntervals();
      
      logger.info('Reputation manager initialized');
    } catch (error) {
      logger.error('Failed to initialize reputation manager:', error);
      throw error;
    }
  }

  /**
   * Load reputation manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('reputation_manager_config', {
        enabled: true,
        cooldown: 60000,
        maxDailyGives: 10,
        maxDailyReceives: 20,
        reputationPerGive: 1,
        reputationPerReceive: 1,
        decayRate: 0.01,
        minReputation: -100,
        maxReputation: 1000,
        features: {
          reputation: true,
          karma: true,
          interactions: true,
          leaderboards: true,
          rewards: true,
          decay: true
        },
        interactions: {
          giveReputation: true,
          receiveReputation: true,
          thank: true,
          endorse: true,
          vouch: true,
          report: true
        },
        leaderboards: {
          global: true,
          server: true,
          weekly: true,
          monthly: true,
          allTime: true
        },
        rewards: {
          badges: true,
          titles: true,
          colors: true,
          permissions: true,
          privileges: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Reputation manager configuration loaded');
    } catch (error) {
      logger.error('Error loading reputation manager configuration:', error);
    }
  }

  /**
   * Load reputations
   */
  async loadReputations() {
    try {
      const jsonStore = getService('jsonStore');
      const reputations = await jsonStore.read('user_reputations', {});
      
      for (const [userId, reputationData] of Object.entries(reputations)) {
        this.reputations.set(userId, reputationData);
      }
      
      logger.debug(`Loaded reputations for ${this.reputations.size} users`);
    } catch (error) {
      logger.error('Error loading reputations:', error);
    }
  }

  /**
   * Load interactions
   */
  async loadInteractions() {
    try {
      const jsonStore = getService('jsonStore');
      const interactions = await jsonStore.read('reputation_interactions', {});
      
      for (const [interactionId, interactionData] of Object.entries(interactions)) {
        this.interactions.set(interactionId, interactionData);
      }
      
      logger.debug(`Loaded ${this.interactions.size} reputation interactions`);
    } catch (error) {
      logger.error('Error loading interactions:', error);
    }
  }

  /**
   * Load leaderboards
   */
  async loadLeaderboards() {
    try {
      const jsonStore = getService('jsonStore');
      const leaderboards = await jsonStore.read('reputation_leaderboards', {});
      
      for (const [type, leaderboardData] of Object.entries(leaderboards)) {
        this.leaderboards.set(type, leaderboardData);
      }
      
      logger.debug(`Loaded ${this.leaderboards.size} reputation leaderboards`);
    } catch (error) {
      logger.error('Error loading leaderboards:', error);
    }
  }

  /**
   * Load rewards
   */
  async loadRewards() {
    try {
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('reputation_rewards', {});
      
      for (const [level, rewardData] of Object.entries(rewards)) {
        this.rewards.set(level, rewardData);
      }
      
      logger.debug(`Loaded ${this.rewards.size} reputation rewards`);
    } catch (error) {
      logger.error('Error loading rewards:', error);
    }
  }

  /**
   * Setup default rewards
   */
  setupDefaultRewards() {
    // Bronze level rewards
    this.addReward(25, {
      name: 'Bronze Reputation',
      color: '#cd7f32',
      badge: 'bronze_reputation',
      title: 'Bronze Member',
      permissions: ['bronze_chat'],
      privileges: ['custom_color']
    });

    // Silver level rewards
    this.addReward(50, {
      name: 'Silver Reputation',
      color: '#c0c0c0',
      badge: 'silver_reputation',
      title: 'Silver Member',
      permissions: ['silver_chat', 'silver_emoji'],
      privileges: ['custom_color', 'larger_avatar']
    });

    // Gold level rewards
    this.addReward(100, {
      name: 'Gold Reputation',
      color: '#ffd700',
      badge: 'gold_reputation',
      title: 'Gold Member',
      permissions: ['gold_chat', 'gold_emoji', 'gold_files'],
      privileges: ['custom_color', 'larger_avatar', 'custom_status']
    });

    // Platinum level rewards
    this.addReward(250, {
      name: 'Platinum Reputation',
      color: '#e5e4e2',
      badge: 'platinum_reputation',
      title: 'Platinum Member',
      permissions: ['platinum_chat', 'platinum_emoji', 'platinum_files', 'platinum_voice'],
      privileges: ['custom_color', 'larger_avatar', 'custom_status', 'priority_voice']
    });

    // Diamond level rewards
    this.addReward(500, {
      name: 'Diamond Reputation',
      color: '#b9f2ff',
      badge: 'diamond_reputation',
      title: 'Diamond Member',
      permissions: ['diamond_chat', 'diamond_emoji', 'diamond_files', 'diamond_voice', 'diamond_roles'],
      privileges: ['custom_color', 'larger_avatar', 'custom_status', 'priority_voice', 'custom_roles']
    });

    // Master level rewards
    this.addReward(1000, {
      name: 'Master Reputation',
      color: '#ff1493',
      badge: 'master_reputation',
      title: 'Master Member',
      permissions: ['master_all'],
      privileges: ['master_privileges']
    });

    logger.debug('Setup default reputation rewards');
  }

  /**
   * Setup reputation intervals
   */
  setupReputationIntervals() {
    // Update leaderboards
    setInterval(() => {
      this.updateLeaderboards();
    }, 300000); // Every 5 minutes

    // Apply reputation decay
    setInterval(() => {
      this.applyReputationDecay();
    }, 86400000); // Every day

    // Check for rewards
    setInterval(() => {
      this.checkForRewards();
    }, 3600000); // Every hour

    // Clean up old interactions
    setInterval(() => {
      this.cleanupOldInteractions();
    }, 86400000); // Every day
  }

  /**
   * Add reward
   * @param {number} level - Reputation level
   * @param {object} reward - Reward data
   */
  addReward(level, reward) {
    try {
      const rewardData = {
        level,
        name: reward.name,
        color: reward.color,
        badge: reward.badge,
        title: reward.title,
        permissions: reward.permissions || [],
        privileges: reward.privileges || [],
        created: Date.now,
        active: true
      };

      this.rewards.set(level.toString(), rewardData);
      logger.info(`Added reputation reward for level ${level}: ${reward.name}`);

    } catch (error) {
      logger.error('Error adding reward:', error);
    }
  }

  /**
   * Give reputation
   * @param {string} fromUserId - Giver user ID
   * @param {string} toUserId - Receiver user ID
   * @param {string} reason - Reason for giving reputation
   * @param {string} serverId - Server ID
   * @returns {object} Give result
   */
  async giveReputation(fromUserId, toUserId, reason = '', serverId = 'global') {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Reputation system disabled' };
      }

      if (fromUserId === toUserId) {
        return { success: false, error: 'Cannot give reputation to yourself' };
      }

      // Check cooldown
      const cooldownKey = `${fromUserId}:${toUserId}`;
      const lastInteraction = this.getLastInteraction(fromUserId, toUserId);
      
      if (lastInteraction && Date.now - lastInteraction.timestamp < this.config.cooldown) {
        return { success: false, error: 'Cooldown active' };
      }

      // Check daily limits
      const fromUserReputation = this.getReputation(fromUserId);
      const toUserReputation = this.getReputation(toUserId);

      if (fromUserReputation.dailyGives >= this.config.maxDailyGives) {
        return { success: false, error: 'Daily give limit reached' };
      }

      if (toUserReputation.dailyReceives >= this.config.maxDailyReceives) {
        return { success: false, error: 'Daily receive limit reached' };
      }

      // Create interaction
      const interactionId = `rep_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const interaction = {
        id: interactionId,
        type: 'give_reputation',
        fromUserId,
        toUserId,
        serverId,
        reason,
        amount: this.config.reputationPerGive,
        timestamp: Date.now
      };

      this.interactions.set(interactionId, interaction);

      // Update giver reputation
      fromUserReputation.given += this.config.reputationPerGive;
      fromUserReputation.dailyGives++;
      fromUserReputation.lastGiven = Date.now;
      fromUserReputation.totalInteractions++;

      // Update receiver reputation
      const newReputation = toUserReputation.reputation + this.config.reputationPerReceive;
      
      // Apply limits
      toUserReputation.reputation = Math.max(this.config.minReputation, 
        Math.min(this.config.maxReputation, newReputation));
      
      toUserReputation.received += this.config.reputationPerReceive;
      toUserReputation.dailyReceives++;
      toUserReputation.lastReceived = Date.now;
      toUserReputation.totalInteractions++;

      // Check for level up
      const levelUp = this.checkLevelUp(toUserReputation);

      // Save data
      await this.saveReputation(fromUserId, fromUserReputation);
      await this.saveReputation(toUserId, toUserReputation);
      await this.saveInteraction(interactionId, interaction);

      // Apply rewards if level up
      if (levelUp) {
        await this.applyReward(toUserId, levelUp);
      }

      logger.info(`User ${fromUserId} gave reputation to ${toUserId}: ${this.config.reputationPerGive}`);
      return { 
        success: true, 
        amount: this.config.reputationPerGive,
        newReputation: toUserReputation.reputation,
        levelUp
      };

    } catch (error) {
      logger.error('Error giving reputation:', error);
      return { success: false, error: 'Failed to give reputation' };
    }
  }

  /**
   * Thank user
   * @param {string} fromUserId - Thanker user ID
   * @param {string} toUserId - Thanked user ID
   * @param {string} reason - Reason for thanks
   * @param {string} serverId - Server ID
   * @returns {object} Thank result
   */
  async thankUser(fromUserId, toUserId, reason = '', serverId = 'global') {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Reputation system disabled' };
      }

      if (fromUserId === toUserId) {
        return { success: false, error: 'Cannot thank yourself' };
      }

      // Create interaction
      const interactionId = `thank_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const interaction = {
        id: interactionId,
        type: 'thank',
        fromUserId,
        toUserId,
        serverId,
        reason,
        amount: 0.5, // Thanks give less reputation
        timestamp: Date.now
      };

      this.interactions.set(interactionId, interaction);

      // Update receiver reputation
      const toUserReputation = this.getReputation(toUserId);
      const newReputation = toUserReputation.reputation + 0.5;
      
      toUserReputation.reputation = Math.max(this.config.minReputation, 
        Math.min(this.config.maxReputation, newReputation));
      
      toUserReputation.thanks++;
      toUserReputation.lastThanked = Date.now;
      toUserReputation.totalInteractions++;

      // Save data
      await this.saveReputation(toUserId, toUserReputation);
      await this.saveInteraction(interactionId, interaction);

      logger.info(`User ${fromUserId} thanked ${toUserId}`);
      return { success: true, amount: 0.5 };

    } catch (error) {
      logger.error('Error thanking user:', error);
      return { success: false, error: 'Failed to thank user' };
    }
  }

  /**
   * Endorse user
   * @param {string} fromUserId - Endorser user ID
   * @param {string} toUserId - Endorsed user ID
   * @param {string} skill - Skill being endorsed
   * @param {string} serverId - Server ID
   * @returns {object} Endorse result
   */
  async endorseUser(fromUserId, toUserId, skill = '', serverId = 'global') {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Reputation system disabled' };
      }

      if (fromUserId === toUserId) {
        return { success: false, error: 'Cannot endorse yourself' };
      }

      // Check if already endorsed this skill
      const existingEndorsement = this.getEndorsement(fromUserId, toUserId, skill);
      if (existingEndorsement) {
        return { success: false, error: 'Already endorsed this skill' };
      }

      // Create interaction
      const interactionId = `endorse_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const interaction = {
        id: interactionId,
        type: 'endorse',
        fromUserId,
        toUserId,
        serverId,
        skill,
        amount: 2, // Endorsements give more reputation
        timestamp: Date.now
      };

      this.interactions.set(interactionId, interaction);

      // Update receiver reputation
      const toUserReputation = this.getReputation(toUserId);
      const newReputation = toUserReputation.reputation + 2;
      
      toUserReputation.reputation = Math.max(this.config.minReputation, 
        Math.min(this.config.maxReputation, newReputation));
      
      if (!toUserReputation.endorsements) {
        toUserReputation.endorsements = {};
      }
      
      if (!toUserReputation.endorsements[skill]) {
        toUserReputation.endorsements[skill] = [];
      }
      
      toUserReputation.endorsements[skill].push({
        fromUserId,
        timestamp: Date.now
      });
      
      toUserReputation.endorsementsCount++;
      toUserReputation.lastEndorsed = Date.now;
      toUserReputation.totalInteractions++;

      // Save data
      await this.saveReputation(toUserId, toUserReputation);
      await this.saveInteraction(interactionId, interaction);

      logger.info(`User ${fromUserId} endorsed ${toUserId} for ${skill}`);
      return { success: true, amount: 2 };

    } catch (error) {
      logger.error('Error endorsing user:', error);
      return { success: false, error: 'Failed to endorse user' };
    }
  }

  /**
   * Vouch for user
   * @param {string} fromUserId - Voucher user ID
   * @param {string} toUserId - Vouched user ID
   * @param {string} reason - Reason for vouch
   * @param {string} serverId - Server ID
   * @returns {object} Vouch result
   */
  async vouchUser(fromUserId, toUserId, reason = '', serverId = 'global') {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Reputation system disabled' };
      }

      if (fromUserId === toUserId) {
        return { success: false, error: 'Cannot vouch for yourself' };
      }

      // Check if user has enough reputation to vouch
      const fromUserReputation = this.getReputation(fromUserId);
      if (fromUserReputation.reputation < 50) {
        return { success: false, error: 'Insufficient reputation to vouch' };
      }

      // Create interaction
      const interactionId = `vouch_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const interaction = {
        id: interactionId,
        type: 'vouch',
        fromUserId,
        toUserId,
        serverId,
        reason,
        amount: 3, // Vouches give significant reputation
        timestamp: Date.now
      };

      this.interactions.set(interactionId, interaction);

      // Update receiver reputation
      const toUserReputation = this.getReputation(toUserId);
      const newReputation = toUserReputation.reputation + 3;
      
      toUserReputation.reputation = Math.max(this.config.minReputation, 
        Math.min(this.config.maxReputation, newReputation));
      
      if (!toUserReputation.vouches) {
        toUserReputation.vouches = [];
      }
      
      toUserReputation.vouches.push({
        fromUserId,
        reason,
        timestamp: Date.now
      });
      
      toUserReputation.vouchesCount++;
      toUserReputation.lastVouched = Date.now;
      toUserReputation.totalInteractions++;

      // Save data
      await this.saveReputation(toUserId, toUserReputation);
      await this.saveInteraction(interactionId, interaction);

      logger.info(`User ${fromUserId} vouched for ${toUserId}`);
      return { success: true, amount: 3 };

    } catch (error) {
      logger.error('Error vouching for user:', error);
      return { success: false, error: 'Failed to vouch for user' };
    }
  }

  /**
   * Get user reputation
   * @param {string} userId - User ID
   * @returns {object} User reputation data
   */
  getReputation(userId) {
    const reputation = this.reputations.get(userId);
    
    if (!reputation) {
      // Create new reputation record
      const newReputation = {
        userId,
        reputation: 0,
        level: 1,
        given: 0,
        received: 0,
        thanks: 0,
        endorsementsCount: 0,
        vouchesCount: 0,
        dailyGives: 0,
        dailyReceives: 0,
        totalInteractions: 0,
        lastGiven: null,
        lastReceived: null,
        lastThanked: null,
        lastEndorsed: null,
        lastVouched: null,
        created: Date.now,
        updated: Date.now,
        endorsements: {},
        vouches: [],
        rewards: [],
        badges: [],
        titles: []
      };

      this.reputations.set(userId, newReputation);
      return newReputation;
    }

    // Reset daily counters if needed
    const today = new Date().toDateString();
    const lastResetDate = new Date(reputation.updated).toDateString();
    
    if (today !== lastResetDate) {
      reputation.dailyGives = 0;
      reputation.dailyReceives = 0;
      reputation.updated = Date.now;
    }

    return reputation;
  }

  /**
   * Get last interaction
   * @param {string} fromUserId - From user ID
   * @param {string} toUserId - To user ID
   * @returns {object|null} Last interaction
   */
  getLastInteraction(fromUserId, toUserId) {
    let lastInteraction = null;

    for (const interaction of this.interactions.values()) {
      if (interaction.fromUserId === fromUserId && interaction.toUserId === toUserId) {
        if (!lastInteraction || interaction.timestamp > lastInteraction.timestamp) {
          lastInteraction = interaction;
        }
      }
    }

    return lastInteraction;
  }

  /**
   * Get endorsement
   * @param {string} fromUserId - From user ID
   * @param {string} toUserId - To user ID
   * @param {string} skill - Skill
   * @returns {object|null} Endorsement
   */
  getEndorsement(fromUserId, toUserId, skill) {
    const toUserReputation = this.getReputation(toUserId);
    
    if (!toUserReputation.endorsements || !toUserReputation.endorsements[skill]) {
      return null;
    }

    return toUserReputation.endorsements[skill].find(e => e.fromUserId === fromUserId);
  }

  /**
   * Check level up
   * @param {object} reputation - Reputation data
   * @returns {number|null} New level or null
   */
  checkLevelUp(reputation) {
    const newLevel = this.calculateLevel(reputation.reputation);
    
    if (newLevel > reputation.level) {
      const oldLevel = reputation.level;
      reputation.level = newLevel;
      return newLevel;
    }

    return null;
  }

  /**
   * Calculate level from reputation
   * @param {number} reputation - Reputation score
   * @returns {number} Level
   */
  calculateLevel(reputation) {
    if (reputation < 0) return 1;
    if (reputation < 10) return 2;
    if (reputation < 25) return 3;
    if (reputation < 50) return 4;
    if (reputation < 100) return 5;
    if (reputation < 250) return 6;
    if (reputation < 500) return 7;
    if (reputation < 1000) return 8;
    return 9; // Master level
  }

  /**
   * Apply reward
   * @param {string} userId - User ID
   * @param {number} level - Level reached
   */
  async applyReward(userId, level) {
    try {
      const reward = this.rewards.get(level.toString());
      if (!reward) return;

      const reputation = this.getReputation(userId);
      
      // Add badge
      if (reward.badge) {
        const profileManager = getService('profileManager');
        if (profileManager) {
          await profileManager.addBadge(userId, {
            name: reward.name,
            description: `Achieved ${reward.name} reputation level`,
            icon: '⭐',
            color: reward.color,
            rarity: 'rare',
            source: 'reputation'
          });
        }
      }

      // Add title
      if (reward.title) {
        const profileManager = getService('profileManager');
        if (profileManager) {
          await profileManager.addTitle(userId, {
            name: reward.title,
            description: `Title for achieving ${reward.name}`,
            color: reward.color,
            source: 'reputation'
          });
        }
      }

      // Store reward in reputation
      reputation.rewards.push({
        level,
        reward,
        earnedAt: Date.now
      });

      logger.info(`Applied reputation reward to user ${userId} for level ${level}`);

    } catch (error) {
      logger.error('Error applying reward:', error);
    }
  }

  /**
   * Update leaderboards
   */
  async updateLeaderboards() {
    try {
      // Global leaderboard
      const globalLeaderboard = Array.from(this.reputations.values())
        .sort((a, b) => b.reputation - a.reputation)
        .slice(0, 100);

      this.leaderboards.set('global', {
        type: 'global',
        entries: globalLeaderboard,
        lastUpdated: Date.now
      });

      // Weekly leaderboard
      const weeklyLeaderboard = Array.from(this.reputations.values())
        .filter(rep => {
          const weekAgo = Date.now - (7 * 24 * 60 * 60 * 1000);
          return rep.lastReceived && rep.lastReceived > weekAgo;
        })
        .sort((a, b) => b.received - a.received)
        .slice(0, 50);

      this.leaderboards.set('weekly', {
        type: 'weekly',
        entries: weeklyLeaderboard,
        lastUpdated: Date.now
      });

      // Most helpful (most thanks received)
      const helpfulLeaderboard = Array.from(this.reputations.values())
        .sort((a, b) => b.thanks - a.thanks)
        .slice(0, 50);

      this.leaderboards.set('helpful', {
        type: 'helpful',
        entries: helpfulLeaderboard,
        lastUpdated: Date.now
      });

      // Most endorsed
      const endorsedLeaderboard = Array.from(this.reputations.values())
        .sort((a, b) => b.endorsementsCount - a.endorsementsCount)
        .slice(0, 50);

      this.leaderboards.set('endorsed', {
        type: 'endorsed',
        entries: endorsedLeaderboard,
        lastUpdated: Date.now
      });

      await this.saveLeaderboards();

    } catch (error) {
      logger.error('Error updating leaderboards:', error);
    }
  }

  /**
   * Apply reputation decay
   */
  async applyReputationDecay() {
    try {
      if (!this.config.decayRate || this.config.decayRate === 0) return;

      let decayed = 0;

      for (const [userId, reputation] of this.reputations.entries()) {
        const daysSinceLastActivity = (Date.now - reputation.updated) / (24 * 60 * 60 * 1000);
        
        if (daysSinceLastActivity >= 1) {
          const decayAmount = reputation.reputation * this.config.decayRate * daysSinceLastActivity;
          reputation.reputation = Math.max(0, reputation.reputation - decayAmount);
          reputation.updated = Date.now;
          
          decayed++;
        }
      }

      if (decayed > 0) {
        logger.info(`Applied reputation decay to ${decayed} users`);
      }

    } catch (error) {
      logger.error('Error applying reputation decay:', error);
    }
  }

  /**
   * Check for rewards
   */
  async checkForRewards() {
    try {
      for (const [userId, reputation] of this.reputations.entries()) {
        const levelUp = this.checkLevelUp(reputation);
        
        if (levelUp) {
          await this.applyReward(userId, levelUp);
        }
      }

    } catch (error) {
      logger.error('Error checking for rewards:', error);
    }
  }

  /**
   * Clean up old interactions
   */
  async cleanupOldInteractions() {
    try {
      const cutoffTime = Date.now - (30 * 24 * 60 * 60 * 1000); // 30 days
      let cleaned = 0;

      for (const [interactionId, interaction] of this.interactions.entries()) {
        if (interaction.timestamp < cutoffTime) {
          this.interactions.delete(interactionId);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} old reputation interactions`);
      }

    } catch (error) {
      logger.error('Error cleaning up old interactions:', error);
    }
  }

  /**
   * Get leaderboard
   * @param {string} type - Leaderboard type
   * @param {number} limit - Result limit
   * @returns {Array} Leaderboard entries
   */
  getLeaderboard(type = 'global', limit = 50) {
    const leaderboard = this.leaderboards.get(type);
    
    if (!leaderboard) {
      return [];
    }

    return leaderboard.entries.slice(0, limit);
  }

  /**
   * Get user reputation statistics
   * @param {string} userId - User ID
   * @returns {object} User statistics
   */
  getUserStatistics(userId) {
    const reputation = this.getReputation(userId);
    
    return {
      reputation: reputation.reputation,
      level: reputation.level,
      rank: this.getUserRank(userId),
      given: reputation.given,
      received: reputation.received,
      thanks: reputation.thanks,
      endorsements: reputation.endorsementsCount,
      vouches: reputation.vouchesCount,
      totalInteractions: reputation.totalInteractions,
      rewards: reputation.rewards.length
    };
  }

  /**
   * Get user rank
   * @param {string} userId - User ID
   * @returns {number} User rank
   */
  getUserRank(userId) {
    const globalLeaderboard = this.leaderboards.get('global');
    
    if (!globalLeaderboard) {
      return -1;
    }

    const index = globalLeaderboard.entries.findIndex(rep => rep.userId === userId);
    return index >= 0 ? index + 1 : -1;
  }

  /**
   * Save reputation
   */
  async saveReputation(userId, reputation) {
    try {
      const jsonStore = getService('jsonStore');
      const reputations = await jsonStore.read('user_reputations', {});
      
      reputations[userId] = reputation;
      await jsonStore.write('user_reputations', reputations);
    } catch (error) {
      logger.error('Error saving reputation:', error);
    }
  }

  /**
   * Save interaction
   */
  async saveInteraction(interactionId, interaction) {
    try {
      const jsonStore = getService('jsonStore');
      const interactions = await jsonStore.read('reputation_interactions', {});
      
      interactions[interactionId] = interaction;
      await jsonStore.write('reputation_interactions', interactions);
    } catch (error) {
      logger.error('Error saving interaction:', error);
    }
  }

  /**
   * Save leaderboards
   */
  async saveLeaderboards() {
    try {
      const jsonStore = getService('jsonStore');
      const leaderboards = {};
      
      for (const [type, leaderboard] of this.leaderboards.entries()) {
        leaderboards[type] = leaderboard;
      }
      
      await jsonStore.write('reputation_leaderboards', leaderboards);
    } catch (error) {
      logger.error('Error saving leaderboards:', error);
    }
  }

  /**
   * Get reputation manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalReputation = Array.from(this.reputations.values())
      .reduce((sum, rep) => sum + rep.reputation, 0);

    const totalInteractions = Array.from(this.reputations.values())
      .reduce((sum, rep) => sum + rep.totalInteractions, 0);

    const averageReputation = this.reputations.size > 0 ? 
      totalReputation / this.reputations.size : 0;

    return {
      totalUsers: this.reputations.size,
      totalReputation,
      totalInteractions,
      averageReputation,
      totalInteractionsRecorded: this.interactions.size,
      totalLeaderboards: this.leaderboards.size,
      totalRewards: this.rewards.size,
      config: this.config
    };
  }
}

module.exports = { ReputationManager };
