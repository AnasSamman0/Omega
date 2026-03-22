/**
 * =============================================================================
 *  Profile Manager
 *  Advanced user profiles with stats, achievements, customization, and social features
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class ProfileManager {
  constructor() {
    this.profiles = new Map(); // userId -> profile data
    this.templates = new Map(); // templateId -> profile template
    this.customizations = new Map(); // userId -> customization data
    this.views = new Map(); // userId -> view statistics
    this.config = {
      enabled: true,
      publicProfiles: true,
      customBadges: true,
      profileViews: true,
      maxBadges: 20,
      maxCustomFields: 10,
      viewCooldown: 5000 // 5 seconds
    };
  }

  /**
   * Initialize profile manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load profiles
      await this.loadProfiles();
      
      // Load templates
      await this.loadTemplates();
      
      // Load customizations
      await this.loadCustomizations();
      
      // Load views
      await this.loadViews();
      
      // Setup default templates
      this.setupDefaultTemplates();
      
      // Setup cleanup intervals
      this.setupCleanupIntervals();
      
      logger.info('Profile manager initialized');
    } catch (error) {
      logger.error('Failed to initialize profile manager:', error);
      throw error;
    }
  }

  /**
   * Load profile manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('profile_manager_config', {
        enabled: true,
        publicProfiles: true,
        customBadges: true,
        profileViews: true,
        maxBadges: 20,
        maxCustomFields: 10,
        viewCooldown: 5000,
        features: {
          profiles: true,
          customization: true,
          statistics: true,
          achievements: true,
          views: true,
          badges: true,
          titles: true
        },
        privacy: {
          defaultPublic: true,
          allowPrivate: true,
          showStats: true,
          showAchievements: true,
          showActivity: true
        },
        customization: {
          themes: true,
          layouts: true,
          colors: true,
          fonts: true,
          backgrounds: true,
          customCSS: true
        },
        statistics: {
          trackViews: true,
          trackInteractions: true,
          trackActivity: true,
          trackEngagement: true,
          calculateRankings: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Profile manager configuration loaded');
    } catch (error) {
      logger.error('Error loading profile manager configuration:', error);
    }
  }

  /**
   * Load profiles
   */
  async loadProfiles() {
    try {
      const jsonStore = getService('jsonStore');
      const profiles = await jsonStore.read('user_profiles', {});
      
      for (const [userId, profileData] of Object.entries(profiles)) {
        this.profiles.set(userId, profileData);
      }
      
      logger.debug(`Loaded ${this.profiles.size} user profiles`);
    } catch (error) {
      logger.error('Error loading profiles:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('profile_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} profile templates`);
    } catch (error) {
      logger.error('Error loading templates:', error);
    }
  }

  /**
   * Load customizations
   */
  async loadCustomizations() {
    try {
      const jsonStore = getService('jsonStore');
      const customizations = await jsonStore.read('profile_customizations', {});
      
      for (const [userId, customizationData] of Object.entries(customizations)) {
        this.customizations.set(userId, customizationData);
      }
      
      logger.debug(`Loaded customizations for ${this.customizations.size} users`);
    } catch (error) {
      logger.error('Error loading customizations:', error);
    }
  }

  /**
   * Load views
   */
  async loadViews() {
    try {
      const jsonStore = getService('jsonStore');
      const views = await jsonStore.read('profile_views', {});
      
      for (const [userId, viewData] of Object.entries(views)) {
        this.views.set(userId, viewData);
      }
      
      logger.debug(`Loaded view statistics for ${this.views.size} users`);
    } catch (error) {
      logger.error('Error loading views:', error);
    }
  }

  /**
   * Setup default templates
   */
  setupDefaultTemplates() {
    // Default profile template
    this.addTemplate('default', {
      name: 'Default Profile',
      description: 'Standard profile layout',
      layout: {
        header: ['avatar', 'username', 'title', 'status'],
        main: ['bio', 'stats', 'achievements', 'badges'],
        sidebar: ['level', 'rank', 'reputation', 'join_date'],
        footer: ['social_links', 'recent_activity']
      },
      fields: {
        avatar: { type: 'image', required: true, label: 'Avatar' },
        username: { type: 'text', required: true, label: 'Username' },
        title: { type: 'text', required: false, label: 'Title' },
        status: { type: 'select', options: ['online', 'idle', 'dnd', 'offline'], label: 'Status' },
        bio: { type: 'textarea', maxLength: 500, label: 'Bio' },
        stats: { type: 'stats', label: 'Statistics' },
        achievements: { type: 'list', label: 'Achievements' },
        badges: { type: 'badges', label: 'Badges' },
        level: { type: 'number', label: 'Level' },
        rank: { type: 'text', label: 'Rank' },
        reputation: { type: 'number', label: 'Reputation' },
        join_date: { type: 'date', label: 'Join Date' },
        social_links: { type: 'links', label: 'Social Links' },
        recent_activity: { type: 'activity', label: 'Recent Activity' }
      },
      styling: {
        theme: 'default',
        colors: ['#7289da', '#99aab5', '#ffffff'],
        fonts: ['Arial', 'sans-serif'],
        layout: 'grid'
      },
      created: Date.now,
      active: true
    });

    // Gaming profile template
    this.addTemplate('gaming', {
      name: 'Gaming Profile',
      description: 'Profile optimized for gaming communities',
      layout: {
        header: ['avatar', 'username', 'gaming_status', 'favorite_game'],
        main: ['gaming_stats', 'achievements', 'badges', 'game_history'],
        sidebar: ['level', 'rank', 'reputation', 'playtime'],
        footer: ['favorite_games', 'recent_achievements']
      },
      fields: {
        avatar: { type: 'image', required: true, label: 'Avatar' },
        username: { type: 'text', required: true, label: 'Username' },
        gaming_status: { type: 'select', options: ['playing', 'online', 'afk', 'offline'], label: 'Gaming Status' },
        favorite_game: { type: 'text', label: 'Favorite Game' },
        gaming_stats: { type: 'gaming_stats', label: 'Gaming Stats' },
        achievements: { type: 'list', label: 'Achievements' },
        badges: { type: 'badges', label: 'Badges' },
        level: { type: 'number', label: 'Level' },
        rank: { type: 'text', label: 'Rank' },
        reputation: { type: 'number', label: 'Reputation' },
        playtime: { type: 'duration', label: 'Playtime' },
        favorite_games: { type: 'list', label: 'Favorite Games' },
        recent_achievements: { type: 'list', label: 'Recent Achievements' }
      },
      styling: {
        theme: 'gaming',
        colors: ['#ff6b6b', '#4ecdc4', '#45b7d1'],
        fonts: ['Roboto', 'sans-serif'],
        layout: 'card'
      },
      created: Date.now,
      active: true
    });

    // Professional profile template
    this.addTemplate('professional', {
      name: 'Professional Profile',
      description: 'Profile for professional and business communities',
      layout: {
        header: ['avatar', 'username', 'title', 'status'],
        main: ['bio', 'skills', 'experience', 'projects'],
        sidebar: ['level', 'rank', 'reputation', 'certifications'],
        footer: ['social_links', 'contact_info']
      },
      fields: {
        avatar: { type: 'image', required: true, label: 'Avatar' },
        username: { type: 'text', required: true, label: 'Username' },
        title: { type: 'text', required: false, label: 'Professional Title' },
        status: { type: 'select', options: ['available', 'busy', 'away', 'offline'], label: 'Status' },
        bio: { type: 'textarea', maxLength: 1000, label: 'Professional Bio' },
        skills: { type: 'tags', label: 'Skills' },
        experience: { type: 'list', label: 'Experience' },
        projects: { type: 'list', label: 'Projects' },
        level: { type: 'number', label: 'Level' },
        rank: { type: 'text', label: 'Rank' },
        reputation: { type: 'number', label: 'Reputation' },
        certifications: { type: 'list', label: 'Certifications' },
        social_links: { type: 'links', label: 'Professional Links' },
        contact_info: { type: 'contact', label: 'Contact Information' }
      },
      styling: {
        theme: 'professional',
        colors: ['#2c3e50', '#3498db', '#ecf0f1'],
        fonts: ['Lato', 'sans-serif'],
        layout: 'formal'
      },
      created: Date.now,
      active: true
    });

    logger.debug('Setup default profile templates');
  }

  /**
   * Setup cleanup intervals
   */
  setupCleanupIntervals() {
    // Clean up old view data
    setInterval(() => {
      this.cleanupOldViews();
    }, 3600000); // Every hour

    // Update profile statistics
    setInterval(() => {
      this.updateProfileStatistics();
    }, 300000); // Every 5 minutes
  }

  /**
   * Add profile template
   * @param {string} templateId - Template ID
   * @param {object} template - Template data
   */
  addTemplate(templateId, template) {
    try {
      const templateData = {
        id: templateId,
        name: template.name,
        description: template.description,
        layout: template.layout || {},
        fields: template.fields || {},
        styling: template.styling || {},
        created: template.created || Date.now,
        active: template.active !== false
      };

      this.templates.set(templateId, templateData);
      logger.info(`Added profile template: ${templateId}`);

    } catch (error) {
      logger.error('Error adding profile template:', error);
    }
  }

  /**
   * Create or update user profile
   * @param {string} userId - User ID
   * @param {object} profileData - Profile data
   * @returns {object} Creation/update result
   */
  async createOrUpdateProfile(userId, profileData) {
    try {
      const profile = this.profiles.get(userId) || {
        userId,
        created: Date.now,
        updated: Date.now,
        template: 'default',
        privacy: {
          public: this.config.privacy.defaultPublic,
          showStats: true,
          showAchievements: true,
          showActivity: true
        },
        customization: {
          theme: 'default',
          colors: [],
          fonts: [],
          layout: 'default',
          customCSS: ''
        },
        data: {},
        statistics: {
          views: 0,
          interactions: 0,
          lastViewed: null,
          lastUpdated: Date.now
        },
        badges: [],
        titles: [],
        achievements: [],
        social: {
          friends: [],
          following: [],
          followers: []
        }
      };

      // Update profile data
      Object.assign(profile.data, profileData);
      profile.updated = Date.now;

      // Validate profile data
      const validation = this.validateProfileData(profile);
      if (!validation.valid) {
        return { success: false, error: validation.errors };
      }

      this.profiles.set(userId, profile);
      await this.saveProfile(userId, profile);

      logger.info(`Created/updated profile for user ${userId}`);
      return { success: true, profile };

    } catch (error) {
      logger.error('Error creating/updating profile:', error);
      return { success: false, error: 'Failed to create/update profile' };
    }
  }

  /**
   * Validate profile data
   * @param {object} profile - Profile data
   * @returns {object} Validation result
   */
  validateProfileData(profile) {
    try {
      const template = this.templates.get(profile.template);
      if (!template) {
        return { valid: false, errors: ['Invalid template'] };
      }

      const errors = [];

      for (const [field, fieldConfig] of Object.entries(template.fields)) {
        const value = profile.data[field];

        // Check required fields
        if (fieldConfig.required && (value === undefined || value === null || value === '')) {
          errors.push(`${fieldConfig.label} is required`);
        }

        // Check field type
        if (value !== undefined && value !== null) {
          const typeError = this.validateFieldType(field, value, fieldConfig);
          if (typeError) {
            errors.push(`${fieldConfig.label}: ${typeError}`);
          }
        }
      }

      return {
        valid: errors.length === 0,
        errors
      };

    } catch (error) {
      logger.error('Error validating profile data:', error);
      return { valid: false, errors: ['Validation failed'] };
    }
  }

  /**
   * Validate field type
   * @param {string} field - Field name
   * @param {any} value - Field value
   * @param {object} fieldConfig - Field configuration
   * @returns {string|null} Error message or null
   */
  validateFieldType(field, value, fieldConfig) {
    try {
      switch (fieldConfig.type) {
        case 'text':
          if (typeof value !== 'string') return 'Must be text';
          if (fieldConfig.maxLength && value.length > fieldConfig.maxLength) {
            return `Must be ${fieldConfig.maxLength} characters or less`;
          }
          break;
        case 'textarea':
          if (typeof value !== 'string') return 'Must be text';
          if (fieldConfig.maxLength && value.length > fieldConfig.maxLength) {
            return `Must be ${fieldConfig.maxLength} characters or less`;
          }
          break;
        case 'number':
          if (typeof value !== 'number' || isNaN(value)) return 'Must be a number';
          break;
        case 'date':
          if (!(value instanceof Date) && typeof value !== 'string') return 'Must be a date';
          break;
        case 'select':
          if (!fieldConfig.options.includes(value)) return `Must be one of: ${fieldConfig.options.join(', ')}`;
          break;
        case 'image':
          if (typeof value !== 'string') return 'Must be an image URL';
          break;
        case 'links':
          if (!Array.isArray(value)) return 'Must be an array of links';
          break;
        case 'list':
          if (!Array.isArray(value)) return 'Must be an array';
          break;
        case 'tags':
          if (!Array.isArray(value)) return 'Must be an array of tags';
          break;
      }

      return null;

    } catch (error) {
      logger.error('Error validating field type:', error);
      return 'Type validation failed';
    }
  }

  /**
   * Get user profile
   * @param {string} userId - User ID
   * @param {string} viewerId - Viewer ID (for view tracking)
   * @returns {object|null} User profile
   */
  async getUserProfile(userId, viewerId = null) {
    try {
      const profile = this.profiles.get(userId);
      if (!profile) return null;

      // Check privacy settings
      if (!profile.privacy.public && viewerId !== userId) {
        return { error: 'Profile is private' };
      }

      // Track profile view
      if (viewerId && viewerId !== userId && this.config.profileViews) {
        await this.trackProfileView(userId, viewerId);
      }

      // Get customization
      const customization = this.customizations.get(userId) || profile.customization;

      // Get template
      const template = this.templates.get(profile.template);

      // Build complete profile
      const completeProfile = {
        ...profile,
        customization,
        template,
        statistics: await this.calculateProfileStatistics(userId),
        social: await this.getSocialData(userId)
      };

      return completeProfile;

    } catch (error) {
      logger.error('Error getting user profile:', error);
      return null;
    }
  }

  /**
   * Track profile view
   * @param {string} userId - Profile owner ID
   * @param {string} viewerId - Viewer ID
   */
  async trackProfileView(userId, viewerId) {
    try {
      // Check cooldown
      const cooldownKey = `${userId}:${viewerId}`;
      const lastView = this.views.get(cooldownKey);
      
      if (lastView && Date.now - lastView < this.config.viewCooldown) {
        return;
      }

      // Update profile statistics
      const profile = this.profiles.get(userId);
      if (profile) {
        profile.statistics.views++;
        profile.statistics.lastViewed = Date.now;
        await this.saveProfile(userId, profile);
      }

      // Update view tracking
      this.views.set(cooldownKey, Date.now);

    } catch (error) {
      logger.error('Error tracking profile view:', error);
    }
  }

  /**
   * Calculate profile statistics
   * @param {string} userId - User ID
   * @returns {object} Profile statistics
   */
  async calculateProfileStatistics(userId) {
    try {
      const profile = this.profiles.get(userId);
      if (!profile) return {};

      // Get game statistics
      const gameService = getService('gameService');
      const gameStats = gameService ? gameService.getStatistics(userId) : {};

      // Get economy statistics
      const economyManager = getService('economyManager');
      const economyStats = economyManager ? economyManager.getStatistics(userId) : {};

      // Get achievement statistics
      const achievementManager = getService('achievementManager');
      const achievementStats = achievementManager ? achievementManager.getAchievementStatistics(userId) : {};

      // Get activity statistics
      const activityTracker = getService('activityTracker');
      const activityStats = activityTracker ? activityTracker.getUserActivity(userId) : {};

      return {
        ...profile.statistics,
        games: gameStats,
        economy: economyStats,
        achievements: achievementStats,
        activity: activityStats,
        totalScore: this.calculateTotalScore(gameStats, achievementStats, activityStats)
      };

    } catch (error) {
      logger.error('Error calculating profile statistics:', error);
      return {};
    }
  }

  /**
   * Calculate total score
   * @param {object} gameStats - Game statistics
   * @param {object} achievementStats - Achievement statistics
   * @param {object} activityStats - Activity statistics
   * @returns {number} Total score
   */
  calculateTotalScore(gameStats, achievementStats, activityStats) {
    try {
      let score = 0;

      // Game score contribution
      if (gameStats && gameStats.totalScore) {
        score += gameStats.totalScore;
      }

      // Achievement score contribution
      if (achievementStats && achievementStats.totalPoints) {
        score += achievementStats.totalPoints * 10;
      }

      // Activity score contribution
      if (activityStats && activityStats.totalXP) {
        score += activityStats.totalXP;
      }

      return score;

    } catch (error) {
      logger.error('Error calculating total score:', error);
      return 0;
    }
  }

  /**
   * Get social data
   * @param {string} userId - User ID
   * @returns {object} Social data
   */
  async getSocialData(userId) {
    try {
      const friendManager = getService('friendManager');
      const reputationManager = getService('reputationManager');

      const friends = friendManager ? friendManager.getFriends(userId) : [];
      const reputation = reputationManager ? reputationManager.getReputation(userId) : 0;

      return {
        friends: friends,
        reputation: reputation,
        followerCount: friends.length,
        followingCount: friends.length
      };

    } catch (error) {
      logger.error('Error getting social data:', error);
      return { friends: [], reputation: 0, followerCount: 0, followingCount: 0 };
    }
  }

  /**
   * Customize profile
   * @param {string} userId - User ID
   * @param {object} customization - Customization data
   * @returns {object} Customization result
   */
  async customizeProfile(userId, customization) {
    try {
      const profile = this.profiles.get(userId);
      if (!profile) {
        return { success: false, error: 'Profile not found' };
      }

      // Update profile customization
      Object.assign(profile.customization, customization);
      profile.updated = Date.now;

      // Store customization separately
      this.customizations.set(userId, { ...profile.customization, userId });
      await this.saveCustomization(userId, this.customizations.get(userId));

      await this.saveProfile(userId, profile);

      logger.info(`Customized profile for user ${userId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error customizing profile:', error);
      return { success: false, error: 'Failed to customize profile' };
    }
  }

  /**
   * Add badge to profile
   * @param {string} userId - User ID
   * @param {object} badge - Badge data
   * @returns {object} Addition result
   */
  async addBadge(userId, badge) {
    try {
      const profile = this.profiles.get(userId);
      if (!profile) {
        return { success: false, error: 'Profile not found' };
      }

      if (profile.badges.length >= this.config.maxBadges) {
        return { success: false, error: 'Maximum badges reached' };
      }

      const badgeData = {
        id: `badge_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        name: badge.name,
        description: badge.description,
        icon: badge.icon || '🏆',
        color: badge.color || '#ffd700',
        rarity: badge.rarity || 'common',
        earnedAt: Date.now,
        source: badge.source || 'system',
        active: true
      };

      profile.badges.push(badgeData);
      profile.updated = Date.now;

      this.profiles.set(userId, profile);
      await this.saveProfile(userId, profile);

      logger.info(`Added badge to profile for user ${userId}: ${badgeData.name}`);
      return { success: true, badge: badgeData };

    } catch (error) {
      logger.error('Error adding badge:', error);
      return { success: false, error: 'Failed to add badge' };
    }
  }

  /**
   * Add title to profile
   * @param {string} userId - User ID
   * @param {object} title - Title data
   * @returns {object} Addition result
   */
  async addTitle(userId, title) {
    try {
      const profile = this.profiles.get(userId);
      if (!profile) {
        return { success: false, error: 'Profile not found' };
      }

      const titleData = {
        id: `title_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        name: title.name,
        description: title.description,
        color: title.color || '#ffffff',
        earnedAt: Date.now,
        source: title.source || 'system',
        active: false
      };

      profile.titles.push(titleData);
      profile.updated = Date.now;

      this.profiles.set(userId, profile);
      await this.saveProfile(userId, profile);

      logger.info(`Added title to profile for user ${userId}: ${titleData.name}`);
      return { success: true, title: titleData };

    } catch (error) {
      logger.error('Error adding title:', error);
      return { success: false, error: 'Failed to add title' };
    }
  }

  /**
   * Set active title
   * @param {string} userId - User ID
   * @param {string} titleId - Title ID
   * @returns {object} Setting result
   */
  async setActiveTitle(userId, titleId) {
    try {
      const profile = this.profiles.get(userId);
      if (!profile) {
        return { success: false, error: 'Profile not found' };
      }

      // Deactivate all titles
      profile.titles.forEach(title => {
        title.active = false;
      });

      // Activate selected title
      if (titleId !== 'none') {
        const title = profile.titles.find(t => t.id === titleId);
        if (title) {
          title.active = true;
          profile.data.title = title.name;
        } else {
          return { success: false, error: 'Title not found' };
        }
      } else {
        delete profile.data.title;
      }

      profile.updated = Date.now;

      this.profiles.set(userId, profile);
      await this.saveProfile(userId, profile);

      logger.info(`Set active title for user ${userId}: ${titleId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error setting active title:', error);
      return { success: false, error: 'Failed to set active title' };
    }
  }

  /**
   * Update profile privacy
   * @param {string} userId - User ID
   * @param {object} privacy - Privacy settings
   * @returns {object} Update result
   */
  async updatePrivacy(userId, privacy) {
    try {
      const profile = this.profiles.get(userId);
      if (!profile) {
        return { success: false, error: 'Profile not found' };
      }

      Object.assign(profile.privacy, privacy);
      profile.updated = Date.now;

      this.profiles.set(userId, profile);
      await this.saveProfile(userId, profile);

      logger.info(`Updated privacy settings for user ${userId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error updating privacy:', error);
      return { success: false, error: 'Failed to update privacy' };
    }
  }

  /**
   * Search profiles
   * @param {object} query - Search query
   * @returns {Array} Search results
   */
  async searchProfiles(query) {
    try {
      const results = [];

      for (const [userId, profile] of this.profiles.entries()) {
        if (!profile.privacy.public) continue;

        // Search by username
        if (profile.data.username && 
            profile.data.username.toLowerCase().includes(query.toLowerCase())) {
          results.push({
            userId,
            username: profile.data.username,
            title: profile.data.title,
            bio: profile.data.bio,
            level: profile.data.level,
            reputation: profile.social?.reputation || 0
          });
        }

        // Search by bio
        if (profile.data.bio && 
            profile.data.bio.toLowerCase().includes(query.toLowerCase())) {
          results.push({
            userId,
            username: profile.data.username,
            title: profile.data.title,
            bio: profile.data.bio,
            level: profile.data.level,
            reputation: profile.social?.reputation || 0
          });
        }
      }

      return results.slice(0, 50); // Limit results

    } catch (error) {
      logger.error('Error searching profiles:', error);
      return [];
    }
  }

  /**
   * Get profile leaderboard
   * @param {string} type - Leaderboard type
   * @param {number} limit - Result limit
   * @returns {Array} Leaderboard results
   */
  async getProfileLeaderboard(type = 'totalScore', limit = 50) {
    try {
      const profiles = Array.from(this.profiles.values())
        .filter(profile => profile.privacy.public)
        .map(profile => ({
          userId: profile.userId,
          username: profile.data.username,
          title: profile.data.title,
          level: profile.data.level,
          statistics: profile.statistics,
          totalScore: 0
        }));

      // Calculate scores for each profile
      for (const profile of profiles) {
        const stats = await this.calculateProfileStatistics(profile.userId);
        profile.totalScore = stats.totalScore || 0;
        profile[type] = stats[type] || 0;
      }

      // Sort by the specified type
      profiles.sort((a, b) => b[type] - a[type]);

      return profiles.slice(0, limit);

    } catch (error) {
      logger.error('Error getting profile leaderboard:', error);
      return [];
    }
  }

  /**
   * Clean up old views
   */
  async cleanupOldViews() {
    try {
      const cutoffTime = Date.now - (24 * 60 * 60 * 1000); // 24 hours
      let cleaned = 0;

      for (const [key, timestamp] of this.views.entries()) {
        if (timestamp < cutoffTime) {
          this.views.delete(key);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.debug(`Cleaned up ${cleaned} old profile view records`);
      }

    } catch (error) {
      logger.error('Error cleaning up old views:', error);
    }
  }

  /**
   * Update profile statistics
   */
  async updateProfileStatistics() {
    try {
      for (const [userId, profile] of this.profiles.entries()) {
        profile.statistics.lastUpdated = Date.now;
        await this.saveProfile(userId, profile);
      }

    } catch (error) {
      logger.error('Error updating profile statistics:', error);
    }
  }

  /**
   * Get templates
   * @returns {Array} Profile templates
   */
  getTemplates() {
    return Array.from(this.templates.values());
  }

  /**
   * Save profile
   */
  async saveProfile(userId, profile) {
    try {
      const jsonStore = getService('jsonStore');
      const profiles = await jsonStore.read('user_profiles', {});
      
      profiles[userId] = profile;
      await jsonStore.write('user_profiles', profiles);
    } catch (error) {
      logger.error('Error saving profile:', error);
    }
  }

  /**
   * Save customization
   */
  async saveCustomization(userId, customization) {
    try {
      const jsonStore = getService('jsonStore');
      const customizations = await jsonStore.read('profile_customizations', {});
      
      customizations[userId] = customization;
      await jsonStore.write('profile_customizations', customizations);
    } catch (error) {
      logger.error('Error saving customization:', error);
    }
  }

  /**
   * Get profile manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalProfiles = this.profiles.size;
    const publicProfiles = Array.from(this.profiles.values())
      .filter(p => p.privacy.public).length;
    const totalCustomizations = this.customizations.size;
    const totalViews = this.views.size;

    return {
      totalProfiles,
      publicProfiles,
      totalCustomizations,
      totalViews,
      totalTemplates: this.templates.size,
      averageViewsPerProfile: totalProfiles > 0 ? totalViews / totalProfiles : 0,
      config: this.config
    };
  }
}

module.exports = { ProfileManager };
