/**
 * =============================================================================
 *  Permission Management Service
 *  Handles Discord permissions, role hierarchy, and access control
 * =============================================================================
 */

"use strict";

const { PermissionsBitField } = require('discord.js');
const { logger } = require('../../shared/logger');

class PermissionService {
  constructor() {
    this.permissionCache = new Map();
    this.roleCache = new Map();
    this.cacheTimeout = 300000; // 5 minutes
    this.initialized = false;
  }

  /**
   * Initialize permission service
   */
  async initialize() {
    try {
      this.initialized = true;
      logger.info('Permission service initialized');
    } catch (error) {
      logger.error('Failed to initialize permission service:', error);
      throw error;
    }
  }

  /**
   * Check if a user has moderator permissions
   * @param {GuildMember} member - Discord guild member
   * @param {Guild} guild - Discord guild
   * @returns {boolean} True if user is moderator
   */
  async isModerator(member, guild) {
    const cacheKey = `${guild.id}:${member.id}:moderator`;
    
    // Check cache first
    if (this.permissionCache.has(cacheKey)) {
      const cached = this.permissionCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.value;
      }
    }

    let isMod = false;

    // Check if user is server owner
    if (member.id === guild.ownerId) {
      isMod = true;
    }

    // Check for administrator permission
    if (!isMod && member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      isMod = true;
    }

    // Check for manage guild permission
    if (!isMod && member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      isMod = true;
    }

    // Check for manage channels permission
    if (!isMod && member.permissions.has(PermissionsBitField.Flags.ManageChannels)) {
      isMod = true;
    }

    // Check for kick members permission
    if (!isMod && member.permissions.has(PermissionsBitField.Flags.KickMembers)) {
      isMod = true;
    }

    // Check for ban members permission
    if (!isMod && member.permissions.has(PermissionsBitField.Flags.BanMembers)) {
      isMod = true;
    }

    // Cache result
    this.permissionCache.set(cacheKey, {
      value: isMod,
      timestamp: Date.now()
    });

    return isMod;
  }

  /**
   * Check if a user has administrator permissions
   * @param {GuildMember} member - Discord guild member
   * @param {Guild} guild - Discord guild
   * @returns {boolean} True if user is administrator
   */
  async isAdministrator(member, guild) {
    const cacheKey = `${guild.id}:${member.id}:administrator`;
    
    // Check cache first
    if (this.permissionCache.has(cacheKey)) {
      const cached = this.permissionCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.value;
      }
    }

    let isAdmin = false;

    // Check if user is server owner
    if (member.id === guild.ownerId) {
      isAdmin = true;
    }

    // Check for administrator permission
    if (!isAdmin && member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      isAdmin = true;
    }

    // Cache result
    this.permissionCache.set(cacheKey, {
      value: isAdmin,
      timestamp: Date.now()
    });

    return isAdmin;
  }

  /**
   * Check if a user has specific permission
   * @param {GuildMember} member - Discord guild member
   * @param {Guild} guild - Discord guild
   * @param {string|bigint} permission - Permission to check
   * @returns {boolean} True if user has permission
   */
  async hasPermission(member, guild, permission) {
    const cacheKey = `${guild.id}:${member.id}:${permission}`;
    
    // Check cache first
    if (this.permissionCache.has(cacheKey)) {
      const cached = this.permissionCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.value;
      }
    }

    let hasPermission = false;

    // Server owner has all permissions
    if (member.id === guild.ownerId) {
      hasPermission = true;
    }

    // Check administrator permission (grants all permissions)
    if (!hasPermission && member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      hasPermission = true;
    }

    // Check specific permission
    if (!hasPermission && member.permissions.has(permission)) {
      hasPermission = true;
    }

    // Cache result
    this.permissionCache.set(cacheKey, {
      value: hasPermission,
      timestamp: Date.now()
    });

    return hasPermission;
  }

  /**
   * Get user's role hierarchy level
   * @param {GuildMember} member - Discord guild member
   * @param {Guild} guild - Discord guild
   * @returns {number} Role hierarchy level (higher = more powerful)
   */
  async getRoleHierarchy(member, guild) {
    const cacheKey = `${guild.id}:${member.id}:hierarchy`;
    
    // Check cache first
    if (this.roleCache.has(cacheKey)) {
      const cached = this.roleCache.get(cacheKey);
      if (Date.now() - cached.timestamp < this.cacheTimeout) {
        return cached.value;
      }
    }

    let hierarchy = 0;

    // Server owner has highest hierarchy
    if (member.id === guild.ownerId) {
      hierarchy = 1000;
    } else {
      // Calculate based on highest role position
      const highestRole = member.roles.cache.reduce((highest, role) => 
        role.position > highest.position ? role : highest, { position: 0 }
      );
      
      hierarchy = highestRole.position;
    }

    // Cache result
    this.roleCache.set(cacheKey, {
      value: hierarchy,
      timestamp: Date.now()
    });

    return hierarchy;
  }

  /**
   * Check if user can interact with target user
   * @param {GuildMember} member - User performing action
   * @param {GuildMember} target - Target user
   * @param {Guild} guild - Discord guild
   * @returns {boolean} True if user can interact with target
   */
  async canInteractWith(member, target, guild) {
    // User can always interact with themselves
    if (member.id === target.id) return true;

    // Server owner can interact with anyone
    if (member.id === guild.ownerId) return true;

    // Cannot interact with server owner (unless you are the owner)
    if (target.id === guild.ownerId) return false;

    // Check role hierarchy
    const memberHierarchy = await this.getRoleHierarchy(member, guild);
    const targetHierarchy = await this.getRoleHierarchy(target, guild);

    return memberHierarchy > targetHierarchy;
  }

  /**
   * Clear permission cache for a user
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   */
  clearUserCache(userId, guildId) {
    const keysToDelete = [];
    
    for (const [key] of this.permissionCache.entries()) {
      if (key.startsWith(`${guildId}:${userId}:`)) {
        keysToDelete.push(key);
      }
    }
    
    for (const key of keysToDelete) {
      this.permissionCache.delete(key);
    }
  }

  /**
   * Clear all permission cache
   */
  clearAllCache() {
    this.permissionCache.clear();
    this.roleCache.clear();
  }

  /**
   * Clean up expired cache entries
   */
  cleanupCache() {
    const now = Date.now();
    let cleaned = 0;

    // Clean permission cache
    for (const [key, cached] of this.permissionCache.entries()) {
      if (now - cached.timestamp > this.cacheTimeout) {
        this.permissionCache.delete(key);
        cleaned++;
      }
    }

    // Clean role cache
    for (const [key, cached] of this.roleCache.entries()) {
      if (now - cached.timestamp > this.cacheTimeout) {
        this.roleCache.delete(key);
        cleaned++;
      }
    }

    if (cleaned > 0) {
      logger.debug(`Cleaned up ${cleaned} expired permission cache entries`);
    }
  }

  /**
   * Get permission service statistics
   * @returns {object} Service statistics
   */
  getStats() {
    return {
      permissionCacheSize: this.permissionCache.size,
      roleCacheSize: this.roleCache.size,
      cacheTimeout: this.cacheTimeout,
      initialized: this.initialized
    };
  }

  /**
   * Destroy permission service
   */
  destroy() {
    this.clearAllCache();
    this.initialized = false;
    logger.info('Permission service destroyed');
  }
}

module.exports = { PermissionService };
