/**
 * =============================================================================
 *  Premium Service
 *  Main premium system coordinator and advanced level features
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class PremiumService {
  constructor() {
    this.premiumUsers = new Map(); // userId -> premium data
    this.guildPremium = new Map(); // guildId -> guild premium data
    this.config = {
      enabled: true,
      trialDays: 7,
      autoRenewal: true,
      currency: 'USD',
      taxRate: 0.0
    };
  }

  /**
   * Initialize premium service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load premium users
      await this.loadPremiumUsers();
      
      // Load guild premium data
      await this.loadGuildPremium();
      
      // Start renewal checks
      this.startRenewalChecks();
      
      logger.info('Premium service initialized');
    } catch (error) {
      logger.error('Failed to initialize premium service:', error);
      throw error;
    }
  }

  /**
   * Load premium configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('premium_config', {
        enabled: true,
        trialDays: 7,
        autoRenewal: true,
        currency: 'USD',
        taxRate: 0.0,
        features: {
          advancedAnalytics: true,
          customCommands: true,
          prioritySupport: true,
          exclusiveEmojis: true,
          voiceBoost: true,
          increasedLimits: true,
          customRoles: true,
          premiumBadges: true
        },
        limits: {
          maxServers: 10,
          maxCommands: 100,
          maxCustomRoles: 50,
          maxVoiceBoosts: 3,
          maxAnalyticsDays: 365
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Premium configuration loaded');
    } catch (error) {
      logger.error('Error loading premium configuration:', error);
    }
  }

  /**
   * Load premium users
   */
  async loadPremiumUsers() {
    try {
      const jsonStore = getService('jsonStore');
      const premiumUsers = await jsonStore.read('premium_users', {});
      
      for (const [userId, userData] of Object.entries(premiumUsers)) {
        this.premiumUsers.set(userId, userData);
      }
      
      logger.debug(`Loaded ${this.premiumUsers.size} premium users`);
    } catch (error) {
      logger.error('Error loading premium users:', error);
    }
  }

  /**
   * Load guild premium data
   */
  async loadGuildPremium() {
    try {
      const jsonStore = getService('jsonStore');
      const guildPremium = await jsonStore.read('guild_premium', {});
      
      for (const [guildId, guildData] of Object.entries(guildPremium)) {
        this.guildPremium.set(guildId, guildData);
      }
      
      logger.debug(`Loaded ${this.guildPremium.size} premium guilds`);
    } catch (error) {
      logger.error('Error loading guild premium:', error);
    }
  }

  /**
   * Check if user is premium
   * @param {string} userId - User ID
   * @returns {boolean} True if premium
   */
  isUserPremium(userId) {
    const premiumData = this.premiumUsers.get(userId);
    if (!premiumData) return false;

    // Check if subscription is active
    if (!premiumData.active) return false;

    // Check if expired
    if (premiumData.expiresAt && Date.now() > premiumData.expiresAt) {
      return false;
    }

    return true;
  }

  /**
   * Check if guild is premium
   * @param {string} guildId - Guild ID
   * @returns {boolean} True if premium
   */
  isGuildPremium(guildId) {
    const guildData = this.guildPremium.get(guildId);
    if (!guildData) return false;

    // Check if subscription is active
    if (!guildData.active) return false;

    // Check if expired
    if (guildData.expiresAt && Date.now() > guildData.expiresAt) {
      return false;
    }

    return true;
  }

  /**
   * Get user's premium tier
   * @param {string} userId - User ID
   * @returns {string|null} Premium tier
   */
  getUserTier(userId) {
    const premiumData = this.premiumUsers.get(userId);
    return premiumData ? premiumData.tier : null;
  }

  /**
   * Get guild's premium tier
   * @param {string} guildId - Guild ID
   * @returns {string|null} Premium tier
   */
  getGuildTier(guildId) {
    const guildData = this.guildPremium.get(guildId);
    return guildData ? guildData.tier : null;
  }

  /**
   * Get user premium features
   * @param {string} userId - User ID
   * @returns {object} Available features
   */
  getUserFeatures(userId) {
    const tier = this.getUserTier(userId);
    if (!tier) return {};

    const membershipService = getService('membershipService');
    return membershipService.getTierFeatures(tier);
  }

  /**
   * Get guild premium features
   * @param {string} guildId - Guild ID
   * @returns {object} Available features
   */
  getGuildFeatures(guildId) {
    const tier = this.getGuildTier(guildId);
    if (!tier) return {};

    const membershipService = getService('membershipService');
    return membershipService.getTierFeatures(tier);
  }

  /**
   * Check feature access
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} feature - Feature name
   * @returns {boolean} True if has access
   */
  hasFeatureAccess(userId, guildId, feature) {
    // Check user premium features
    const userFeatures = this.getUserFeatures(userId);
    if (userFeatures[feature]) return true;

    // Check guild premium features
    const guildFeatures = this.getGuildFeatures(guildId);
    if (guildFeatures[feature]) return true;

    return false;
  }

  /**
   * Activate premium trial
   * @param {string} userId - User ID
   * @returns {object} Trial activation result
   */
  async activateTrial(userId) {
    try {
      // Check if user already has premium
      if (this.isUserPremium(userId)) {
        return { success: false, reason: 'already_premium' };
      }

      // Check if user already had a trial
      const premiumData = this.premiumUsers.get(userId);
      if (premiumData && premiumData.trialUsed) {
        return { success: false, reason: 'trial_used' };
      }

      // Create trial subscription
      const trialData = {
        userId,
        tier: 'basic',
        active: true,
        trial: true,
        trialUsed: true,
        startedAt: Date.now(),
        expiresAt: Date.now() + (this.config.trialDays * 24 * 60 * 60 * 1000),
        autoRenew: false,
        paymentMethod: null,
        subscriptionId: null
      };

      this.premiumUsers.set(userId, trialData);
      await this.savePremiumUser(userId, trialData);

      logger.info(`Activated premium trial for user ${userId}`);

      return { 
        success: true, 
        trialData,
        expiresAt: trialData.expiresAt 
      };

    } catch (error) {
      logger.error('Error activating trial:', error);
      return { success: false, reason: 'error' };
    }
  }

  /**
   * Upgrade user premium
   * @param {string} userId - User ID
   * @param {string} tier - Premium tier
   * @param {object} paymentData - Payment information
   * @returns {object} Upgrade result
   */
  async upgradeUser(userId, tier, paymentData) {
    try {
      const membershipService = getService('membershipService');
      const tierConfig = membershipService.getTierConfig(tier);
      
      if (!tierConfig) {
        return { success: false, reason: 'invalid_tier' };
      }

      // Process payment (placeholder for payment gateway integration)
      const paymentResult = await this.processPayment(paymentData, tierConfig.price);
      if (!paymentResult.success) {
        return { success: false, reason: 'payment_failed', error: paymentResult.error };
      }

      // Create or update premium subscription
      const premiumData = {
        userId,
        tier,
        active: true,
        trial: false,
        startedAt: Date.now(),
        expiresAt: paymentResult.expiresAt,
        autoRenew: paymentData.autoRenew || this.config.autoRenewal,
        paymentMethod: paymentData.method,
        subscriptionId: paymentResult.subscriptionId,
        lastPayment: Date.now(),
        paymentHistory: this.premiumUsers.get(userId)?.paymentHistory || []
      };

      // Add payment to history
      premiumData.paymentHistory.push({
        amount: tierConfig.price,
        currency: this.config.currency,
        timestamp: Date.now(),
        method: paymentData.method,
        subscriptionId: paymentResult.subscriptionId
      });

      this.premiumUsers.set(userId, premiumData);
      await this.savePremiumUser(userId, premiumData);

      // Send upgrade notification
      await this.sendUpgradeNotification(userId, tier);

      logger.info(`Upgraded user ${userId} to ${tier} premium`);

      return { 
        success: true, 
        premiumData,
        subscriptionId: paymentResult.subscriptionId 
      };

    } catch (error) {
      logger.error('Error upgrading user:', error);
      return { success: false, reason: 'error' };
    }
  }

  /**
   * Upgrade guild premium
   * @param {string} guildId - Guild ID
   * @param {string} tier - Premium tier
   * @param {object} paymentData - Payment information
   * @returns {object} Upgrade result
   */
  async upgradeGuild(guildId, tier, paymentData) {
    try {
      const membershipService = getService('membershipService');
      const tierConfig = membershipService.getTierConfig(tier);
      
      if (!tierConfig) {
        return { success: false, reason: 'invalid_tier' };
      }

      // Process payment
      const paymentResult = await this.processPayment(paymentData, tierConfig.price);
      if (!paymentResult.success) {
        return { success: false, reason: 'payment_failed', error: paymentResult.error };
      }

      // Create or update guild premium subscription
      const guildData = {
        guildId,
        tier,
        active: true,
        startedAt: Date.now(),
        expiresAt: paymentResult.expiresAt,
        autoRenew: paymentData.autoRenew || this.config.autoRenewal,
        paymentMethod: paymentData.method,
        subscriptionId: paymentResult.subscriptionId,
        lastPayment: Date.now(),
        paymentHistory: this.guildPremium.get(guildId)?.paymentHistory || []
      };

      // Add payment to history
      guildData.paymentHistory.push({
        amount: tierConfig.price,
        currency: this.config.currency,
        timestamp: Date.now(),
        method: paymentData.method,
        subscriptionId: paymentResult.subscriptionId
      });

      this.guildPremium.set(guildId, guildData);
      await this.saveGuildPremium(guildId, guildData);

      // Send upgrade notification
      await this.sendGuildUpgradeNotification(guildId, tier);

      logger.info(`Upgraded guild ${guildId} to ${tier} premium`);

      return { 
        success: true, 
        guildData,
        subscriptionId: paymentResult.subscriptionId 
      };

    } catch (error) {
      logger.error('Error upgrading guild:', error);
      return { success: false, reason: 'error' };
    }
  }

  /**
   * Cancel premium subscription
   * @param {string} userId - User ID
   * @param {string} reason - Cancellation reason
   * @returns {object} Cancellation result
   */
  async cancelSubscription(userId, reason = 'user_request') {
    try {
      const premiumData = this.premiumUsers.get(userId);
      if (!premiumData) {
        return { success: false, reason: 'not_premium' };
      }

      // Update subscription
      premiumData.active = false;
      premiumData.cancelledAt = Date.now();
      premiumData.cancellationReason = reason;
      premiumData.expiresAt = Date.now(); // Immediate cancellation

      this.premiumUsers.set(userId, premiumData);
      await this.savePremiumUser(userId, premiumData);

      // Send cancellation notification
      await this.sendCancellationNotification(userId, reason);

      logger.info(`Cancelled premium subscription for user ${userId}: ${reason}`);

      return { success: true };

    } catch (error) {
      logger.error('Error cancelling subscription:', error);
      return { success: false, reason: 'error' };
    }
  }

  /**
   * Process payment (placeholder for payment gateway)
   * @param {object} paymentData - Payment data
   * @param {number} amount - Payment amount
   * @returns {object} Payment result
   */
  async processPayment(paymentData, amount) {
    try {
      // This would integrate with actual payment gateway (Stripe, PayPal, etc.)
      // For now, we'll simulate a successful payment
      
      const subscriptionId = `sub_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const expiresAt = Date.now() + (30 * 24 * 60 * 60 * 1000); // 30 days

      return {
        success: true,
        subscriptionId,
        expiresAt,
        amount,
        currency: this.config.currency
      };

    } catch (error) {
      logger.error('Error processing payment:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send upgrade notification
   * @param {string} userId - User ID
   * @param {string} tier - Premium tier
   */
  async sendUpgradeNotification(userId, tier) {
    try {
      const client = getService('bot').getClient();
      const user = await client.users.fetch(userId).catch(() => null);
      
      if (!user) return;

      const membershipService = getService('membershipService');
      const tierConfig = membershipService.getTierConfig(tier);

      const embed = buildEmbed({
        type: 'success',
        title: '🎉 Premium Upgrade Successful!',
        description: `Congratulations! You've been upgraded to **${tierConfig.name}**!`,
        fields: [
          {
            name: 'Tier',
            value: tierConfig.name,
            inline: true
          },
          {
            name: 'Price',
            value: `${tierConfig.price} ${this.config.currency}/month`,
            inline: true
          },
          {
            name: 'Features',
            value: Object.keys(tierConfig.features).length.toString(),
            inline: true
          }
        ],
        thumbnail: { url: user.displayAvatarURL() },
        timestamp: true
      });

      await user.send({ embeds: [embed] }).catch(() => {});

    } catch (error) {
      logger.error('Error sending upgrade notification:', error);
    }
  }

  /**
   * Send guild upgrade notification
   * @param {string} guildId - Guild ID
   * @param {string} tier - Premium tier
   */
  async sendGuildUpgradeNotification(guildId, tier) {
    try {
      const client = getService('bot').getClient();
      const guild = await client.guilds.fetch(guildId).catch(() => null);
      
      if (!guild) return;

      const membershipService = getService('membershipService');
      const tierConfig = membershipService.getTierConfig(tier);

      const embed = buildEmbed({
        type: 'success',
        title: '🎉 Guild Premium Upgrade!',
        description: `This server has been upgraded to **${tierConfig.name}**!`,
        fields: [
          {
            name: 'Tier',
            value: tierConfig.name,
            inline: true
          },
          {
            name: 'Price',
            value: `${tierConfig.price} ${this.config.currency}/month`,
            inline: true
          },
          {
            name: 'Features',
            value: Object.keys(tierConfig.features).length.toString(),
            inline: true
          }
        ],
        thumbnail: { url: guild.iconURL() },
        timestamp: true
      });

      const channel = this.findNotificationChannel(guild);
      if (channel) {
        await channel.send({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error sending guild upgrade notification:', error);
    }
  }

  /**
   * Send cancellation notification
   * @param {string} userId - User ID
   * @param {string} reason - Cancellation reason
   */
  async sendCancellationNotification(userId, reason) {
    try {
      const client = getService('bot').getClient();
      const user = await client.users.fetch(userId).catch(() => null);
      
      if (!user) return;

      const embed = buildEmbed({
        type: 'warning',
        title: '⚠️ Premium Subscription Cancelled',
        description: `Your premium subscription has been cancelled.`,
        fields: [
          {
            name: 'Reason',
            value: reason,
            inline: false
          },
          {
            name: 'Access Until',
            value: formatTimestamp(Date.now()),
            inline: false
          }
        ],
        timestamp: true
      });

      await user.send({ embeds: [embed] }).catch(() => {});

    } catch (error) {
      logger.error('Error sending cancellation notification:', error);
    }
  }

  /**
   * Find suitable channel for notifications
   * @param {Guild} guild - Discord guild
   * @returns {TextChannel|null} Suitable channel
   */
  findNotificationChannel(guild) {
    const channels = guild.channels.cache.filter(c => 
      c.isTextBased() && 
      c.permissionsFor(guild.members.me).has('SendMessages')
    );

    const preferred = channels.find(c => 
      c.name.toLowerCase().includes('general') || 
      c.name.toLowerCase().includes('announcements')
    );

    return preferred || channels.first();
  }

  /**
   * Start renewal checks
   */
  startRenewalChecks() {
    // Check for expiring subscriptions every hour
    setInterval(async () => {
      await this.checkRenewals();
    }, 60 * 60 * 1000);
  }

  /**
   * Check for subscription renewals
   */
  async checkRenewals() {
    try {
      const now = Date.now();
      const renewalThreshold = 24 * 60 * 60 * 1000; // 24 hours before expiry

      // Check user subscriptions
      for (const [userId, premiumData] of this.premiumUsers.entries()) {
        if (!premiumData.active || !premiumData.expiresAt) continue;

        if (now > premiumData.expiresAt) {
          // Subscription expired
          await this.handleExpiredSubscription(userId, 'user');
        } else if (premiumData.expiresAt - now <= renewalThreshold) {
          // Subscription expiring soon
          await this.sendRenewalReminder(userId, premiumData);
        }
      }

      // Check guild subscriptions
      for (const [guildId, guildData] of this.guildPremium.entries()) {
        if (!guildData.active || !guildData.expiresAt) continue;

        if (now > guildData.expiresAt) {
          // Subscription expired
          await this.handleExpiredSubscription(guildId, 'guild');
        } else if (guildData.expiresAt - now <= renewalThreshold) {
          // Subscription expiring soon
          await this.sendGuildRenewalReminder(guildId, guildData);
        }
      }

    } catch (error) {
      logger.error('Error checking renewals:', error);
    }
  }

  /**
   * Handle expired subscription
   * @param {string} id - User or guild ID
   * @param {string} type - Subscription type
   */
  async handleExpiredSubscription(id, type) {
    try {
      if (type === 'user') {
        const premiumData = this.premiumUsers.get(id);
        if (premiumData && premiumData.autoRenew) {
          // Attempt auto-renewal
          const renewalResult = await this.attemptAutoRenewal(id, premiumData);
          if (!renewalResult.success) {
            // Auto-renewal failed, deactivate
            premiumData.active = false;
            this.premiumUsers.set(id, premiumData);
            await this.savePremiumUser(id, premiumData);
          }
        } else {
          // No auto-renewal, deactivate
          premiumData.active = false;
          this.premiumUsers.set(id, premiumData);
          await this.savePremiumUser(id, premiumData);
        }
      } else if (type === 'guild') {
        const guildData = this.guildPremium.get(id);
        if (guildData && guildData.autoRenew) {
          // Attempt auto-renewal
          const renewalResult = await this.attemptGuildAutoRenewal(id, guildData);
          if (!renewalResult.success) {
            // Auto-renewal failed, deactivate
            guildData.active = false;
            this.guildPremium.set(id, guildData);
            await this.saveGuildPremium(id, guildData);
          }
        } else {
          // No auto-renewal, deactivate
          guildData.active = false;
          this.guildPremium.set(id, guildData);
          await this.saveGuildPremium(id, guildData);
        }
      }

      logger.info(`Handled expired subscription for ${type} ${id}`);

    } catch (error) {
      logger.error('Error handling expired subscription:', error);
    }
  }

  /**
   * Attempt auto-renewal for user
   * @param {string} userId - User ID
   * @param {object} premiumData - Premium data
   * @returns {object} Renewal result
   */
  async attemptAutoRenewal(userId, premiumData) {
    try {
      // This would integrate with payment gateway for recurring billing
      // For now, we'll simulate successful renewal
      
      const newExpiresAt = Date.now() + (30 * 24 * 60 * 60 * 1000);
      premiumData.expiresAt = newExpiresAt;
      premiumData.lastPayment = Date.now();

      this.premiumUsers.set(userId, premiumData);
      await this.savePremiumUser(userId, premiumData);

      return { success: true };

    } catch (error) {
      logger.error('Error attempting auto-renewal:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Attempt auto-renewal for guild
   * @param {string} guildId - Guild ID
   * @param {object} guildData - Guild data
   * @returns {object} Renewal result
   */
  async attemptGuildAutoRenewal(guildId, guildData) {
    try {
      // This would integrate with payment gateway for recurring billing
      // For now, we'll simulate successful renewal
      
      const newExpiresAt = Date.now() + (30 * 24 * 60 * 60 * 1000);
      guildData.expiresAt = newExpiresAt;
      guildData.lastPayment = Date.now();

      this.guildPremium.set(guildId, guildData);
      await this.saveGuildPremium(guildId, guildData);

      return { success: true };

    } catch (error) {
      logger.error('Error attempting guild auto-renewal:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Send renewal reminder
   * @param {string} userId - User ID
   * @param {object} premiumData - Premium data
   */
  async sendRenewalReminder(userId, premiumData) {
    try {
      const client = getService('bot').getClient();
      const user = await client.users.fetch(userId).catch(() => null);
      
      if (!user) return;

      const embed = buildEmbed({
        type: 'warning',
        title: '⏰ Premium Subscription Expiring Soon',
        description: `Your premium subscription will expire in less than 24 hours.`,
        fields: [
          {
            name: 'Current Tier',
            value: premiumData.tier,
            inline: true
          },
          {
            name: 'Expires At',
            value: formatTimestamp(premiumData.expiresAt),
            inline: true
          },
          {
            name: 'Auto-Renewal',
            value: premiumData.autoRenew ? 'Enabled' : 'Disabled',
            inline: true
          }
        ],
        timestamp: true
      });

      await user.send({ embeds: [embed] }).catch(() => {});

    } catch (error) {
      logger.error('Error sending renewal reminder:', error);
    }
  }

  /**
   * Send guild renewal reminder
   * @param {string} guildId - Guild ID
   * @param {object} guildData - Guild data
   */
  async sendGuildRenewalReminder(guildId, guildData) {
    try {
      const client = getService('bot').getClient();
      const guild = await client.guilds.fetch(guildId).catch(() => null);
      
      if (!guild) return;

      const embed = buildEmbed({
        type: 'warning',
        title: '⏰ Guild Premium Expiring Soon',
        description: `This server's premium subscription will expire in less than 24 hours.`,
        fields: [
          {
            name: 'Current Tier',
            value: guildData.tier,
            inline: true
          },
          {
            name: 'Expires At',
            value: formatTimestamp(guildData.expiresAt),
            inline: true
          },
          {
            name: 'Auto-Renewal',
            value: guildData.autoRenew ? 'Enabled' : 'Disabled',
            inline: true
          }
        ],
        timestamp: true
      });

      const channel = this.findNotificationChannel(guild);
      if (channel) {
        await channel.send({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error sending guild renewal reminder:', error);
    }
  }

  /**
   * Save premium user data
   * @param {string} userId - User ID
   * @param {object} premiumData - Premium data
   */
  async savePremiumUser(userId, premiumData) {
    try {
      const jsonStore = getService('jsonStore');
      const premiumUsers = await jsonStore.read('premium_users', {});
      premiumUsers[userId] = premiumData;
      await jsonStore.write('premium_users', premiumUsers);
    } catch (error) {
      logger.error('Error saving premium user:', error);
    }
  }

  /**
   * Save guild premium data
   * @param {string} guildId - Guild ID
   * @param {object} guildData - Guild data
   */
  async saveGuildPremium(guildId, guildData) {
    try {
      const jsonStore = getService('jsonStore');
      const guildPremium = await jsonStore.read('guild_premium', {});
      guildPremium[guildId] = guildData;
      await jsonStore.write('guild_premium', guildPremium);
    } catch (error) {
      logger.error('Error saving guild premium:', error);
    }
  }

  /**
   * Get premium statistics
   * @returns {object} Premium statistics
   */
  getStatistics() {
    const activeUsers = Array.from(this.premiumUsers.values()).filter(u => u.active);
    const activeGuilds = Array.from(this.guildPremium.values()).filter(g => g.active);
    
    const tierStats = {};
    for (const user of activeUsers) {
      tierStats[user.tier] = (tierStats[user.tier] || 0) + 1;
    }

    return {
      totalUsers: this.premiumUsers.size,
      activeUsers: activeUsers.length,
      totalGuilds: this.guildPremium.size,
      activeGuilds: activeGuilds.length,
      tierStats,
      config: this.config
    };
  }
}

module.exports = { PremiumService };
