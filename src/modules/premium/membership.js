/**
 * =============================================================================
 *  Membership Service
 *  Handles premium tiers, pricing, and membership management
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { buildEmbed } = require('../../shared/utils');

class MembershipService {
  constructor() {
    this.tiers = new Map();
    this.userMemberships = new Map(); // userId -> membership data
    this.guildMemberships = new Map(); // guildId -> membership data
  }

  /**
   * Initialize membership service
   */
  async initialize() {
    try {
      // Load default tiers
      this.loadDefaultTiers();
      
      // Load custom tiers
      await this.loadCustomTiers();
      
      // Load memberships
      await this.loadMemberships();
      
      logger.info('Membership service initialized');
    } catch (error) {
      logger.error('Failed to initialize membership service:', error);
      throw error;
    }
  }

  /**
   * Load default membership tiers
   */
  loadDefaultTiers() {
    const defaultTiers = {
      basic: {
        id: 'basic',
        name: 'Basic',
        description: 'Essential premium features for individuals',
        price: 4.99,
        currency: 'USD',
        billingCycle: 'monthly',
        features: {
          advancedAnalytics: true,
          customCommands: true,
          prioritySupport: true,
          exclusiveEmojis: true,
          voiceBoost: false,
          increasedLimits: true,
          customRoles: true,
          premiumBadges: true,
          apiAccess: false,
          whiteLabel: false
        },
        limits: {
          maxServers: 5,
          maxCommands: 50,
          maxCustomRoles: 25,
          maxVoiceBoosts: 1,
          maxAnalyticsDays: 90,
          apiRequestsPerHour: 0
        },
        color: 0x95a5a6,
        icon: '🥉',
        position: 1
      },
      premium: {
        id: 'premium',
        name: 'Premium',
        description: 'Advanced features for power users',
        price: 9.99,
        currency: 'USD',
        billingCycle: 'monthly',
        features: {
          advancedAnalytics: true,
          customCommands: true,
          prioritySupport: true,
          exclusiveEmojis: true,
          voiceBoost: true,
          increasedLimits: true,
          customRoles: true,
          premiumBadges: true,
          apiAccess: true,
          whiteLabel: false
        },
        limits: {
          maxServers: 10,
          maxCommands: 100,
          maxCustomRoles: 50,
          maxVoiceBoosts: 2,
          maxAnalyticsDays: 180,
          apiRequestsPerHour: 1000
        },
        color: 0xf1c40f,
        icon: '🥈',
        position: 2
      },
      vip: {
        id: 'vip',
        name: 'VIP',
        description: 'Premium features with enhanced benefits',
        price: 19.99,
        currency: 'USD',
        billingCycle: 'monthly',
        features: {
          advancedAnalytics: true,
          customCommands: true,
          prioritySupport: true,
          exclusiveEmojis: true,
          voiceBoost: true,
          increasedLimits: true,
          customRoles: true,
          premiumBadges: true,
          apiAccess: true,
          whiteLabel: false
        },
        limits: {
          maxServers: 25,
          maxCommands: 250,
          maxCustomRoles: 100,
          maxVoiceBoosts: 3,
          maxAnalyticsDays: 365,
          apiRequestsPerHour: 5000
        },
        color: 0x9b59b6,
        icon: '🥇',
        position: 3
      },
      pro: {
        id: 'pro',
        name: 'Pro',
        description: 'Ultimate premium experience for professionals',
        price: 49.99,
        currency: 'USD',
        billingCycle: 'monthly',
        features: {
          advancedAnalytics: true,
          customCommands: true,
          prioritySupport: true,
          exclusiveEmojis: true,
          voiceBoost: true,
          increasedLimits: true,
          customRoles: true,
          premiumBadges: true,
          apiAccess: true,
          whiteLabel: true
        },
        limits: {
          maxServers: 100,
          maxCommands: 1000,
          maxCustomRoles: 500,
          maxVoiceBoosts: 10,
          maxAnalyticsDays: 730,
          apiRequestsPerHour: 20000
        },
        color: 0xe74c3c,
        icon: '💎',
        position: 4
      }
    };

    for (const [id, tier] of Object.entries(defaultTiers)) {
      this.tiers.set(id, tier);
    }

    logger.debug(`Loaded ${this.tiers.size} default membership tiers`);
  }

  /**
   * Load custom tiers
   */
  async loadCustomTiers() {
    try {
      const jsonStore = getService('jsonStore');
      const customTiers = await jsonStore.read('custom_membership_tiers', {});
      
      for (const [id, tier] of Object.entries(customTiers)) {
        this.tiers.set(id, tier);
      }
      
      logger.debug(`Loaded ${Object.keys(customTiers).length} custom membership tiers`);
    } catch (error) {
      logger.error('Error loading custom tiers:', error);
    }
  }

  /**
   * Load memberships
   */
  async loadMemberships() {
    try {
      const jsonStore = getService('jsonStore');
      
      // Load user memberships
      const userMemberships = await jsonStore.read('user_memberships', {});
      for (const [userId, membership] of Object.entries(userMemberships)) {
        this.userMemberships.set(userId, membership);
      }
      
      // Load guild memberships
      const guildMemberships = await jsonStore.read('guild_memberships', {});
      for (const [guildId, membership] of Object.entries(guildMemberships)) {
        this.guildMemberships.set(guildId, membership);
      }
      
      logger.debug(`Loaded ${this.userMemberships.size} user memberships and ${this.guildMemberships.size} guild memberships`);
    } catch (error) {
      logger.error('Error loading memberships:', error);
    }
  }

  /**
   * Get tier configuration
   * @param {string} tierId - Tier ID
   * @returns {object|null} Tier configuration
   */
  getTierConfig(tierId) {
    return this.tiers.get(tierId) || null;
  }

  /**
   * Get all tiers
   * @returns {Array} Array of tier configurations
   */
  getAllTiers() {
    return Array.from(this.tiers.values()).sort((a, b) => a.position - b.position);
  }

  /**
   * Get tier features
   * @param {string} tierId - Tier ID
   * @returns {object} Tier features
   */
  getTierFeatures(tierId) {
    const tier = this.tiers.get(tierId);
    return tier ? tier.features : {};
  }

  /**
   * Get tier limits
   * @param {string} tierId - Tier ID
   * @returns {object} Tier limits
   */
  getTierLimits(tierId) {
    const tier = this.tiers.get(tierId);
    return tier ? tier.limits : {};
  }

  /**
   * Check if tier has feature
   * @param {string} tierId - Tier ID
   * @param {string} feature - Feature name
   * @returns {boolean} True if has feature
   */
  tierHasFeature(tierId, feature) {
    const tier = this.tiers.get(tierId);
    return tier ? tier.features[feature] || false : false;
  }

  /**
   * Get upgrade path
   * @param {string} currentTier - Current tier ID
   * @returns {Array} Array of upgrade options
   */
  getUpgradePath(currentTier) {
    const currentTierConfig = this.tiers.get(currentTier);
    if (!currentTierConfig) return [];

    return Array.from(this.tiers.values())
      .filter(tier => tier.position > currentTierConfig.position)
      .sort((a, b) => a.position - b.position);
  }

  /**
   * Get downgrade options
   * @param {string} currentTier - Current tier ID
   * @returns {Array} Array of downgrade options
   */
  getDowngradeOptions(currentTier) {
    const currentTierConfig = this.tiers.get(currentTier);
    if (!currentTierConfig) return [];

    return Array.from(this.tiers.values())
      .filter(tier => tier.position < currentTierConfig.position)
      .sort((a, b) => b.position - a.position);
  }

  /**
   * Compare tiers
   * @param {string} tier1 - First tier ID
   * @param {string} tier2 - Second tier ID
   * @returns {number} Comparison result (-1, 0, 1)
   */
  compareTiers(tier1, tier2) {
    const config1 = this.tiers.get(tier1);
    const config2 = this.tiers.get(tier2);
    
    if (!config1 || !config2) return 0;
    
    if (config1.position < config2.position) return -1;
    if (config1.position > config2.position) return 1;
    return 0;
  }

  /**
   * Calculate price difference
   * @param {string} fromTier - Current tier
   * @param {string} toTier - Target tier
   * @returns {object} Price difference
   */
  calculatePriceDifference(fromTier, toTier) {
    const fromConfig = this.tiers.get(fromTier);
    const toConfig = this.tiers.get(toTier);
    
    if (!fromConfig || !toConfig) {
      return { difference: 0, percentage: 0 };
    }

    const difference = toConfig.price - fromConfig.price;
    const percentage = fromConfig.price > 0 ? (difference / fromConfig.price) * 100 : 0;

    return {
      difference: Math.round(difference * 100) / 100,
      percentage: Math.round(percentage * 100) / 100
    };
  }

  /**
   * Create membership embed
   * @param {object} tier - Tier configuration
   * @param {boolean} showComparison - Show comparison with current tier
   * @param {string} currentTier - Current tier ID
   * @returns {EmbedBuilder} Discord embed
   */
  createTierEmbed(tier, showComparison = false, currentTier = null) {
    const features = Object.entries(tier.features)
      .filter(([_, enabled]) => enabled)
      .map(([feature, _]) => this.formatFeatureName(feature));

    const limits = Object.entries(tier.limits)
      .map(([limit, value]) => `• ${this.formatLimitName(limit)}: ${this.formatLimitValue(limit, value)}`);

    const fields = [
      {
        name: `${tier.icon} ${tier.name}`,
        value: tier.description,
        inline: false
      },
      {
        name: '💰 Pricing',
        value: `$${tier.price}/month (${tier.currency})`,
        inline: true
      },
      {
        name: '📊 Position',
        value: `Tier ${tier.position}`,
        inline: true
      }
    ];

    if (features.length > 0) {
      fields.push({
        name: '✨ Features',
        value: features.join('\n'),
        inline: false
      });
    }

    if (limits.length > 0) {
      fields.push({
        name: '📏 Limits',
        value: limits.slice(0, 5).join('\n'),
        inline: false
      });
    }

    if (showComparison && currentTier) {
      const comparison = this.compareTiers(currentTier, tier.id);
      const comparisonText = comparison > 0 ? '⬆️ Upgrade' : comparison < 0 ? '⬇️ Downgrade' : '➡️ Same';
      
      fields.push({
        name: '🔄 Comparison',
        value: comparisonText,
        inline: true
      });
    }

    return buildEmbed({
      type: 'info',
      title: `${tier.icon} ${tier.name} Membership`,
      fields,
      color: tier.color,
      timestamp: true
    });
  }

  /**
   * Create comparison embed
   * @param {string} tier1 - First tier ID
   * @param {string} tier2 - Second tier ID
   * @returns {EmbedBuilder} Discord embed
   */
  createComparisonEmbed(tier1, tier2) {
    const config1 = this.tiers.get(tier1);
    const config2 = this.tiers.get(tier2);
    
    if (!config1 || !config2) {
      return buildEmbed({
        type: 'error',
        title: 'Error',
        description: 'Invalid tier comparison.'
      });
    }

    const comparison = this.compareTierFeatures(config1, config2);
    const priceDiff = this.calculatePriceDifference(tier1, tier2);

    const fields = [
      {
        name: `${config1.icon} ${config1.name}`,
        value: `$${config1.price}/month`,
        inline: true
      },
      {
        name: `${config2.icon} ${config2.name}`,
        value: `$${config2.price}/month`,
        inline: true
      },
      {
        name: '💰 Price Difference',
        value: `${priceDiff.difference > 0 ? '+' : ''}$${priceDiff.difference} (${priceDiff.percentage > 0 ? '+' : ''}${priceDiff.percentage}%)`,
        inline: true
      }
    ];

    if (comparison.uniqueTo1.length > 0) {
      fields.push({
        name: `✨ Exclusive to ${config1.name}`,
        value: comparison.uniqueTo1.map(f => this.formatFeatureName(f)).join(', '),
        inline: false
      });
    }

    if (comparison.uniqueTo2.length > 0) {
      fields.push({
        name: `✨ Exclusive to ${config2.name}`,
        value: comparison.uniqueTo2.map(f => this.formatFeatureName(f)).join(', '),
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title: '📊 Tier Comparison',
      fields,
      timestamp: true
    });
  }

  /**
   * Compare tier features
   * @param {object} config1 - First tier config
   * @param {object} config2 - Second tier config
   * @returns {object} Feature comparison
   */
  compareTierFeatures(config1, config2) {
    const features1 = Object.keys(config1.features);
    const features2 = Object.keys(config2.features);
    
    const common = features1.filter(f => features2.includes(f));
    const uniqueTo1 = features1.filter(f => !features2.includes(f));
    const uniqueTo2 = features2.filter(f => !features1.includes(f));

    return { common, uniqueTo1, uniqueTo2 };
  }

  /**
   * Format feature name for display
   * @param {string} feature - Feature name
   * @returns {string} Formatted name
   */
  formatFeatureName(feature) {
    const featureNames = {
      advancedAnalytics: '📈 Advanced Analytics',
      customCommands: '⚙️ Custom Commands',
      prioritySupport: '🎯 Priority Support',
      exclusiveEmojis: '😄 Exclusive Emojis',
      voiceBoost: '🔊 Voice Boost',
      increasedLimits: '📏 Increased Limits',
      customRoles: '👑 Custom Roles',
      premiumBadges: '🏅 Premium Badges',
      apiAccess: '🔌 API Access',
      whiteLabel: '🏷️ White Label'
    };

    return featureNames[feature] || feature.replace(/([A-Z])/g, ' $1').trim();
  }

  /**
   * Format limit name for display
   * @param {string} limit - Limit name
   * @returns {string} Formatted name
   */
  formatLimitName(limit) {
    const limitNames = {
      maxServers: 'Max Servers',
      maxCommands: 'Max Commands',
      maxCustomRoles: 'Max Custom Roles',
      maxVoiceBoosts: 'Max Voice Boosts',
      maxAnalyticsDays: 'Analytics History',
      apiRequestsPerHour: 'API Requests/Hour'
    };

    return limitNames[limit] || limit.replace(/([A-Z])/g, ' $1').trim();
  }

  /**
   * Format limit value for display
   * @param {string} limit - Limit name
   * @param {number|string} value - Limit value
   * @returns {string} Formatted value
   */
  formatLimitValue(limit, value) {
    if (value === 0 || value === 'unlimited') {
      return 'Unlimited';
    }

    if (limit.includes('Days')) {
      return `${value} days`;
    }

    return value.toString();
  }

  /**
   * Create custom tier
   * @param {object} tierData - Tier configuration
   */
  async createCustomTier(tierData) {
    try {
      // Validate tier data
      if (!tierData.id || !tierData.name || !tierData.price) {
        throw new Error('Missing required tier fields');
      }

      // Set default values
      const tier = {
        id: tierData.id,
        name: tierData.name,
        description: tierData.description || 'Custom membership tier',
        price: tierData.price,
        currency: tierData.currency || 'USD',
        billingCycle: tierData.billingCycle || 'monthly',
        features: tierData.features || {},
        limits: tierData.limits || {},
        color: tierData.color || 0x95a5a6,
        icon: tierData.icon || '⭐',
        position: tierData.position || 999,
        custom: true
      };

      this.tiers.set(tier.id, tier);

      // Save to database
      const jsonStore = getService('jsonStore');
      const customTiers = await jsonStore.read('custom_membership_tiers', {});
      customTiers[tier.id] = tier;
      await jsonStore.write('custom_membership_tiers', customTiers);

      logger.info(`Created custom tier: ${tier.id}`);

      return tier;

    } catch (error) {
      logger.error('Error creating custom tier:', error);
      throw error;
    }
  }

  /**
   * Update tier
   * @param {string} tierId - Tier ID
   * @param {object} updates - Tier updates
   */
  async updateTier(tierId, updates) {
    try {
      const tier = this.tiers.get(tierId);
      if (!tier) {
        throw new Error('Tier not found');
      }

      // Update tier
      Object.assign(tier, updates);

      // Save to database
      if (tier.custom) {
        const jsonStore = getService('jsonStore');
        const customTiers = await jsonStore.read('custom_membership_tiers', {});
        customTiers[tierId] = tier;
        await jsonStore.write('custom_membership_tiers', customTiers);
      }

      logger.info(`Updated tier: ${tierId}`);

      return tier;

    } catch (error) {
      logger.error('Error updating tier:', error);
      throw error;
    }
  }

  /**
   * Delete tier
   * @param {string} tierId - Tier ID
   */
  async deleteTier(tierId) {
    try {
      const tier = this.tiers.get(tierId);
      if (!tier) {
        throw new Error('Tier not found');
      }

      if (!tier.custom) {
        throw new Error('Cannot delete default tier');
      }

      this.tiers.delete(tierId);

      // Remove from database
      const jsonStore = getService('jsonStore');
      const customTiers = await jsonStore.read('custom_membership_tiers', {});
      delete customTiers[tierId];
      await jsonStore.write('custom_membership_tiers', customTiers);

      logger.info(`Deleted custom tier: ${tierId}`);

    } catch (error) {
      logger.error('Error deleting tier:', error);
      throw error;
    }
  }

  /**
   * Get membership statistics
   * @returns {object} Membership statistics
   */
  getStatistics() {
    const tierStats = {};
    
    // Count user memberships by tier
    for (const membership of this.userMemberships.values()) {
      if (membership.active) {
        tierStats[membership.tier] = (tierStats[membership.tier] || 0) + 1;
      }
    }

    // Count guild memberships by tier
    for (const membership of this.guildMemberships.values()) {
      if (membership.active) {
        tierStats[membership.tier + '_guild'] = (tierStats[membership.tier + '_guild'] || 0) + 1;
      }
    }

    return {
      totalTiers: this.tiers.size,
      customTiers: Array.from(this.tiers.values()).filter(t => t.custom).length,
      userMemberships: this.userMemberships.size,
      guildMemberships: this.guildMemberships.size,
      tierStats
    };
  }
}

module.exports = { MembershipService };
