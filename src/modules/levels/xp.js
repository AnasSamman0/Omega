/**
 * =============================================================================
 *  XP Service
 *  Handles XP calculation, cooldowns, and XP sources
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { TIME } = require('../../shared/constants');

class XPService {
  constructor() {
    this.cooldowns = new Map(); // userId -> cooldown end time
    this.messageMultipliers = new Map(); // channelId -> multiplier
    this.roleMultipliers = new Map(); // roleId -> multiplier
    this.config = {
      messageXP: { min: 5, max: 15 },
      voiceXPPerMinute: 1,
      cooldownSeconds: 60,
      baseMultiplier: 1.0
    };
  }

  /**
   * Initialize XP service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load multipliers
      await this.loadMultipliers();
      
      logger.info('XP service initialized');
    } catch (error) {
      logger.error('Failed to initialize XP service:', error);
      throw error;
    }
  }

  /**
   * Load XP configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('xp_config', {
        messageXP: { min: 5, max: 15 },
        voiceXPPerMinute: 1,
        cooldownSeconds: 60,
        baseMultiplier: 1.0,
        maxMessageLength: 2000,
        minMessageLength: 5,
        xpDecay: {
          enabled: false,
          days: 30,
          percentage: 0.1
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('XP configuration loaded');
    } catch (error) {
      logger.error('Error loading XP configuration:', error);
    }
  }

  /**
   * Load XP multipliers
   */
  async loadMultipliers() {
    try {
      const jsonStore = getService('jsonStore');
      const multipliers = await jsonStore.read('xp_multipliers', {
        channels: {},
        roles: {}
      });

      this.messageMultipliers = new Map(Object.entries(multipliers.channels || {}));
      this.roleMultipliers = new Map(Object.entries(multipliers.roles || {}));

      logger.debug('XP multipliers loaded');
    } catch (error) {
      logger.error('Error loading XP multipliers:', error);
    }
  }

  /**
   * Calculate XP for a message
   * @param {Message} message - Discord message
   * @returns {object} XP calculation result
   */
  async calculateMessageXP(message) {
    try {
      // Check cooldown
      if (this.isOnCooldown(message.author.id)) {
        return { xp: 0, reason: 'cooldown' };
      }

      // Validate message
      const validation = this.validateMessage(message);
      if (!validation.valid) {
        return { xp: 0, reason: validation.reason };
      }

      // Calculate base XP
      let xp = this.calculateBaseXP(message);

      // Apply multipliers
      xp = this.applyMultipliers(message, xp);

      // Apply cooldown
      this.setCooldown(message.author.id);

      return {
        xp,
        baseXP: xp / this.getTotalMultiplier(message),
        multipliers: this.getAppliedMultipliers(message),
        reason: 'message'
      };

    } catch (error) {
      logger.error('Error calculating message XP:', error);
      return { xp: 0, reason: 'error' };
    }
  }

  /**
   * Validate message for XP eligibility
   * @param {Message} message - Discord message
   * @returns {object} Validation result
   */
  validateMessage(message) {
    // Check message length
    if (message.content.length < this.config.minMessageLength) {
      return { valid: false, reason: 'message_too_short' };
    }

    if (message.content.length > this.config.maxMessageLength) {
      return { valid: false, reason: 'message_too_long' };
    }

    // Check if user is a bot
    if (message.author.bot) {
      return { valid: false, reason: 'bot_message' };
    }

    // Check if message is in a guild
    if (!message.guild) {
      return { valid: false, reason: 'dm_message' };
    }

    // Check for spam patterns
    if (this.isSpam(message)) {
      return { valid: false, reason: 'spam_detected' };
    }

    return { valid: true };
  }

  /**
   * Check if message appears to be spam
   * @param {Message} message - Discord message
   * @returns {boolean} True if spam
   */
  isSpam(message) {
    const content = message.content.toLowerCase();
    
    // Check for repeated characters
    if (/(.)\1{4,}/.test(content)) {
      return true;
    }

    // Check for excessive caps
    const capsRatio = (content.match(/[A-Z]/g) || []).length / content.length;
    if (capsRatio > 0.7 && content.length > 10) {
      return true;
    }

    // Check for repeated words
    const words = content.split(/\s+/);
    const uniqueWords = new Set(words);
    if (words.length > 5 && uniqueWords.size < words.length * 0.3) {
      return true;
    }

    return false;
  }

  /**
   * Calculate base XP for message
   * @param {Message} message - Discord message
   * @returns {number} Base XP amount
   */
  calculateBaseXP(message) {
    const { min, max } = this.config.messageXP;
    
    // Base XP based on message length and quality
    let baseXP = min;
    
    // Add XP for message length
    const lengthBonus = Math.min(
      (message.content.length - this.config.minMessageLength) / 100,
      max - min
    );
    baseXP += lengthBonus;

    // Add XP for message quality (longer, well-structured messages)
    const qualityBonus = this.calculateQualityBonus(message);
    baseXP += qualityBonus;

    // Random variation to prevent XP farming
    const variation = (Math.random() - 0.5) * 2;
    baseXP += variation;

    return Math.max(min, Math.min(max, Math.round(baseXP)));
  }

  /**
   * Calculate quality bonus for message
   * @param {Message} message - Discord message
   * @returns {number} Quality bonus
   */
  calculateQualityBonus(message) {
    let bonus = 0;
    const content = message.content;

    // Bonus for punctuation
    if (/[.!?]$/.test(content.trim())) {
      bonus += 1;
    }

    // Bonus for proper capitalization
    if (/^[A-Z]/.test(content) && content.length > 10) {
      bonus += 0.5;
    }

    // Bonus for paragraphs (multiple sentences)
    const sentences = content.split(/[.!?]+/).filter(s => s.trim().length > 0);
    if (sentences.length > 2) {
      bonus += 1;
    }

    // Bonus for attachments
    if (message.attachments.size > 0) {
      bonus += 0.5;
    }

    // Bonus for embeds
    if (message.embeds.length > 0) {
      bonus += 0.5;
    }

    return bonus;
  }

  /**
   * Apply multipliers to XP
   * @param {Message} message - Discord message
   * @param {number} baseXP - Base XP amount
   * @returns {number} Multiplied XP
   */
  applyMultipliers(message, baseXP) {
    const multiplier = this.getTotalMultiplier(message);
    return Math.round(baseXP * multiplier);
  }

  /**
   * Get total multiplier for message
   * @param {Message} message - Discord message
   * @returns {number} Total multiplier
   */
  getTotalMultiplier(message) {
    let totalMultiplier = this.config.baseMultiplier;

    // Channel multipliers
    const channelMultiplier = this.messageMultipliers.get(message.channel.id) || 1.0;
    totalMultiplier *= channelMultiplier;

    // Role multipliers
    const roleMultiplier = this.getRoleMultiplier(message.member);
    totalMultiplier *= roleMultiplier;

    return totalMultiplier;
  }

  /**
   * Get role multiplier for member
   * @param {GuildMember} member - Guild member
   * @returns {number} Role multiplier
   */
  getRoleMultiplier(member) {
    if (!member) return 1.0;

    let highestMultiplier = 1.0;

    for (const roleId of member.roles.cache.keys()) {
      const multiplier = this.roleMultipliers.get(roleId);
      if (multiplier && multiplier > highestMultiplier) {
        highestMultiplier = multiplier;
      }
    }

    return highestMultiplier;
  }

  /**
   * Get applied multipliers for message
   * @param {Message} message - Discord message
   * @returns {object} Applied multipliers
   */
  getAppliedMultipliers(message) {
    return {
      base: this.config.baseMultiplier,
      channel: this.messageMultipliers.get(message.channel.id) || 1.0,
      role: this.getRoleMultiplier(message.member),
      total: this.getTotalMultiplier(message)
    };
  }

  /**
   * Calculate XP for voice activity
   * @param {string} userId - User ID
   * @param {number} minutes - Minutes in voice
   * @param {string} channelId - Channel ID
   * @returns {object} Voice XP result
   */
  calculateVoiceXP(userId, minutes, channelId) {
    try {
      const baseXP = minutes * this.config.voiceXPPerMinute;
      
      // Apply channel multiplier
      const channelMultiplier = this.messageMultipliers.get(channelId) || 1.0;
      const totalXP = Math.round(baseXP * channelMultiplier);

      return {
        xp: totalXP,
        baseXP,
        multipliers: {
          base: this.config.baseMultiplier,
          channel: channelMultiplier,
          total: channelMultiplier
        },
        minutes,
        reason: 'voice'
      };

    } catch (error) {
      logger.error('Error calculating voice XP:', error);
      return { xp: 0, reason: 'error' };
    }
  }

  /**
   * Check if user is on cooldown
   * @param {string} userId - User ID
   * @returns {boolean} True if on cooldown
   */
  isOnCooldown(userId) {
    const cooldownEnd = this.cooldowns.get(userId);
    return cooldownEnd && Date.now() < cooldownEnd;
  }

  /**
   * Set cooldown for user
   * @param {string} userId - User ID
   */
  setCooldown(userId) {
    const cooldownEnd = Date.now() + (this.config.cooldownSeconds * 1000);
    this.cooldowns.set(userId, cooldownEnd);
  }

  /**
   * Clear cooldown for user
   * @param {string} userId - User ID
   */
  clearCooldown(userId) {
    this.cooldowns.delete(userId);
  }

  /**
   * Set channel multiplier
   * @param {string} channelId - Channel ID
   * @param {number} multiplier - Multiplier value
   */
  async setChannelMultiplier(channelId, multiplier) {
    try {
      this.messageMultipliers.set(channelId, multiplier);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const multipliers = await jsonStore.read('xp_multipliers', { channels: {}, roles: {} });
      multipliers.channels[channelId] = multiplier;
      await jsonStore.write('xp_multipliers', multipliers);

      logger.info(`Set XP multiplier for channel ${channelId}: ${multiplier}`);
    } catch (error) {
      logger.error('Error setting channel multiplier:', error);
    }
  }

  /**
   * Set role multiplier
   * @param {string} roleId - Role ID
   * @param {number} multiplier - Multiplier value
   */
  async setRoleMultiplier(roleId, multiplier) {
    try {
      this.roleMultipliers.set(roleId, multiplier);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const multipliers = await jsonStore.read('xp_multipliers', { channels: {}, roles: {} });
      multipliers.roles[roleId] = multiplier;
      await jsonStore.write('xp_multipliers', multipliers);

      logger.info(`Set XP multiplier for role ${roleId}: ${multiplier}`);
    } catch (error) {
      logger.error('Error setting role multiplier:', error);
    }
  }

  /**
   * Remove channel multiplier
   * @param {string} channelId - Channel ID
   */
  async removeChannelMultiplier(channelId) {
    try {
      this.messageMultipliers.delete(channelId);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const multipliers = await jsonStore.read('xp_multipliers', { channels: {}, roles: {} });
      delete multipliers.channels[channelId];
      await jsonStore.write('xp_multipliers', multipliers);

      logger.info(`Removed XP multiplier for channel ${channelId}`);
    } catch (error) {
      logger.error('Error removing channel multiplier:', error);
    }
  }

  /**
   * Remove role multiplier
   * @param {string} roleId - Role ID
   */
  async removeRoleMultiplier(roleId) {
    try {
      this.roleMultipliers.delete(roleId);
      
      // Save to database
      const jsonStore = getService('jsonStore');
      const multipliers = await jsonStore.read('xp_multipliers', { channels: {}, roles: {} });
      delete multipliers.roles[roleId];
      await jsonStore.write('xp_multipliers', multipliers);

      logger.info(`Removed XP multiplier for role ${roleId}`);
    } catch (error) {
      logger.error('Error removing role multiplier:', error);
    }
  }

  /**
   * Get XP statistics
   * @returns {object} XP statistics
   */
  getStatistics() {
    return {
      activeCooldowns: this.cooldowns.size,
      channelMultipliers: this.messageMultipliers.size,
      roleMultipliers: this.roleMultipliers.size,
      config: this.config
    };
  }

  /**
   * Cleanup expired cooldowns
   */
  cleanupCooldowns() {
    const now = Date.now();
    const expiredCooldowns = [];

    for (const [userId, cooldownEnd] of this.cooldowns.entries()) {
      if (now > cooldownEnd) {
        expiredCooldowns.push(userId);
      }
    }

    for (const userId of expiredCooldowns) {
      this.cooldowns.delete(userId);
    }

    if (expiredCooldowns.length > 0) {
      logger.debug(`Cleaned up ${expiredCooldowns.length} expired XP cooldowns`);
    }
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    setInterval(() => {
      this.cleanupCooldowns();
    }, 60000); // Clean up every minute
  }
}

module.exports = { XPService };
