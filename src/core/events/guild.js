/**
 * =============================================================================
 *  Guild Event Handler
 *  Handles guild member events, guild updates, and server management
 * =============================================================================
 */

"use strict";

const { Events } = require('discord.js');
const { getService } = require('../services');
const { logger } = require('../../shared/logger');

class GuildEventHandler {
  constructor() {
    this.memberJoinHandlers = [];
    this.memberLeaveHandlers = [];
    this.memberUpdateHandlers = [];
    this.guildUpdateHandlers = [];
    this.roleCreateHandlers = [];
    this.roleDeleteHandlers = [];
    this.channelCreateHandlers = [];
    this.channelDeleteHandlers = [];
  }

  /**
   * Register a member join handler
   * @param {Function} handler - Handler function
   */
  registerMemberJoinHandler(handler) {
    this.memberJoinHandlers.push(handler);
    logger.debug('Registered member join handler');
  }

  /**
   * Register a member leave handler
   * @param {Function} handler - Handler function
   */
  registerMemberLeaveHandler(handler) {
    this.memberLeaveHandlers.push(handler);
    logger.debug('Registered member leave handler');
  }

  /**
   * Register a member update handler
   * @param {Function} handler - Handler function
   */
  registerMemberUpdateHandler(handler) {
    this.memberUpdateHandlers.push(handler);
    logger.debug('Registered member update handler');
  }

  /**
   * Register a guild update handler
   * @param {Function} handler - Handler function
   */
  registerGuildUpdateHandler(handler) {
    this.guildUpdateHandlers.push(handler);
    logger.debug('Registered guild update handler');
  }

  /**
   * Handle guild member add event
   * @param {GuildMember} member - Guild member
   */
  async handleMemberAdd(member) {
    try {
      logger.debug(`Member joined: ${member.user.tag} in ${member.guild.name}`);

      // Execute all member join handlers
      for (const handler of this.memberJoinHandlers) {
        await handler(member);
      }

      // Handle welcome system
      await this.handleWelcome(member);

      // Handle auto-role assignment
      await this.handleAutoRole(member);

      // Handle invite tracking
      await this.handleInviteTracking(member);

    } catch (error) {
      logger.error('Error handling member add event:', error);
    }
  }

  /**
   * Handle guild member remove event
   * @param {GuildMember} member - Guild member
   */
  async handleMemberRemove(member) {
    try {
      logger.debug(`Member left: ${member.user.tag} from ${member.guild.name}`);

      // Execute all member leave handlers
      for (const handler of this.memberLeaveHandlers) {
        await handler(member);
      }

      // Handle goodbye system
      await this.handleGoodbye(member);

      // Update invite tracking
      await this.handleInviteUpdate(member);

    } catch (error) {
      logger.error('Error handling member remove event:', error);
    }
  }

  /**
   * Handle guild member update event
   * @param {GuildMember} oldMember - Old member state
   * @param {GuildMember} newMember - New member state
   */
  async handleMemberUpdate(oldMember, newMember) {
    try {
      // Check for role changes
      if (oldMember.roles.cache.size !== newMember.roles.cache.size) {
        await this.handleRoleChange(oldMember, newMember);
      }

      // Check for nickname changes
      if (oldMember.nickname !== newMember.nickname) {
        await this.handleNicknameChange(oldMember, newMember);
      }

      // Execute all member update handlers
      for (const handler of this.memberUpdateHandlers) {
        await handler(oldMember, newMember);
      }

    } catch (error) {
      logger.error('Error handling member update event:', error);
    }
  }

  /**
   * Handle guild update event
   * @param {Guild} oldGuild - Old guild state
   * @param {Guild} newGuild - New guild state
   */
  async handleGuildUpdate(oldGuild, newGuild) {
    try {
      // Check for name changes
      if (oldGuild.name !== newGuild.name) {
        logger.info(`Guild name changed: ${oldGuild.name} → ${newGuild.name}`);
      }

      // Check for icon changes
      if (oldGuild.icon !== newGuild.icon) {
        logger.info(`Guild icon changed for: ${newGuild.name}`);
      }

      // Execute all guild update handlers
      for (const handler of this.guildUpdateHandlers) {
        await handler(oldGuild, newGuild);
      }

    } catch (error) {
      logger.error('Error handling guild update event:', error);
    }
  }

  /**
   * Handle role create event
   * @param {Role} role - Created role
   */
  async handleRoleCreate(role) {
    try {
      logger.debug(`Role created: ${role.name} in ${role.guild.name}`);

      // Execute role create handlers
      for (const handler of this.roleCreateHandlers) {
        await handler(role);
      }

    } catch (error) {
      logger.error('Error handling role create event:', error);
    }
  }

  /**
   * Handle role delete event
   * @param {Role} role - Deleted role
   */
  async handleRoleDelete(role) {
    try {
      logger.debug(`Role deleted: ${role.name} from ${role.guild.name}`);

      // Execute role delete handlers
      for (const handler of this.roleDeleteHandlers) {
        await handler(role);
      }

    } catch (error) {
      logger.error('Error handling role delete event:', error);
    }
  }

  /**
   * Handle channel create event
   * @param {Channel} channel - Created channel
   */
  async handleChannelCreate(channel) {
    try {
      logger.debug(`Channel created: ${channel.name} in ${channel.guild.name}`);

      // Execute channel create handlers
      for (const handler of this.channelCreateHandlers) {
        await handler(channel);
      }

    } catch (error) {
      logger.error('Error handling channel create event:', error);
    }
  }

  /**
   * Handle channel delete event
   * @param {Channel} channel - Deleted channel
   */
  async handleChannelDelete(channel) {
    try {
      logger.debug(`Channel deleted: ${channel.name} from ${channel.guild.name}`);

      // Execute channel delete handlers
      for (const handler of this.channelDeleteHandlers) {
        await handler(channel);
      }

    } catch (error) {
      logger.error('Error handling channel delete event:', error);
    }
  }

  /**
   * Handle welcome message
   * @param {GuildMember} member - New member
   */
  async handleWelcome(member) {
    try {
      // Get guild configuration
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read(`guild_${member.guild.id}_config`, {});

      if (config.features?.welcome?.enabled && config.features?.welcome?.channel) {
        const welcomeChannel = member.guild.channels.cache.get(config.features.welcome.channel);
        
        if (welcomeChannel && welcomeChannel.isTextBased()) {
          const message = config.features.welcome.message
            .replace('{user}', member.toString())
            .replace('{server}', member.guild.name)
            .replace('{count}', member.guild.memberCount.toString());

          await welcomeChannel.send(message);
          logger.debug(`Sent welcome message to ${member.user.tag}`);
        }
      }

    } catch (error) {
      logger.error('Error handling welcome message:', error);
    }
  }

  /**
   * Handle goodbye message
   * @param {GuildMember} member - Leaving member
   */
  async handleGoodbye(member) {
    try {
      // Get guild configuration
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read(`guild_${member.guild.id}_config`, {});

      if (config.features?.goodbye?.enabled && config.features?.goodbye?.channel) {
        const goodbyeChannel = member.guild.channels.cache.get(config.features.goodbye.channel);
        
        if (goodbyeChannel && goodbyeChannel.isTextBased()) {
          const message = config.features.goodbye.message
            .replace('{user}', member.user.tag)
            .replace('{server}', member.guild.name);

          await goodbyeChannel.send(message);
          logger.debug(`Sent goodbye message for ${member.user.tag}`);
        }
      }

    } catch (error) {
      logger.error('Error handling goodbye message:', error);
    }
  }

  /**
   * Handle auto-role assignment
   * @param {GuildMember} member - New member
   */
  async handleAutoRole(member) {
    try {
      // Get guild configuration
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read(`guild_${member.guild.id}_config`, {});

      if (config.features?.autorole?.enabled && config.features?.autorole?.roles) {
        const rolesToAdd = config.features.autorole.roles
          .map(roleId => member.guild.roles.cache.get(roleId))
          .filter(role => role);

        if (rolesToAdd.length > 0) {
          await member.roles.add(rolesToAdd, 'Auto-role assignment');
          logger.debug(`Assigned auto-roles to ${member.user.tag}: ${rolesToAdd.map(r => r.name).join(', ')}`);
        }
      }

    } catch (error) {
      logger.error('Error handling auto-role assignment:', error);
    }
  }

  /**
   * Handle role change
   * @param {GuildMember} oldMember - Old member state
   * @param {GuildMember} newMember - New member state
   */
  async handleRoleChange(oldMember, newMember) {
    try {
      const oldRoles = oldMember.roles.cache.map(r => r.id);
      const newRoles = newMember.roles.cache.map(r => r.id);

      const addedRoles = newRoles.filter(id => !oldRoles.includes(id));
      const removedRoles = oldRoles.filter(id => !newRoles.includes(id));

      if (addedRoles.length > 0) {
        const roleNames = addedRoles
          .map(id => newMember.guild.roles.cache.get(id)?.name)
          .filter(Boolean);
        logger.debug(`Roles added to ${newMember.user.tag}: ${roleNames.join(', ')}`);
      }

      if (removedRoles.length > 0) {
        const roleNames = removedRoles
          .map(id => oldMember.guild.roles.cache.get(id)?.name)
          .filter(Boolean);
        logger.debug(`Roles removed from ${newMember.user.tag}: ${roleNames.join(', ')}`);
      }

    } catch (error) {
      logger.error('Error handling role change:', error);
    }
  }

  /**
   * Handle nickname change
   * @param {GuildMember} oldMember - Old member state
   * @param {GuildMember} newMember - New member state
   */
  async handleNicknameChange(oldMember, newMember) {
    try {
      const oldNickname = oldMember.nickname || oldMember.user.username;
      const newNickname = newMember.nickname || newMember.user.username;

      if (oldNickname !== newNickname) {
        logger.debug(`Nickname changed for ${newMember.user.tag}: ${oldNickname} → ${newNickname}`);
      }

    } catch (error) {
      logger.error('Error handling nickname change:', error);
    }
  }

  /**
   * Handle invite tracking
   * @param {GuildMember} member - New member
   */
  async handleInviteTracking(member) {
    try {
      // Placeholder for invite tracking logic
      logger.debug(`Tracking invite for ${member.user.tag}`);
    } catch (error) {
      logger.error('Error handling invite tracking:', error);
    }
  }

  /**
   * Handle invite update
   * @param {GuildMember} member - Leaving member
   */
  async handleInviteUpdate(member) {
    try {
      // Placeholder for invite update logic
      logger.debug(`Updating invite tracking for ${member.user.tag}`);
    } catch (error) {
      logger.error('Error handling invite update:', error);
    }
  }

  /**
   * Get handler statistics
   * @returns {object} Statistics
   */
  getStats() {
    return {
      memberJoinHandlers: this.memberJoinHandlers.length,
      memberLeaveHandlers: this.memberLeaveHandlers.length,
      memberUpdateHandlers: this.memberUpdateHandlers.length,
      guildUpdateHandlers: this.guildUpdateHandlers.length,
      roleCreateHandlers: this.roleCreateHandlers.length,
      roleDeleteHandlers: this.roleDeleteHandlers.length,
      channelCreateHandlers: this.channelCreateHandlers.length,
      channelDeleteHandlers: this.channelDeleteHandlers.length
    };
  }
}

// Singleton instance
const guildEventHandler = new GuildEventHandler();

module.exports = { GuildEventHandler, guildEventHandler };
