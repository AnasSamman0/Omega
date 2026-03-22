/**
 * =============================================================================
 *  Features Service
 *  Premium features management and exclusive content
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { buildEmbed, formatTimestamp } = require('../../shared/utils');

class FeaturesService {
  constructor() {
    this.features = new Map(); // featureId -> feature data
    this.userAccess = new Map(); // userId -> Set of accessible features
    this.guildAccess = new Map(); // guildId -> Set of accessible features
    this.featureUsage = new Map(); // featureId -> usage statistics
  }

  /**
   * Initialize features service
   */
  async initialize() {
    try {
      // Load default features
      this.loadDefaultFeatures();
      
      // Load custom features
      await this.loadCustomFeatures();
      
      // Load user access
      await this.loadUserAccess();
      
      // Load guild access
      await this.loadGuildAccess();
      
      // Load usage statistics
      await this.loadUsageStatistics();
      
      logger.info('Features service initialized');
    } catch (error) {
      logger.error('Failed to initialize features service:', error);
      throw error;
    }
  }

  /**
   * Load default premium features
   */
  loadDefaultFeatures() {
    const defaultFeatures = {
      advanced_analytics: {
        id: 'advanced_analytics',
        name: 'Advanced Analytics',
        description: 'Detailed server analytics with custom reports and insights',
        category: 'analytics',
        tier: 'premium',
        type: 'toggle',
        enabled: true,
        icon: '📈',
        color: 0x3498db,
        usage: {
          count: 0,
          lastUsed: null
        },
        config: {
          realTimeUpdates: true,
          customReports: true,
          dataExport: true,
          retentionDays: 365
        }
      },
      custom_commands: {
        id: 'custom_commands',
        name: 'Custom Commands',
        description: 'Create and manage custom bot commands for your server',
        category: 'customization',
        tier: 'premium',
        type: 'limited',
        enabled: true,
        icon: '⚙️',
        color: 0x9b59b6,
        usage: {
          count: 0,
          lastUsed: null,
          limit: 50
        },
        config: {
          maxCommands: 50,
          allowAliases: true,
          allowCooldowns: true,
          allowPermissions: true
        }
      },
      priority_support: {
        id: 'priority_support',
        name: 'Priority Support',
        description: 'Get priority support with faster response times',
        category: 'support',
        tier: 'basic',
        type: 'passive',
        enabled: true,
        icon: '🎯',
        color: 0xe74c3c,
        usage: {
          count: 0,
          lastUsed: null
        },
        config: {
          responseTime: '2 hours',
          directContact: true,
          priorityQueue: true
        }
      },
      exclusive_emojis: {
        id: 'exclusive_emojis',
        name: 'Exclusive Emojis',
        description: 'Access to premium-only emoji packs and custom emojis',
        category: 'customization',
        tier: 'basic',
        type: 'content',
        enabled: true,
        icon: '😄',
        color: 0xf39c12,
        usage: {
          count: 0,
          lastUsed: null
        },
        config: {
          emojiPacks: ['premium_pack_1', 'premium_pack_2'],
          customUploads: 10,
          animatedSupport: true
        }
      },
      voice_boost: {
        id: 'voice_boost',
        name: 'Voice Boost',
        description: 'Enhanced voice quality and bitrate for your server',
        category: 'voice',
        tier: 'premium',
        type: 'toggle',
        enabled: true,
        icon: '🔊',
        color: 0x2ecc71,
        usage: {
          count: 0,
          lastUsed: null
        },
        config: {
          bitrateMultiplier: 2,
          quality: 'high',
          autoOptimization: true
        }
      },
      increased_limits: {
        id: 'increased_limits',
        name: 'Increased Limits',
        description: 'Higher limits for various bot features and storage',
        category: 'utility',
        tier: 'basic',
        type: 'passive',
        enabled: true,
        icon: '📏',
        color: 0x34495e,
        usage: {
          count: 0,
          lastUsed: null
        },
        config: {
          maxServers: 10,
          maxChannels: 100,
          maxRoles: 250,
          maxMembers: 10000,
          storageGB: 10
        }
      },
      custom_roles: {
        id: 'custom_roles',
        name: 'Custom Roles',
        description: 'Create and manage custom premium roles with special permissions',
        category: 'customization',
        tier: 'premium',
        type: 'limited',
        enabled: true,
        icon: '👑',
        color: 0x9b59b6,
        usage: {
          count: 0,
          lastUsed: null,
          limit: 25
        },
        config: {
          maxRoles: 25,
          customPermissions: true,
          roleHierarchy: true,
          roleIcons: true
        }
      },
      premium_badges: {
        id: 'premium_badges',
        name: 'Premium Badges',
        description: 'Exclusive badges and profile customizations',
        category: 'social',
        tier: 'basic',
        type: 'content',
        enabled: true,
        icon: '🏅',
        color: 0xf1c40f,
        usage: {
          count: 0,
          lastUsed: null
        },
        config: {
          badgeTypes: ['supporter', 'vip', 'founder'],
          customColors: true,
          profileFrames: true
        }
      },
      api_access: {
        id: 'api_access',
        name: 'API Access',
        description: 'Access to bot API for custom integrations',
        category: 'developer',
        tier: 'premium',
        type: 'limited',
        enabled: true,
        icon: '🔌',
        color: 0x2c3e50,
        usage: {
          count: 0,
          lastUsed: null,
          limit: 1000
        },
        config: {
          requestsPerHour: 1000,
          endpoints: ['analytics', 'moderation', 'users'],
          webhooks: true,
          documentation: true
        }
      },
      white_label: {
        id: 'white_label',
        name: 'White Label',
        description: 'Custom bot branding and white-label options',
        category: 'branding',
        tier: 'pro',
        type: 'toggle',
        enabled: true,
        icon: '🏷️',
        color: 0x34495e,
        usage: {
          count: 0,
          lastUsed: null
        },
        config: {
          customBotName: true,
          customAvatar: true,
          customInvite: true,
          customDomain: true
        }
      }
    };

    for (const [id, feature] of Object.entries(defaultFeatures)) {
      this.features.set(id, feature);
    }

    logger.debug(`Loaded ${this.features.size} default premium features`);
  }

  /**
   * Load custom features
   */
  async loadCustomFeatures() {
    try {
      const jsonStore = getService('jsonStore');
      const customFeatures = await jsonStore.read('custom_premium_features', {});
      
      for (const [id, feature] of Object.entries(customFeatures)) {
        this.features.set(id, feature);
      }
      
      logger.debug(`Loaded ${Object.keys(customFeatures).length} custom premium features`);
    } catch (error) {
      logger.error('Error loading custom features:', error);
    }
  }

  /**
   * Load user access permissions
   */
  async loadUserAccess() {
    try {
      const jsonStore = getService('jsonStore');
      const userAccess = await jsonStore.read('user_feature_access', {});
      
      for (const [userId, features] of Object.entries(userAccess)) {
        this.userAccess.set(userId, new Set(features));
      }
      
      logger.debug(`Loaded feature access for ${this.userAccess.size} users`);
    } catch (error) {
      logger.error('Error loading user access:', error);
    }
  }

  /**
   * Load guild access permissions
   */
  async loadGuildAccess() {
    try {
      const jsonStore = getService('jsonStore');
      const guildAccess = await jsonStore.read('guild_feature_access', {});
      
      for (const [guildId, features] of Object.entries(guildAccess)) {
        this.guildAccess.set(guildId, new Set(features));
      }
      
      logger.debug(`Loaded feature access for ${this.guildAccess.size} guilds`);
    } catch (error) {
      logger.error('Error loading guild access:', error);
    }
  }

  /**
   * Load usage statistics
   */
  async loadUsageStatistics() {
    try {
      const jsonStore = getService('jsonStore');
      const usageStats = await jsonStore.read('feature_usage_stats', {});
      
      for (const [featureId, stats] of Object.entries(usageStats)) {
        this.featureUsage.set(featureId, stats);
      }
      
      logger.debug(`Loaded usage statistics for ${this.featureUsage.size} features`);
    } catch (error) {
      logger.error('Error loading usage statistics:', error);
    }
  }

  /**
   * Check if user has access to feature
   * @param {string} userId - User ID
   * @param {string} featureId - Feature ID
   * @returns {boolean} True if has access
   */
  hasUserAccess(userId, featureId) {
    // Check direct user access
    const userFeatures = this.userAccess.get(userId);
    if (userFeatures && userFeatures.has(featureId)) {
      return true;
    }

    // Check premium tier access
    const premiumService = getService('premiumService');
    if (premiumService.isUserPremium(userId)) {
      const userTier = premiumService.getUserTier(userId);
      const feature = this.features.get(featureId);
      
      if (feature && feature.tier) {
        const membershipService = getService('membershipService');
        return membershipService.compareTiers(userTier, feature.tier) >= 0;
      }
    }

    return false;
  }

  /**
   * Check if guild has access to feature
   * @param {string} guildId - Guild ID
   * @param {string} featureId - Feature ID
   * @returns {boolean} True if has access
   */
  hasGuildAccess(guildId, featureId) {
    // Check direct guild access
    const guildFeatures = this.guildAccess.get(guildId);
    if (guildFeatures && guildFeatures.has(featureId)) {
      return true;
    }

    // Check premium tier access
    const premiumService = getService('premiumService');
    if (premiumService.isGuildPremium(guildId)) {
      const guildTier = premiumService.getGuildTier(guildId);
      const feature = this.features.get(featureId);
      
      if (feature && feature.tier) {
        const membershipService = getService('membershipService');
        return membershipService.compareTiers(guildTier, feature.tier) >= 0;
      }
    }

    return false;
  }

  /**
   * Grant user access to feature
   * @param {string} userId - User ID
   * @param {string} featureId - Feature ID
   */
  async grantUserAccess(userId, featureId) {
    try {
      if (!this.userAccess.has(userId)) {
        this.userAccess.set(userId, new Set());
      }
      
      this.userAccess.get(userId).add(featureId);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const userAccess = await jsonStore.read('user_feature_access', {});
      
      if (!userAccess[userId]) {
        userAccess[userId] = [];
      }
      
      if (!userAccess[userId].includes(featureId)) {
        userAccess[userId].push(featureId);
        await jsonStore.write('user_feature_access', userAccess);
      }

      logger.info(`Granted user ${userId} access to feature ${featureId}`);

    } catch (error) {
      logger.error('Error granting user access:', error);
    }
  }

  /**
   * Grant guild access to feature
   * @param {string} guildId - Guild ID
   * @param {string} featureId - Feature ID
   */
  async grantGuildAccess(guildId, featureId) {
    try {
      if (!this.guildAccess.has(guildId)) {
        this.guildAccess.set(guildId, new Set());
      }
      
      this.guildAccess.get(guildId).add(featureId);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const guildAccess = await jsonStore.read('guild_feature_access', {});
      
      if (!guildAccess[guildId]) {
        guildAccess[guildId] = [];
      }
      
      if (!guildAccess[guildId].includes(featureId)) {
        guildAccess[guildId].push(featureId);
        await jsonStore.write('guild_feature_access', guildAccess);
      }

      logger.info(`Granted guild ${guildId} access to feature ${featureId}`);

    } catch (error) {
      logger.error('Error granting guild access:', error);
    }
  }

  /**
   * Revoke user access to feature
   * @param {string} userId - User ID
   * @param {string} featureId - Feature ID
   */
  async revokeUserAccess(userId, featureId) {
    try {
      const userFeatures = this.userAccess.get(userId);
      if (userFeatures) {
        userFeatures.delete(featureId);
        
        // Save to database
        const jsonStore = getService('jsonStore');
        const userAccess = await jsonStore.read('user_feature_access', {});
        
        if (userAccess[userId]) {
          userAccess[userId] = userAccess[userId].filter(id => id !== featureId);
          await jsonStore.write('user_feature_access', userAccess);
        }
      }

      logger.info(`Revoked user ${userId} access to feature ${featureId}`);

    } catch (error) {
      logger.error('Error revoking user access:', error);
    }
  }

  /**
   * Revoke guild access to feature
   * @param {string} guildId - Guild ID
   * @param {string} featureId - Feature ID
   */
  async revokeGuildAccess(guildId, featureId) {
    try {
      const guildFeatures = this.guildAccess.get(guildId);
      if (guildFeatures) {
        guildFeatures.delete(featureId);
        
        // Save to database
        const jsonStore = getService('jsonStore');
        const guildAccess = await jsonStore.read('guild_feature_access', {});
        
        if (guildAccess[guildId]) {
          guildAccess[guildId] = guildAccess[guildId].filter(id => id !== featureId);
          await jsonStore.write('guild_feature_access', guildAccess);
        }
      }

      logger.info(`Revoked guild ${guildId} access to feature ${featureId}`);

    } catch (error) {
      logger.error('Error revoking guild access:', error);
    }
  }

  /**
   * Use feature
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} featureId - Feature ID
   * @param {object} metadata - Usage metadata
   * @returns {object} Usage result
   */
  async useFeature(userId, guildId, featureId, metadata = {}) {
    try {
      // Check access
      const hasAccess = this.hasUserAccess(userId, featureId) || this.hasGuildAccess(guildId, featureId);
      if (!hasAccess) {
        return { success: false, reason: 'no_access' };
      }

      const feature = this.features.get(featureId);
      if (!feature) {
        return { success: false, reason: 'feature_not_found' };
      }

      // Check limits
      if (feature.type === 'limited' && feature.usage.limit) {
        const currentUsage = this.getFeatureUsage(featureId, userId);
        if (currentUsage >= feature.usage.limit) {
          return { success: false, reason: 'limit_exceeded', limit: feature.usage.limit };
        }
      }

      // Update usage statistics
      await this.updateFeatureUsage(featureId, userId, metadata);

      // Execute feature action
      const result = await this.executeFeatureAction(feature, userId, guildId, metadata);

      return { success: true, result };

    } catch (error) {
      logger.error('Error using feature:', error);
      return { success: false, reason: 'error', error: error.message };
    }
  }

  /**
   * Execute feature action
   * @param {object} feature - Feature configuration
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {object} metadata - Usage metadata
   * @returns {object} Action result
   */
  async executeFeatureAction(feature, userId, guildId, metadata) {
    switch (feature.id) {
      case 'advanced_analytics':
        return await this.executeAdvancedAnalytics(userId, guildId, metadata);
      case 'custom_commands':
        return await this.executeCustomCommands(userId, guildId, metadata);
      case 'exclusive_emojis':
        return await this.executeExclusiveEmojis(userId, guildId, metadata);
      case 'voice_boost':
        return await this.executeVoiceBoost(userId, guildId, metadata);
      case 'custom_roles':
        return await this.executeCustomRoles(userId, guildId, metadata);
      case 'premium_badges':
        return await this.executePremiumBadges(userId, guildId, metadata);
      case 'api_access':
        return await this.executeApiAccess(userId, guildId, metadata);
      case 'white_label':
        return await this.executeWhiteLabel(userId, guildId, metadata);
      default:
        return { message: 'Feature executed successfully' };
    }
  }

  /**
   * Execute advanced analytics feature
   */
  async executeAdvancedAnalytics(userId, guildId, metadata) {
    const analyticsService = getService('analyticsService');
    const report = analyticsService.generateDetailedReport(guildId, metadata.timeRange || 'month');
    
    return {
      type: 'analytics_report',
      data: report,
      message: 'Advanced analytics report generated'
    };
  }

  /**
   * Execute custom commands feature
   */
  async executeCustomCommands(userId, guildId, metadata) {
    // This would integrate with a custom command system
    return {
      type: 'custom_command',
      data: { commandName: metadata.commandName, action: metadata.action },
      message: 'Custom command executed'
    };
  }

  /**
   * Execute exclusive emojis feature
   */
  async executeExclusiveEmojis(userId, guildId, metadata) {
    // This would integrate with an emoji system
    return {
      type: 'emoji_pack',
      data: { packName: metadata.packName, emojis: [] },
      message: 'Exclusive emoji pack accessed'
    };
  }

  /**
   * Execute voice boost feature
   */
  async executeVoiceBoost(userId, guildId, metadata) {
    // This would integrate with voice channel management
    return {
      type: 'voice_boost',
      data: { channelId: metadata.channelId, boostLevel: metadata.boostLevel },
      message: 'Voice boost applied'
    };
  }

  /**
   * Execute custom roles feature
   */
  async executeCustomRoles(userId, guildId, metadata) {
    // This would integrate with role management
    return {
      type: 'custom_role',
      data: { roleName: metadata.roleName, permissions: metadata.permissions },
      message: 'Custom role created'
    };
  }

  /**
   * Execute premium badges feature
   */
  async executePremiumBadges(userId, guildId, metadata) {
    // This would integrate with a badge system
    return {
      type: 'premium_badge',
      data: { badgeType: metadata.badgeType, color: metadata.color },
      message: 'Premium badge equipped'
    };
  }

  /**
   * Execute API access feature
   */
  async executeApiAccess(userId, guildId, metadata) {
    // This would generate API keys or tokens
    return {
      type: 'api_access',
      data: { apiKey: 'generated_key', endpoints: metadata.endpoints },
      message: 'API access granted'
    };
  }

  /**
   * Execute white label feature
   */
  async executeWhiteLabel(userId, guildId, metadata) {
    // This would integrate with bot customization
    return {
      type: 'white_label',
      data: { branding: metadata.branding, customization: metadata.customization },
      message: 'White label customization applied'
    };
  }

  /**
   * Update feature usage statistics
   * @param {string} featureId - Feature ID
   * @param {string} userId - User ID
   * @param {object} metadata - Usage metadata
   */
  async updateFeatureUsage(featureId, userId, metadata) {
    try {
      if (!this.featureUsage.has(featureId)) {
        this.featureUsage.set(featureId, {
          totalUses: 0,
          userUses: new Map(),
          lastUsed: null
        });
      }

      const usage = this.featureUsage.get(featureId);
      usage.totalUses++;
      usage.lastUsed = Date.now();
      
      // Track user-specific usage
      const userUses = usage.userUses.get(userId) || 0;
      usage.userUses.set(userId, userUses + 1);

      // Update feature usage count
      const feature = this.features.get(featureId);
      if (feature && feature.usage) {
        feature.usage.count++;
        feature.usage.lastUsed = Date.now();
      }

      // Save to database
      await this.saveUsageStatistics();

    } catch (error) {
      logger.error('Error updating feature usage:', error);
    }
  }

  /**
   * Get feature usage statistics
   * @param {string} featureId - Feature ID
   * @param {string} userId - User ID (optional)
   * @returns {number} Usage count
   */
  getFeatureUsage(featureId, userId = null) {
    const usage = this.featureUsage.get(featureId);
    if (!usage) return 0;

    if (userId) {
      return usage.userUses.get(userId) || 0;
    }

    return usage.totalUses;
  }

  /**
   * Get user's accessible features
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {Array} Array of accessible features
   */
  getUserAccessibleFeatures(userId, guildId) {
    const accessibleFeatures = [];

    for (const [featureId, feature] of this.features.entries()) {
      if (this.hasUserAccess(userId, featureId) || this.hasGuildAccess(guildId, featureId)) {
        accessibleFeatures.push({
          ...feature,
          accessible: true,
          usage: this.getFeatureUsage(featureId, userId)
        });
      }
    }

    return accessibleFeatures.sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Get features by category
   * @param {string} category - Feature category
   * @returns {Array} Array of features
   */
  getFeaturesByCategory(category) {
    return Array.from(this.features.values())
      .filter(feature => feature.category === category)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Get features by tier
   * @param {string} tier - Premium tier
   * @returns {Array} Array of features
   */
  getFeaturesByTier(tier) {
    return Array.from(this.features.values())
      .filter(feature => feature.tier === tier)
      .sort((a, b) => a.name.localeCompare(b.name));
  }

  /**
   * Create feature embed
   * @param {object} feature - Feature configuration
   * @param {boolean} showUsage - Show usage statistics
   * @returns {EmbedBuilder} Discord embed
   */
  createFeatureEmbed(feature, showUsage = false) {
    const fields = [
      {
        name: `${feature.icon} ${feature.name}`,
        value: feature.description,
        inline: false
      },
      {
        name: '📊 Category',
        value: feature.category.charAt(0).toUpperCase() + feature.category.slice(1),
        inline: true
      },
      {
        name: '🏆 Required Tier',
        value: feature.tier.charAt(0).toUpperCase() + feature.tier.slice(1),
        inline: true
      },
      {
        name: '⚙️ Type',
        value: feature.type.charAt(0).toUpperCase() + feature.type.slice(1),
        inline: true
      }
    ];

    if (feature.type === 'limited' && feature.usage.limit) {
      fields.push({
        name: '📏 Usage Limit',
        value: `${feature.usage.count}/${feature.usage.limit}`,
        inline: true
      });
    }

    if (showUsage && feature.usage.lastUsed) {
      fields.push({
        name: '🕐 Last Used',
        value: formatTimestamp(feature.usage.lastUsed, 'short'),
        inline: true
      });
    }

    return buildEmbed({
      type: 'info',
      title: `${feature.icon} ${feature.name}`,
      description: feature.description,
      fields,
      color: feature.color,
      timestamp: true
    });
  }

  /**
   * Create features list embed
   * @param {Array} features - Array of features
   * @param {string} title - Embed title
   * @returns {EmbedBuilder} Discord embed
   */
  createFeaturesListEmbed(features, title = 'Premium Features') {
    const featuresByCategory = {};
    
    for (const feature of features) {
      if (!featuresByCategory[feature.category]) {
        featuresByCategory[feature.category] = [];
      }
      featuresByCategory[feature.category].push(feature);
    }

    const fields = [];
    for (const [category, categoryFeatures] of Object.entries(featuresByCategory)) {
      const featureList = categoryFeatures
        .map(f => `${f.enabled ? '✅' : '❌'} ${f.icon} ${f.name}`)
        .join('\n');
      
      fields.push({
        name: category.charAt(0).toUpperCase() + category.slice(1),
        value: featureList,
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title,
      fields,
      timestamp: true
    });
  }

  /**
   * Save usage statistics to database
   */
  async saveUsageStatistics() {
    try {
      const jsonStore = getService('jsonStore');
      const usageStats = {};
      
      for (const [featureId, usage] of this.featureUsage.entries()) {
        usageStats[featureId] = {
          totalUses: usage.totalUses,
          userUses: Array.from(usage.userUses.entries()),
          lastUsed: usage.lastUsed
        };
      }
      
      await jsonStore.write('feature_usage_stats', usageStats);
    } catch (error) {
      logger.error('Error saving usage statistics:', error);
    }
  }

  /**
   * Get features statistics
   * @returns {object} Features statistics
   */
  getStatistics() {
    const totalUsage = Array.from(this.featureUsage.values())
      .reduce((sum, usage) => sum + usage.totalUses, 0);

    return {
      totalFeatures: this.features.size,
      userAccess: this.userAccess.size,
      guildAccess: this.guildAccess.size,
      totalUsage,
      mostUsed: Array.from(this.featureUsage.entries())
        .sort((a, b) => b[1].totalUses - a[1].totalUses)
        .slice(0, 5)
        .map(([id, usage]) => ({ id, uses: usage.totalUses }))
    };
  }
}

module.exports = { FeaturesService };
