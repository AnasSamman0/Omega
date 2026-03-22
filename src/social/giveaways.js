/**
 * =============================================================================
 *  Giveaway Manager
 *  Advanced giveaway system with multiple prize types, entry methods, and rewards
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class GiveawayManager {
  constructor() {
    this.giveaways = new Map(); // giveawayId -> giveaway data
    this.entries = new Map(); // giveawayId -> entry data
    this.winners = new Map(); // giveawayId -> winner data
    this.prizes = new Map(); // prizeId -> prize data
    this.config = {
      enabled: true,
      maxActiveGiveaways: 10,
      maxEntriesPerUser: 5,
      maxWinnersPerGiveaway: 10,
      entryCooldown: 300000, // 5 minutes
      autoDraw: true,
      notificationEnabled: true
    };
  }

  /**
   * Initialize giveaway manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load giveaways
      await this.loadGiveaways();
      
      // Load entries
      await this.loadEntries();
      
      // Load winners
      await this.loadWinners();
      
      // Load prizes
      await this.loadPrizes();
      
      // Setup default prizes
      this.setupDefaultPrizes();
      
      // Setup giveaway intervals
      this.setupGiveawayIntervals();
      
      logger.info('Giveaway manager initialized');
    } catch (error) {
      logger.error('Failed to initialize giveaway manager:', error);
      throw error;
    }
  }

  /**
   * Load giveaway manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('giveaway_manager_config', {
        enabled: true,
        maxActiveGiveaways: 10,
        maxEntriesPerUser: 5,
        maxWinnersPerGiveaway: 10,
        entryCooldown: 300000,
        autoDraw: true,
        notificationEnabled: true,
        features: {
          giveaways: true,
          prizes: true,
          entries: true,
          winners: true,
          notifications: true,
          analytics: true
        },
        giveaways: {
          coin: true,
          item: true,
          role: true,
          badge: true,
          title: true,
          custom: true
        },
        entries: {
          automatic: true,
          manual: true,
          requirement: true,
          cooldown: true,
          limit: true
        },
        prizes: {
          coins: true,
          items: true,
          roles: true,
          badges: true,
          titles: true,
          privileges: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Giveaway manager configuration loaded');
    } catch (error) {
      logger.error('Error loading giveaway manager configuration:', error);
    }
  }

  /**
   * Load giveaways
   */
  async loadGiveaways() {
    try {
      const jsonStore = getService('jsonStore');
      const giveaways = await jsonStore.read('giveaway_manager_giveaways', {});
      
      for (const [giveawayId, giveawayData] of Object.entries(giveaways)) {
        this.giveaways.set(giveawayId, giveawayData);
      }
      
      logger.debug(`Loaded ${this.giveaways.size} giveaways`);
    } catch (error) {
      logger.error('Error loading giveaways:', error);
    }
  }

  /**
   * Load entries
   */
  async loadEntries() {
    try {
      const jsonStore = getService('jsonStore');
      const entries = await jsonStore.read('giveaway_entries', {});
      
      for (const [giveawayId, entryData] of Object.entries(entries)) {
        this.entries.set(giveawayId, entryData);
      }
      
      logger.debug(`Loaded entries for ${this.entries.size} giveaways`);
    } catch (error) {
      logger.error('Error loading entries:', error);
    }
  }

  /**
   * Load winners
   */
  async loadWinners() {
    try {
      const jsonStore = getService('jsonStore');
      const winners = await jsonStore.read('giveaway_winners', {});
      
      for (const [giveawayId, winnerData] of Object.entries(winners)) {
        this.winners.set(giveawayId, winnerData);
      }
      
      logger.debug(`Loaded winners for ${this.winners.size} giveaways`);
    } catch (error) {
      logger.error('Error loading winners:', error);
    }
  }

  /**
   * Load prizes
   */
  async loadPrizes() {
    try {
      const jsonStore = getService('jsonStore');
      const prizes = await jsonStore.read('giveaway_prizes', {});
      
      for (const [prizeId, prizeData] of Object.entries(prizes)) {
        this.prizes.set(prizeId, prizeData);
      }
      
      logger.debug(`Loaded ${this.prizes.size} giveaway prizes`);
    } catch (error) {
      logger.error('Error loading prizes:', error);
    }
  }

  /**
   * Setup default prizes
   */
  setupDefaultPrizes() {
    // Coin prizes
    this.addPrize('coins_small', {
      name: 'Small Coin Prize',
      type: 'coins',
      value: 100,
      description: '100 coins',
      icon: '💰',
      rarity: 'common'
    });

    this.addPrize('coins_medium', {
      name: 'Medium Coin Prize',
      type: 'coins',
      value: 500,
      description: '500 coins',
      icon: '💰',
      rarity: 'uncommon'
    });

    this.addPrize('coins_large', {
      name: 'Large Coin Prize',
      type: 'coins',
      value: 1000,
      description: '1000 coins',
      icon: '💰',
      rarity: 'rare'
    });

    this.addPrize('coins_mega', {
      name: 'Mega Coin Prize',
      type: 'coins',
      value: 5000,
      description: '5000 coins',
      icon: '💰',
      rarity: 'epic'
    });

    // Role prizes
    this.addPrize('vip_role', {
      name: 'VIP Role',
      type: 'role',
      value: 'vip',
      description: 'VIP role for 30 days',
      icon: '👑',
      rarity: 'rare',
      duration: 2592000000 // 30 days
    });

    this.addPrize('premium_role', {
      name: 'Premium Role',
      type: 'role',
      value: 'premium',
      description: 'Premium role for 30 days',
      icon: '👑',
      rarity: 'epic',
      duration: 2592000000 // 30 days
    });

    // Badge prizes
    this.addPrize('lucky_badge', {
      name: 'Lucky Badge',
      type: 'badge',
      value: 'lucky_winner',
      description: 'Badge for winning a giveaway',
      icon: '🍀',
      rarity: 'uncommon'
    });

    this.addPrize('champion_badge', {
      name: 'Champion Badge',
      type: 'badge',
      value: 'giveaway_champion',
      description: 'Badge for giveaway champions',
      icon: '🏆',
      rarity: 'rare'
    });

    // Item prizes
    this.addPrize('mystery_box', {
      name: 'Mystery Box',
      type: 'item',
      value: 'mystery_box',
      description: 'Random mystery box',
      icon: '📦',
      rarity: 'uncommon'
    });

    this.addPrize('rare_item', {
      name: 'Rare Item',
      type: 'item',
      value: 'rare_item',
      description: 'Random rare item',
      icon: '💎',
      rarity: 'rare'
    });

    logger.debug('Setup default giveaway prizes');
  }

  /**
   * Setup giveaway intervals
   */
  setupGiveawayIntervals() {
    // Check giveaway status
    setInterval(() => {
      this.checkGiveawayStatus();
    }, 60000); // Every minute

    // Draw winners for ended giveaways
    setInterval(() => {
      this.drawPendingWinners();
    }, 300000); // Every 5 minutes

    // Send notifications
    setInterval(() => {
      this.sendGiveawayNotifications();
    }, 600000); // Every 10 minutes

    // Clean up old data
    setInterval(() => {
      this.cleanupOldData();
    }, 3600000); // Every hour
  }

  /**
   * Add prize
   * @param {string} prizeId - Prize ID
   * @param {object} prize - Prize data
   */
  addPrize(prizeId, prize) {
    try {
      const prizeData = {
        id: prizeId,
        name: prize.name,
        type: prize.type,
        value: prize.value,
        description: prize.description,
        icon: prize.icon || '🎁',
        rarity: prize.rarity || 'common',
        duration: prize.duration || 0,
        created: Date.now,
        active: true
      };

      this.prizes.set(prizeId, prizeData);
      logger.info(`Added giveaway prize: ${prizeId}`);

    } catch (error) {
      logger.error('Error adding prize:', error);
    }
  }

  /**
   * Create giveaway
   * @param {string} serverId - Server ID
   * @param {string} channelId - Channel ID
   * @param {object} giveawayData - Giveaway data
   * @returns {object} Creation result
   */
  async createGiveaway(serverId, channelId, giveawayData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Giveaway system disabled' };
      }

      // Check active giveaway limit
      const activeGiveaways = Array.from(this.giveaways.values())
        .filter(giveaway => giveaway.serverId === serverId && giveaway.status === 'active');
      
      if (activeGiveaways.length >= this.config.maxActiveGiveaways) {
        return { success: false, error: 'Maximum active giveaways reached' };
      }

      // Validate giveaway data
      const validation = this.validateGiveawayData(giveawayData);
      if (!validation.valid) {
        return { success: false, error: validation.errors };
      }

      const giveawayId = `giveaway_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      
      const giveaway = {
        id: giveawayId,
        serverId,
        channelId,
        title: giveawayData.title,
        description: giveawayData.description || '',
        prizes: giveawayData.prizes || [],
        requirements: giveawayData.requirements || [],
        settings: {
          maxWinners: giveawayData.maxWinners || 1,
          maxEntries: giveawayData.maxEntries || 0,
          entryCooldown: giveawayData.entryCooldown || this.config.entryCooldown,
          autoDraw: giveawayData.autoDraw !== false,
          allowMultipleEntries: giveawayData.allowMultipleEntries || false,
          publicWinners: giveawayData.publicWinners !== false,
          requireRole: giveawayData.requireRole || null
        },
        startTime: giveawayData.startTime || Date.now,
        endTime: giveawayData.endTime || Date.now + (24 * 60 * 60 * 1000), // 24 hours default
        created: Date.now,
        createdBy: giveawayData.createdBy,
        status: 'active',
        statistics: {
          totalEntries: 0,
          uniqueParticipants: 0,
          averageEntries: 0
        }
      };

      this.giveaways.set(giveawayId, giveaway);
      
      // Initialize entry tracking
      this.entries.set(giveawayId, {
        giveawayId,
        entries: new Map(),
        participants: new Set(),
        lastUpdated: Date.now
      });

      await this.saveGiveaway(giveawayId, giveaway);

      logger.info(`Created giveaway: ${giveawayId} in channel ${channelId}`);
      return { success: true, giveawayId };

    } catch (error) {
      logger.error('Error creating giveaway:', error);
      return { success: false, error: 'Failed to create giveaway' };
    }
  }

  /**
   * Validate giveaway data
   * @param {object} giveawayData - Giveaway data
   * @returns {object} Validation result
   */
  validateGiveawayData(giveawayData) {
    try {
      const errors = [];

      // Check title
      if (!giveawayData.title || typeof giveawayData.title !== 'string') {
        errors.push('Title is required and must be text');
      }

      // Check prizes
      if (!Array.isArray(giveawayData.prizes) || giveawayData.prizes.length === 0) {
        errors.push('At least one prize is required');
      } else {
        for (const [index, prize] of giveawayData.prizes.entries()) {
          if (!prize.prizeId) {
            errors.push(`Prize ${index + 1} must have a prizeId`);
          }
          
          const prizeData = this.prizes.get(prize.prizeId);
          if (!prizeData) {
            errors.push(`Invalid prize ID: ${prize.prizeId}`);
          }
        }
      }

      // Check max winners
      if (giveawayData.maxWinners && (giveawayData.maxWinners < 1 || giveawayData.maxWinners > this.config.maxWinnersPerGiveaway)) {
        errors.push(`Max winners must be between 1 and ${this.config.maxWinnersPerGiveaway}`);
      }

      // Check end time
      if (giveawayData.endTime && giveawayData.endTime <= Date.now()) {
        errors.push('End time must be in the future');
      }

      return {
        valid: errors.length === 0,
        errors
      };

    } catch (error) {
      logger.error('Error validating giveaway data:', error);
      return { valid: false, errors: ['Validation failed'] };
    }
  }

  /**
   * Enter giveaway
   * @param {string} giveawayId - Giveaway ID
   * @param {string} userId - User ID
   * @param {object} entryData - Entry data
   * @returns {object} Entry result
   */
  async enterGiveaway(giveawayId, userId, entryData = {}) {
    try {
      const giveaway = this.giveaways.get(giveawayId);
      if (!giveaway) {
        return { success: false, error: 'Giveaway not found' };
      }

      if (giveaway.status !== 'active') {
        return { success: false, error: 'Giveaway is not active' };
      }

      // Check if giveaway has ended
      if (Date.now > giveaway.endTime) {
        return { success: false, error: 'Giveaway has ended' };
      }

      // Check requirements
      const requirementCheck = await this.checkRequirements(userId, giveaway.requirements);
      if (!requirementCheck.met) {
        return { success: false, error: requirementCheck.reason };
      }

      const entries = this.entries.get(giveawayId);
      if (!entries) {
        return { success: false, error: 'Entry data not found' };
      }

      // Check entry limits
      const userEntries = Array.from(entries.entries.values())
        .filter(entry => entry.userId === userId);
      
      if (userEntries.length >= this.config.maxEntriesPerUser) {
        return { success: false, error: 'Maximum entries reached' };
      }

      if (giveaway.settings.maxEntries > 0 && userEntries.length >= giveaway.settings.maxEntries) {
        return { success: false, error: 'Giveaway entry limit reached' };
      }

      // Check cooldown
      if (giveaway.settings.entryCooldown > 0) {
        const lastEntry = userEntries[userEntries.length - 1];
        if (lastEntry && Date.now - lastEntry.timestamp < giveaway.settings.entryCooldown) {
          return { success: false, error: 'Entry cooldown active' };
        }
      }

      // Create entry
      const entryId = `entry_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const entry = {
        id: entryId,
        userId,
        giveawayId,
        timestamp: Date.now,
        data: entryData,
        weight: this.calculateEntryWeight(userId, giveaway),
        status: 'active'
      };

      entries.entries.set(entryId, entry);
      entries.participants.add(userId);
      entries.lastUpdated = Date.now;

      // Update statistics
      this.updateGiveawayStatistics(giveawayId);

      await this.saveEntries(giveawayId, entries);

      logger.info(`User ${userId} entered giveaway ${giveawayId}`);
      return { success: true, entryId };

    } catch (error) {
      logger.error('Error entering giveaway:', error);
      return { success: false, error: 'Failed to enter giveaway' };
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

          case 'coins':
            const economyManager = getService('economyManager');
            const balance = economyManager ? await economyManager.getBalance(userId) : 0;
            
            if (balance < requirement.value) {
              return { met: false, reason: `${requirement.value} coins required` };
            }
            break;

          case 'custom':
            // Custom requirements would be evaluated here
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
   * Calculate entry weight
   * @param {string} userId - User ID
   * @param {object} giveaway - Giveaway data
   * @returns {number} Entry weight
   */
  calculateEntryWeight(userId, giveaway) {
    try {
      let weight = 1;

      // Add weight based on user level
      const profileManager = getService('profileManager');
      if (profileManager) {
        const profile = profileManager.getUserProfile(userId);
        if (profile && profile.data.level) {
          weight += profile.data.level * 0.1;
        }
      }

      // Add weight based on reputation
      const reputationManager = getService('reputationManager');
      if (reputationManager) {
        const reputation = reputationManager.getReputation(userId);
        if (reputation && reputation.reputation > 0) {
          weight += reputation.reputation * 0.05;
        }
      }

      // Add weight based on server activity
      const activityTracker = getService('activityTracker');
      if (activityTracker) {
        const activity = activityTracker.getUserActivity(userId);
        if (activity && activity.totalXP > 0) {
          weight += Math.log10(activity.totalXP) * 0.1;
        }
      }

      return Math.round(weight * 100) / 100; // Round to 2 decimal places

    } catch (error) {
      logger.error('Error calculating entry weight:', error);
      return 1;
    }
  }

  /**
   * Update giveaway statistics
   * @param {string} giveawayId - Giveaway ID
   */
  updateGiveawayStatistics(giveawayId) {
    try {
      const giveaway = this.giveaways.get(giveawayId);
      const entries = this.entries.get(giveawayId);
      
      if (!giveaway || !entries) return;

      giveaway.statistics.totalEntries = entries.entries.size;
      giveaway.statistics.uniqueParticipants = entries.participants.size;
      giveaway.statistics.averageEntries = entries.participants.size > 0 ? 
        entries.entries.size / entries.participants.size : 0;

    } catch (error) {
      logger.error('Error updating giveaway statistics:', error);
    }
  }

  /**
   * Check giveaway status
   */
  async checkGiveawayStatus() {
    try {
      const now = Date.now;

      for (const [giveawayId, giveaway] of this.giveaways.entries()) {
        let statusChanged = false;

        // Check if giveaway should end
        if (giveaway.status === 'active' && now >= giveaway.endTime) {
          giveaway.status = 'ended';
          statusChanged = true;
          
          // Auto-draw winners if enabled
          if (giveaway.settings.autoDraw) {
            await this.drawWinners(giveawayId);
          }
        }

        if (statusChanged) {
          await this.saveGiveaway(giveawayId, giveaway);
        }
      }

    } catch (error) {
      logger.error('Error checking giveaway status:', error);
    }
  }

  /**
   * Draw winners
   * @param {string} giveawayId - Giveaway ID
   * @returns {object} Draw result
   */
  async drawWinners(giveawayId) {
    try {
      const giveaway = this.giveaways.get(giveawayId);
      if (!giveaway) {
        return { success: false, error: 'Giveaway not found' };
      }

      const entries = this.entries.get(giveawayId);
      if (!entries || entries.entries.size === 0) {
        return { success: false, error: 'No entries found' };
      }

      // Get weighted entries
      const weightedEntries = Array.from(entries.entries.values())
        .map(entry => ({
          ...entry,
          weight: entry.weight || 1
        }));

      // Calculate total weight
      const totalWeight = weightedEntries.reduce((sum, entry) => sum + entry.weight, 0);

      // Draw winners
      const winners = [];
      const maxWinners = Math.min(giveaway.settings.maxWinners, weightedEntries.length);

      for (let i = 0; i < maxWinners; i++) {
        let random = Math.random() * totalWeight;
        let selectedIndex = 0;
        let cumulativeWeight = 0;

        for (let j = 0; j < weightedEntries.length; j++) {
          cumulativeWeight += weightedEntries[j].weight;
          if (random <= cumulativeWeight) {
            selectedIndex = j;
            break;
          }
        }

        const winner = weightedEntries[selectedIndex];
        winners.push(winner);

        // Remove winner from pool to avoid duplicate wins
        weightedEntries.splice(selectedIndex, 1);
      }

      // Store winners
      this.winners.set(giveawayId, {
        giveawayId,
        winners,
        drawnAt: Date.now,
        drawnBy: 'system'
      });

      // Distribute prizes
      await this.distributePrizes(giveawayId, winners);

      // Send notifications
      if (this.config.notificationEnabled) {
        await this.sendWinnerNotifications(giveawayId, winners);
      }

      await this.saveWinners(giveawayId, this.winners.get(giveawayId));

      logger.info(`Drew ${winners.length} winners for giveaway ${giveawayId}`);
      return { success: true, winners };

    } catch (error) {
      logger.error('Error drawing winners:', error);
      return { success: false, error: 'Failed to draw winners' };
    }
  }

  /**
   * Distribute prizes
   * @param {string} giveawayId - Giveaway ID
   * @param {Array} winners - Winners array
   */
  async distributePrizes(giveawayId, winners) {
    try {
      const giveaway = this.giveaways.get(giveawayId);
      if (!giveaway) return;

      const economyManager = getService('economyManager');
      const profileManager = getService('profileManager');

      for (let i = 0; i < winners.length; i++) {
        const winner = winners[i];
        const prize = giveaway.prizes[i] || giveaway.prizes[0]; // Use corresponding prize or first prize
        const prizeData = this.prizes.get(prize.prizeId);

        if (!prizeData) continue;

        // Distribute prize based on type
        switch (prizeData.type) {
          case 'coins':
            if (economyManager) {
              await economyManager.addCoins(winner.userId, prizeData.value, `giveaway_win:${giveawayId}`);
            }
            break;

          case 'role':
            // This would assign Discord role
            logger.info(`Assigned role ${prizeData.value} to user ${winner.userId}`);
            break;

          case 'badge':
            if (profileManager) {
              await profileManager.addBadge(winner.userId, {
                name: prizeData.name,
                description: `Won in giveaway: ${giveaway.title}`,
                icon: prizeData.icon,
                color: this.getRarityColor(prizeData.rarity),
                rarity: prizeData.rarity,
                source: 'giveaway'
              });
            }
            break;

          case 'title':
            if (profileManager) {
              await profileManager.addTitle(winner.userId, {
                name: prizeData.value,
                description: `Title from giveaway: ${giveaway.title}`,
                color: '#ffffff',
                source: 'giveaway'
              });
            }
            break;

          case 'item':
            // This would add item to inventory
            logger.info(`Added item ${prizeData.value} to user ${winner.userId} inventory`);
            break;
        }
      }

    } catch (error) {
      logger.error('Error distributing prizes:', error);
    }
  }

  /**
   * Get rarity color
   * @param {string} rarity - Rarity level
   * @returns {string} Color code
   */
  getRarityColor(rarity) {
    const colors = {
      common: '#95a5a6',
      uncommon: '#3498db',
      rare: '#9b59b6',
      epic: '#e74c3c',
      legendary: '#f1c40f'
    };
    return colors[rarity] || '#ffffff';
  }

  /**
   * Send winner notifications
   * @param {string} giveawayId - Giveaway ID
   * @param {Array} winners - Winners array
   */
  async sendWinnerNotifications(giveawayId, winners) {
    try {
      const giveaway = this.giveaways.get(giveawayId);
      if (!giveaway) return;

      // This would send Discord messages to winners
      for (const winner of winners) {
        logger.info(`Sending winner notification to user ${winner.userId} for giveaway ${giveawayId}`);
      }

    } catch (error) {
      logger.error('Error sending winner notifications:', error);
    }
  }

  /**
   * Draw pending winners
   */
  async drawPendingWinners() {
    try {
      for (const [giveawayId, giveaway] of this.giveaways.entries()) {
        if (giveaway.status === 'ended' && !this.winners.has(giveawayId)) {
          await this.drawWinners(giveawayId);
        }
      }

    } catch (error) {
      logger.error('Error drawing pending winners:', error);
    }
  }

  /**
   * Send giveaway notifications
   */
  async sendGiveawayNotifications() {
    try {
      // This would send notifications for upcoming giveaways, reminders, etc.
      logger.debug('Sending giveaway notifications');
    } catch (error) {
      logger.error('Error sending giveaway notifications:', error);
    }
  }

  /**
   * Clean up old data
   */
  async cleanupOldData() {
    try {
      const cutoffTime = Date.now - (30 * 24 * 60 * 60 * 1000); // 30 days
      let cleaned = 0;

      // Clean up old giveaways
      for (const [giveawayId, giveaway] of this.giveaways.entries()) {
        if (giveaway.created < cutoffTime && giveaway.status === 'ended') {
          this.giveaways.delete(giveawayId);
          this.entries.delete(giveawayId);
          this.winners.delete(giveawayId);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} old giveaways`);
      }

    } catch (error) {
      logger.error('Error cleaning up old data:', error);
    }
  }

  /**
   * Get active giveaways
   * @param {string} serverId - Server ID
   * @param {string} channelId - Channel ID (optional)
   * @returns {Array} Active giveaways
   */
  getActiveGiveaways(serverId, channelId = null) {
    return Array.from(this.giveaways.values())
      .filter(giveaway => 
        giveaway.status === 'active' && 
        giveaway.serverId === serverId && 
        (!channelId || giveaway.channelId === channelId)
      );
  }

  /**
   * Get giveaway results
   * @param {string} giveawayId - Giveaway ID
   * @returns {object|null} Giveaway results
   */
  getGiveawayResults(giveawayId) {
    try {
      const giveaway = this.giveaways.get(giveawayId);
      const entries = this.entries.get(giveawayId);
      const winners = this.winners.get(giveawayId);

      if (!giveaway) {
        return { error: 'Giveaway not found' };
      }

      return {
        giveaway: {
          id: giveaway.id,
          title: giveaway.title,
          status: giveaway.status,
          statistics: giveaway.statistics
        },
        entries: entries ? {
          totalEntries: entries.entries.size,
          uniqueParticipants: entries.participants.size
        } : null,
        winners: winners ? winners.winners : null,
        prizes: giveaway.prizes
      };

    } catch (error) {
      logger.error('Error getting giveaway results:', error);
      return { error: 'Failed to get results' };
    }
  }

  /**
   * Get user giveaways
   * @param {string} userId - User ID
   * @returns {Array} User giveaways
   */
  getUserGiveaways(userId) {
    const userGiveaways = [];

    for (const [giveawayId, entries] of this.entries.entries()) {
      const userEntries = Array.from(entries.entries.values())
        .filter(entry => entry.userId === userId);
      
      if (userEntries.length > 0) {
        const giveaway = this.giveaways.get(giveawayId);
        const winners = this.winners.get(giveawayId);
        const isWinner = winners && winners.winners.some(winner => winner.userId === userId);

        userGiveaways.push({
          giveaway,
          entries: userEntries,
          isWinner
        });
      }
    }

    return userGiveaways;
  }

  /**
   * Get prizes
   * @param {string} type - Prize type (optional)
   * @returns {Array} Prizes
   */
  getPrizes(type = null) {
    let prizes = Array.from(this.prizes.values());
    
    if (type) {
      prizes = prizes.filter(p => p.type === type);
    }

    return prizes;
  }

  /**
   * Save giveaway
   */
  async saveGiveaway(giveawayId, giveaway) {
    try {
      const jsonStore = getService('jsonStore');
      const giveaways = await jsonStore.read('giveaway_manager_giveaways', {});
      
      giveaways[giveawayId] = giveaway;
      await jsonStore.write('giveaway_manager_giveaways', giveaways);
    } catch (error) {
      logger.error('Error saving giveaway:', error);
    }
  }

  /**
   * Save entries
   */
  async saveEntries(giveawayId, entries) {
    try {
      const jsonStore = getService('jsonStore');
      const allEntries = await jsonStore.read('giveaway_entries', {});
      
      // Convert Map to object for storage
      const entriesObject = {
        giveawayId,
        entries: Object.fromEntries(entries.entries),
        participants: Array.from(entries.participants),
        lastUpdated: entries.lastUpdated
      };
      
      allEntries[giveawayId] = entriesObject;
      await jsonStore.write('giveaway_entries', allEntries);
    } catch (error) {
      logger.error('Error saving entries:', error);
    }
  }

  /**
   * Save winners
   */
  async saveWinners(giveawayId, winners) {
    try {
      const jsonStore = getService('jsonStore');
      const allWinners = await jsonStore.read('giveaway_winners', {});
      
      allWinners[giveawayId] = winners;
      await jsonStore.write('giveaway_winners', allWinners);
    } catch (error) {
      logger.error('Error saving winners:', error);
    }
  }

  /**
   * Get giveaway manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalGiveaways = this.giveaways.size;
    const activeGiveaways = Array.from(this.giveaways.values())
      .filter(giveaway => giveaway.status === 'active').length;
    const totalEntries = Array.from(this.entries.values())
      .reduce((sum, entries) => sum + entries.entries.size, 0);
    const totalWinners = Array.from(this.winners.values())
      .reduce((sum, winners) => sum + winners.winners.length, 0);

    return {
      totalGiveaways,
      activeGiveaways,
      totalEntries,
      totalWinners,
      totalPrizes: this.prizes.size,
      averageEntriesPerGiveaway: totalGiveaways > 0 ? totalEntries / totalGiveaways : 0,
      averageWinnersPerGiveaway: totalGiveaways > 0 ? totalWinners / totalGiveaways : 0,
      config: this.config
    };
  }
}

module.exports = { GiveawayManager };
