/**
 * =============================================================================
 *  Command Permission Service
 *  Command permission checking and access control
 * =============================================================================
 */

"use strict";

const { PermissionsBitField } = require('discord.js');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed } = require('../shared/utils');

class CommandPermissionService {
  constructor() {
    this.permissionOverrides = new Map(); // guildId -> Map(commandName -> permissions)
    this.rolePermissions = new Map(); // guildId -> Map(roleId -> Set(commandNames))
    this.userPermissions = new Map(); // userId -> Set(commandNames)
    this.permissionCache = new Map(); // cacheKey -> permission result
    this.config = {
      enabled: true,
      cacheEnabled: true,
      cacheTimeout: 300000, // 5 minutes
      defaultPermissions: true,
      strictMode: false,
      allowDMCommands: true,
      ownerOverride: true,
      adminOverride: true
    };
  }

  /**
   * Initialize permission service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load permission overrides
      await this.loadPermissionOverrides();
      
      // Load role permissions
      await this.loadRolePermissions();
      
      // Load user permissions
      await this.loadUserPermissions();
      
      // Start cache cleanup
      this.startCacheCleanup();
      
      logger.info('Command permission service initialized');
    } catch (error) {
      logger.error('Failed to initialize command permission service:', error);
      throw error;
    }
  }

  /**
   * Load permission configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('permission_config', {
        enabled: true,
        cacheEnabled: true,
        cacheTimeout: 300000,
        defaultPermissions: true,
        strictMode: false,
        allowDMCommands: true,
        ownerOverride: true,
        adminOverride: true,
        ownerIds: [], // Discord user IDs of bot owners
        adminRoles: ['Administrator', 'Admin', 'Moderator'],
        modRoles: ['Moderator', 'Mod'],
        premiumRoles: ['Premium', 'VIP', 'Pro']
      });

      this.config = { ...this.config, ...config };
      logger.debug('Permission configuration loaded');
    } catch (error) {
      logger.error('Error loading permission configuration:', error);
    }
  }

  /**
   * Load permission overrides
   */
  async loadPermissionOverrides() {
    try {
      const jsonStore = getService('jsonStore');
      const overrides = await jsonStore.read('command_permission_overrides', {});
      
      for (const [guildId, guildOverrides] of Object.entries(overrides)) {
        this.permissionOverrides.set(guildId, new Map(Object.entries(guildOverrides)));
      }
      
      logger.debug(`Loaded permission overrides for ${this.permissionOverrides.size} guilds`);
    } catch (error) {
      logger.error('Error loading permission overrides:', error);
    }
  }

  /**
   * Load role permissions
   */
  async loadRolePermissions() {
    try {
      const jsonStore = getService('jsonStore');
      const rolePerms = await jsonStore.read('role_command_permissions', {});
      
      for (const [guildId, guildRolePerms] of Object.entries(rolePerms)) {
        const roleMap = new Map();
        for (const [roleId, commands] of Object.entries(guildRolePerms)) {
          roleMap.set(roleId, new Set(commands));
        }
        this.rolePermissions.set(guildId, roleMap);
      }
      
      logger.debug(`Loaded role permissions for ${this.rolePermissions.size} guilds`);
    } catch (error) {
      logger.error('Error loading role permissions:', error);
    }
  }

  /**
   * Load user permissions
   */
  async loadUserPermissions() {
    try {
      const jsonStore = getService('jsonStore');
      const userPerms = await jsonStore.read('user_command_permissions', {});
      
      for (const [userId, commands] of Object.entries(userPerms)) {
        this.userPermissions.set(userId, new Set(commands));
      }
      
      logger.debug(`Loaded user permissions for ${this.userPermissions.size} users`);
    } catch (error) {
      logger.error('Error loading user permissions:', error);
    }
  }

  /**
   * Check command permissions
   * @param {object} command - Command data
   * @param {object} context - Command context
   * @returns {object} Permission check result
   */
  async checkPermissions(command, context) {
    try {
      if (!this.config.enabled) {
        return { allowed: true };
      }

      const userId = context.user?.id || context.author?.id;
      const guildId = context.guild?.id;
      const member = context.member;

      // Check cache
      if (this.config.cacheEnabled) {
        const cacheKey = this.getCacheKey(command.name, userId, guildId);
        const cached = this.permissionCache.get(cacheKey);
        
        if (cached && Date.now() - cached.timestamp < this.config.cacheTimeout) {
          return cached.result;
        }
      }

      // Perform permission check
      const result = await this.performPermissionCheck(command, context, userId, guildId, member);

      // Cache result
      if (this.config.cacheEnabled) {
        const cacheKey = this.getCacheKey(command.name, userId, guildId);
        this.permissionCache.set(cacheKey, {
          result,
          timestamp: Date.now()
        });
      }

      return result;

    } catch (error) {
      logger.error('Error checking permissions:', error);
      return { allowed: false, message: 'Permission check failed' };
    }
  }

  /**
   * Perform actual permission check
   * @param {object} command - Command data
   * @param {object} context - Command context
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {GuildMember} member - Guild member
   * @returns {object} Permission check result
   */
  async performPermissionCheck(command, context, userId, guildId, member) {
    // Owner override
    if (this.config.ownerOverride && this.isOwner(userId)) {
      return { allowed: true };
    }

    // DM permissions
    if (!guildId) {
      if (!this.config.allowDMCommands && command.guildOnly) {
        return { allowed: false, message: 'This command can only be used in a server.' };
      }
      return { allowed: true };
    }

    // Guild-only check
    if (command.guildOnly && !guildId) {
      return { allowed: false, message: 'This command can only be used in a server.' };
    }

    // Owner-only command
    if (command.ownerOnly && !this.isOwner(userId)) {
      return { allowed: false, message: 'This command can only be used by the bot owner.' };
    }

    // Admin-only command
    if (command.adminOnly && !this.isAdmin(member)) {
      return { allowed: false, message: 'This command can only be used by server administrators.' };
    }

    // Mod-only command
    if (command.modOnly && !this.isMod(member)) {
      return { allowed: false, message: 'This command can only be used by server moderators.' };
    }

    // Premium command check
    if (command.premium) {
      const premiumService = getService('premiumService');
      const isPremium = premiumService.isUserPremium(userId) || premiumService.isGuildPremium(guildId);
      
      if (!isPremium) {
        return { allowed: false, message: 'This command requires a premium subscription.' };
      }
    }

    // Check permission overrides
    const overrideResult = this.checkPermissionOverrides(command.name, guildId, userId);
    if (overrideResult !== null) {
      return overrideResult;
    }

    // Check role permissions
    const roleResult = this.checkRolePermissions(command.name, guildId, member);
    if (roleResult !== null) {
      return roleResult;
    }

    // Check user permissions
    const userResult = this.checkUserPermissions(command.name, userId);
    if (userResult !== null) {
      return userResult;
    }

    // Check Discord permissions
    const discordResult = this.checkDiscordPermissions(command, member);
    if (discordResult !== null) {
      return discordResult;
    }

    // Default allow
    return { allowed: true };
  }

  /**
   * Check if user is bot owner
   * @param {string} userId - User ID
   * @returns {boolean} True if owner
   */
  isOwner(userId) {
    return this.config.ownerIds.includes(userId);
  }

  /**
   * Check if member is admin
   * @param {GuildMember} member - Guild member
   * @returns {boolean} True if admin
   */
  isAdmin(member) {
    if (!member) return false;

    // Check Discord admin permission
    if (member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return true;
    }

    // Check admin override
    if (this.config.adminOverride && member.permissions.has(PermissionsBitField.Flags.ManageGuild)) {
      return true;
    }

    // Check admin roles
    return this.hasRole(member, this.config.adminRoles);
  }

  /**
   * Check if member is moderator
   * @param {GuildMember} member - Guild member
   * @returns {boolean} True if moderator
   */
  isMod(member) {
    if (!member) return false;

    // Admins are also mods
    if (this.isAdmin(member)) {
      return true;
    }

    // Check mod roles
    return this.hasRole(member, this.config.modRoles);
  }

  /**
   * Check if member has any of the specified roles
   * @param {GuildMember} member - Guild member
   * @param {Array} roleNames - Array of role names
   * @returns {boolean} True if has role
   */
  hasRole(member, roleNames) {
    if (!member || !roleNames || roleNames.length === 0) {
      return false;
    }

    for (const roleName of roleNames) {
      const role = member.guild.roles.cache.find(r => r.name === roleName);
      if (role && member.roles.cache.has(role.id)) {
        return true;
      }
    }

    return false;
  }

  /**
   * Check permission overrides
   * @param {string} commandName - Command name
   * @param {string} guildId - Guild ID
   * @param {string} userId - User ID
   * @returns {object|null} Override result or null
   */
  checkPermissionOverrides(commandName, guildId, userId) {
    try {
      const guildOverrides = this.permissionOverrides.get(guildId);
      if (!guildOverrides) {
        return null;
      }

      const commandOverrides = guildOverrides.get(commandName);
      if (!commandOverrides) {
        return null;
      }

      // Check user-specific override
      if (commandOverrides.users && commandOverrides.users[userId]) {
        const override = commandOverrides.users[userId];
        return {
          allowed: override.allowed,
          message: override.message
        };
      }

      // Check role-specific override
      if (commandOverrides.roles && member) {
        for (const roleId of member.roles.cache.keys()) {
          const roleOverride = commandOverrides.roles[roleId];
          if (roleOverride) {
            return {
              allowed: roleOverride.allowed,
              message: roleOverride.message
            };
          }
        }
      }

      // Check default override
      if (commandOverrides.default !== undefined) {
        return {
          allowed: commandOverrides.default.allowed,
          message: commandOverrides.default.message
        };
      }

      return null;

    } catch (error) {
      logger.error('Error checking permission overrides:', error);
      return null;
    }
  }

  /**
   * Check role permissions
   * @param {string} commandName - Command name
   * @param {string} guildId - Guild ID
   * @param {GuildMember} member - Guild member
   * @returns {object|null} Role result or null
   */
  checkRolePermissions(commandName, guildId, member) {
    try {
      if (!member) {
        return null;
      }

      const guildRolePerms = this.rolePermissions.get(guildId);
      if (!guildRolePerms) {
        return null;
      }

      // Check if any role has permission for this command
      for (const [roleId, commands] of guildRolePerms.entries()) {
        if (member.roles.cache.has(roleId) && commands.has(commandName)) {
          return { allowed: true };
        }
      }

      // Check if command is restricted to specific roles
      const restrictedRoles = this.getRestrictedRoles(commandName, guildId);
      if (restrictedRoles.length > 0) {
        const hasRestrictedRole = restrictedRoles.some(roleId => member.roles.cache.has(roleId));
        if (!hasRestrictedRole) {
          return { allowed: false, message: 'This command is restricted to specific roles.' };
        }
      }

      return null;

    } catch (error) {
      logger.error('Error checking role permissions:', error);
      return null;
    }
  }

  /**
   * Check user permissions
   * @param {string} commandName - Command name
   * @param {string} userId - User ID
   * @returns {object|null} User result or null
   */
  checkUserPermissions(commandName, userId) {
    try {
      const userPerms = this.userPermissions.get(userId);
      if (!userPerms) {
        return null;
      }

      if (userPerms.has(commandName)) {
        return { allowed: true };
      }

      return null;

    } catch (error) {
      logger.error('Error checking user permissions:', error);
      return null;
    }
  }

  /**
   * Check Discord permissions
   * @param {object} command - Command data
   * @param {GuildMember} member - Guild member
   * @returns {object|null} Discord result or null
   */
  checkDiscordPermissions(command, member) {
    try {
      if (!member || !command.permissions || command.permissions.length === 0) {
        return null;
      }

      const missingPermissions = [];
      
      for (const permission of command.permissions) {
        if (!member.permissions.has(permission)) {
          missingPermissions.push(permission);
        }
      }

      if (missingPermissions.length > 0) {
        return {
          allowed: false,
          message: `You need the following permissions: ${missingPermissions.join(', ')}`
        };
      }

      return { allowed: true };

    } catch (error) {
      logger.error('Error checking Discord permissions:', error);
      return null;
    }
  }

  /**
   * Get restricted roles for command
   * @param {string} commandName - Command name
   * @param {string} guildId - Guild ID
   * @returns {Array} Array of role IDs
   */
  getRestrictedRoles(commandName, guildId) {
    // This would be implemented based on stored restrictions
    // For now, return empty array
    return [];
  }

  /**
   * Get cache key
   * @param {string} commandName - Command name
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {string} Cache key
   */
  getCacheKey(commandName, userId, guildId) {
    return `${commandName}:${userId}:${guildId || 'dm'}`;
  }

  /**
   * Set permission override
   * @param {string} guildId - Guild ID
   * @param {string} commandName - Command name
   * @param {object} override - Override configuration
   */
  async setPermissionOverride(guildId, commandName, override) {
    try {
      if (!this.permissionOverrides.has(guildId)) {
        this.permissionOverrides.set(guildId, new Map());
      }

      this.permissionOverrides.get(guildId).set(commandName, override);
      await this.savePermissionOverrides();

      logger.info(`Set permission override for ${commandName} in guild ${guildId}`);

    } catch (error) {
      logger.error('Error setting permission override:', error);
    }
  }

  /**
   * Remove permission override
   * @param {string} guildId - Guild ID
   * @param {string} commandName - Command name
   */
  async removePermissionOverride(guildId, commandName) {
    try {
      const guildOverrides = this.permissionOverrides.get(guildId);
      if (guildOverrides) {
        guildOverrides.delete(commandName);
        await this.savePermissionOverrides();
      }

      logger.info(`Removed permission override for ${commandName} in guild ${guildId}`);

    } catch (error) {
      logger.error('Error removing permission override:', error);
    }
  }

  /**
   * Grant role command permission
   * @param {string} guildId - Guild ID
   * @param {string} roleId - Role ID
   * @param {string} commandName - Command name
   */
  async grantRolePermission(guildId, roleId, commandName) {
    try {
      if (!this.rolePermissions.has(guildId)) {
        this.rolePermissions.set(guildId, new Map());
      }

      const guildRolePerms = this.rolePermissions.get(guildId);
      if (!guildRolePerms.has(roleId)) {
        guildRolePerms.set(roleId, new Set());
      }

      guildRolePerms.get(roleId).add(commandName);
      await this.saveRolePermissions();

      logger.info(`Granted role ${roleId} permission for ${commandName} in guild ${guildId}`);

    } catch (error) {
      logger.error('Error granting role permission:', error);
    }
  }

  /**
   * Revoke role command permission
   * @param {string} guildId - Guild ID
   * @param {string} roleId - Role ID
   * @param {string} commandName - Command name
   */
  async revokeRolePermission(guildId, roleId, commandName) {
    try {
      const guildRolePerms = this.rolePermissions.get(guildId);
      if (guildRolePerms) {
        const rolePerms = guildRolePerms.get(roleId);
        if (rolePerms) {
          rolePerms.delete(commandName);
          await this.saveRolePermissions();
        }
      }

      logger.info(`Revoked role ${roleId} permission for ${commandName} in guild ${guildId}`);

    } catch (error) {
      logger.error('Error revoking role permission:', error);
    }
  }

  /**
   * Grant user command permission
   * @param {string} userId - User ID
   * @param {string} commandName - Command name
   */
  async grantUserPermission(userId, commandName) {
    try {
      if (!this.userPermissions.has(userId)) {
        this.userPermissions.set(userId, new Set());
      }

      this.userPermissions.get(userId).add(commandName);
      await this.saveUserPermissions();

      logger.info(`Granted user ${userId} permission for ${commandName}`);

    } catch (error) {
      logger.error('Error granting user permission:', error);
    }
  }

  /**
   * Revoke user command permission
   * @param {string} userId - User ID
   * @param {string} commandName - Command name
   */
  async revokeUserPermission(userId, commandName) {
    try {
      const userPerms = this.userPermissions.get(userId);
      if (userPerms) {
        userPerms.delete(commandName);
        await this.saveUserPermissions();
      }

      logger.info(`Revoked user ${userId} permission for ${commandName}`);

    } catch (error) {
      logger.error('Error revoking user permission:', error);
    }
  }

  /**
   * Start cache cleanup interval
   */
  startCacheCleanup() {
    // Clean up expired cache entries every 5 minutes
    setInterval(() => {
      this.cleanupCache();
    }, 300000);
  }

  /**
   * Clean up expired cache entries
   */
  cleanupCache() {
    try {
      const now = Date.now();
      const expiredKeys = [];

      for (const [key, cached] of this.permissionCache.entries()) {
        if (now - cached.timestamp > this.config.cacheTimeout) {
          expiredKeys.push(key);
        }
      }

      for (const key of expiredKeys) {
        this.permissionCache.delete(key);
      }

      if (expiredKeys.length > 0) {
        logger.debug(`Cleaned up ${expiredKeys.length} expired permission cache entries`);
      }

    } catch (error) {
      logger.error('Error cleaning up permission cache:', error);
    }
  }

  /**
   * Save permission overrides to database
   */
  async savePermissionOverrides() {
    try {
      const jsonStore = getService('jsonStore');
      const overridesData = {};
      
      for (const [guildId, guildOverrides] of this.permissionOverrides.entries()) {
        overridesData[guildId] = Object.fromEntries(guildOverrides);
      }
      
      await jsonStore.write('command_permission_overrides', overridesData);
    } catch (error) {
      logger.error('Error saving permission overrides:', error);
    }
  }

  /**
   * Save role permissions to database
   */
  async saveRolePermissions() {
    try {
      const jsonStore = getService('jsonStore');
      const rolePermsData = {};
      
      for (const [guildId, guildRolePerms] of this.rolePermissions.entries()) {
        rolePermsData[guildId] = {};
        for (const [roleId, commands] of guildRolePerms.entries()) {
          rolePermsData[guildId][roleId] = Array.from(commands);
        }
      }
      
      await jsonStore.write('role_command_permissions', rolePermsData);
    } catch (error) {
      logger.error('Error saving role permissions:', error);
    }
  }

  /**
   * Save user permissions to database
   */
  async saveUserPermissions() {
    try {
      const jsonStore = getService('jsonStore');
      const userPermsData = {};
      
      for (const [userId, commands] of this.userPermissions.entries()) {
        userPermsData[userId] = Array.from(commands);
      }
      
      await jsonStore.write('user_command_permissions', userPermsData);
    } catch (error) {
      logger.error('Error saving user permissions:', error);
    }
  }

  /**
   * Get permission service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      permissionOverrides: this.permissionOverrides.size,
      rolePermissions: this.rolePermissions.size,
      userPermissions: this.userPermissions.size,
      cacheSize: this.permissionCache.size,
      config: this.config
    };
  }
}

module.exports = { CommandPermissionService };
