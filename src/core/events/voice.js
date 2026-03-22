/**
 * =============================================================================
 *  Voice Event Handler
 *  Handles voice state updates, voice channel management, and voice XP
 * =============================================================================
 */

"use strict";

const { Events } = require('discord.js');
const { getService } = require('../services');
const { logger } = require('../../shared/logger');
const { TIME } = require('../../shared/constants');

class VoiceEventHandler {
  constructor() {
    this.voiceStateHandlers = [];
    this.voiceJoinHandlers = [];
    this.voiceLeaveHandlers = [];
    this.voiceMoveHandlers = [];
    this.voiceMuteHandlers = [];
    this.voiceSessions = new Map(); // userId -> session data
    this.xpEnabled = true;
    this.xpPerMinute = 1;
  }

  /**
   * Register a voice state handler
   * @param {Function} handler - Handler function
   */
  registerVoiceStateHandler(handler) {
    this.voiceStateHandlers.push(handler);
    logger.debug('Registered voice state handler');
  }

  /**
   * Register a voice join handler
   * @param {Function} handler - Handler function
   */
  registerVoiceJoinHandler(handler) {
    this.voiceJoinHandlers.push(handler);
    logger.debug('Registered voice join handler');
  }

  /**
   * Register a voice leave handler
   * @param {Function} handler - Handler function
   */
  registerVoiceLeaveHandler(handler) {
    this.voiceLeaveHandlers.push(handler);
    logger.debug('Registered voice leave handler');
  }

  /**
   * Register a voice move handler
   * @param {Function} handler - Handler function
   */
  registerVoiceMoveHandler(handler) {
    this.voiceMoveHandlers.push(handler);
    logger.debug('Registered voice move handler');
  }

  /**
   * Register a voice mute handler
   * @param {Function} handler - Handler function
   */
  registerVoiceMuteHandler(handler) {
    this.voiceMuteHandlers.push(handler);
    logger.debug('Registered voice mute handler');
  }

  /**
   * Handle voice state update event
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async handleVoiceStateUpdate(oldState, newState) {
    try {
      const userId = newState.member?.id || oldState.member?.id;
      if (!userId) return;

      // Determine what changed
      const changes = this.getVoiceStateChanges(oldState, newState);

      // Handle different types of changes
      if (changes.joined) {
        await this.handleVoiceJoin(oldState, newState);
      } else if (changes.left) {
        await this.handleVoiceLeave(oldState, newState);
      } else if (changes.moved) {
        await this.handleVoiceMove(oldState, newState);
      } else if (changes.muteChanged) {
        await this.handleMuteChange(oldState, newState);
      } else if (changes.deafChanged) {
        await this.handleDeafChange(oldState, newState);
      }

      // Execute all voice state handlers
      for (const handler of this.voiceStateHandlers) {
        await handler(oldState, newState);
      }

    } catch (error) {
      logger.error('Error handling voice state update:', error);
    }
  }

  /**
   * Get voice state changes
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   * @returns {object} Changes detected
   */
  getVoiceStateChanges(oldState, newState) {
    const oldChannel = oldState.channel;
    const newChannel = newState.channel;

    return {
      joined: !oldChannel && newChannel,
      left: oldChannel && !newChannel,
      moved: oldChannel && newChannel && oldChannel.id !== newChannel.id,
      muteChanged: oldState.mute !== newState.mute || oldState.selfMute !== newState.selfMute,
      deafChanged: oldState.deaf !== newState.deaf || oldState.selfDeaf !== newState.selfDeaf,
      streamChanged: oldState.streaming !== newState.streaming,
      videoChanged: oldState.selfVideo !== newState.selfVideo
    };
  }

  /**
   * Handle voice channel join
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async handleVoiceJoin(oldState, newState) {
    try {
      const member = newState.member;
      const channel = newState.channel;

      logger.debug(`${member.user.tag} joined voice channel: ${channel.name}`);

      // Start voice session for XP tracking
      if (this.xpEnabled && !this.isMutedOrDeaf(newState)) {
        this.startVoiceSession(member.id, channel.id);
      }

      // Execute voice join handlers
      for (const handler of this.voiceJoinHandlers) {
        await handler(oldState, newState);
      }

      // Handle voice channel auto-creation (if enabled)
      await this.handleVoiceChannelCreation(member, channel);

      // Handle voice zone management
      await this.handleVoiceZone(member, channel);

    } catch (error) {
      logger.error('Error handling voice join:', error);
    }
  }

  /**
   * Handle voice channel leave
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async handleVoiceLeave(oldState, newState) {
    try {
      const member = newState.member;
      const channel = oldState.channel;

      logger.debug(`${member.user.tag} left voice channel: ${channel.name}`);

      // End voice session and award XP
      if (this.xpEnabled) {
        const xpEarned = this.endVoiceSession(member.id);
        if (xpEarned > 0) {
          await this.awardVoiceXP(member, xpEarned);
        }
      }

      // Execute voice leave handlers
      for (const handler of this.voiceLeaveHandlers) {
        await handler(oldState, newState);
      }

      // Handle voice channel auto-deletion (if enabled)
      await this.handleVoiceChannelDeletion(channel);

    } catch (error) {
      logger.error('Error handling voice leave:', error);
    }
  }

  /**
   * Handle voice channel move
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async handleVoiceMove(oldState, newState) {
    try {
      const member = newState.member;
      const oldChannel = oldState.channel;
      const newChannel = newState.channel;

      logger.debug(`${member.user.tag} moved from ${oldChannel.name} to ${newChannel.name}`);

      // Update voice session
      if (this.xpEnabled) {
        this.updateVoiceSession(member.id, newChannel.id);
      }

      // Execute voice move handlers
      for (const handler of this.voiceMoveHandlers) {
        await handler(oldState, newState);
      }

      // Handle voice zone changes
      await this.handleVoiceZone(member, newChannel);

    } catch (error) {
      logger.error('Error handling voice move:', error);
    }
  }

  /**
   * Handle mute/deafen changes
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async handleMuteChange(oldState, newState) {
    try {
      const member = newState.member;
      const isMuted = this.isMutedOrDeaf(newState);

      logger.debug(`${member.user.tag} mute state changed: ${isMuted ? 'muted/deafened' : 'unmuted/undeafened'}`);

      // Pause or resume XP tracking
      if (this.xpEnabled) {
        if (isMuted) {
          this.pauseVoiceSession(member.id);
        } else {
          this.resumeVoiceSession(member.id);
        }
      }

      // Execute mute handlers
      for (const handler of this.voiceMuteHandlers) {
        await handler(oldState, newState);
      }

    } catch (error) {
      logger.error('Error handling mute change:', error);
    }
  }

  /**
   * Handle deafen change
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  async handleDeafChange(oldState, newState) {
    try {
      const member = newState.member;
      const isDeafened = this.isMutedOrDeaf(newState);

      logger.debug(`${member.user.tag} deaf state changed: ${isDeafened ? 'deafened' : 'undeafened'}`);

      // Similar to mute handling
      await this.handleMuteChange(oldState, newState);

    } catch (error) {
      logger.error('Error handling deaf change:', error);
    }
  }

  /**
   * Check if user is muted or deafened
   * @param {VoiceState} voiceState - Voice state
   * @returns {boolean} True if muted or deafened
   */
  isMutedOrDeaf(voiceState) {
    return voiceState.mute || voiceState.selfMute || voiceState.deaf || voiceState.selfDeaf;
  }

  /**
   * Start voice session for XP tracking
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   */
  startVoiceSession(userId, channelId) {
    this.voiceSessions.set(userId, {
      channelId,
      startTime: Date.now(),
      totalTime: 0,
      pausedTime: 0,
      isPaused: false,
      lastPauseTime: null
    });

    logger.debug(`Started voice session for user ${userId} in channel ${channelId}`);
  }

  /**
   * Update voice session channel
   * @param {string} userId - User ID
   * @param {string} channelId - New channel ID
   */
  updateVoiceSession(userId, channelId) {
    const session = this.voiceSessions.get(userId);
    if (session) {
      session.channelId = channelId;
      logger.debug(`Updated voice session for user ${userId} to channel ${channelId}`);
    }
  }

  /**
   * Pause voice session
   * @param {string} userId - User ID
   */
  pauseVoiceSession(userId) {
    const session = this.voiceSessions.get(userId);
    if (session && !session.isPaused) {
      session.isPaused = true;
      session.lastPauseTime = Date.now();
      logger.debug(`Paused voice session for user ${userId}`);
    }
  }

  /**
   * Resume voice session
   * @param {string} userId - User ID
   */
  resumeVoiceSession(userId) {
    const session = this.voiceSessions.get(userId);
    if (session && session.isPaused) {
      session.pausedTime += Date.now() - session.lastPauseTime;
      session.isPaused = false;
      session.lastPauseTime = null;
      logger.debug(`Resumed voice session for user ${userId}`);
    }
  }

  /**
   * End voice session and calculate XP
   * @param {string} userId - User ID
   * @returns {number} XP earned
   */
  endVoiceSession(userId) {
    const session = this.voiceSessions.get(userId);
    if (!session) return 0;

    const endTime = Date.now();
    let totalTime = endTime - session.startTime;

    // Subtract paused time
    if (session.pausedTime > 0) {
      totalTime -= session.pausedTime;
    }

    // Calculate XP (1 XP per minute)
    const xpEarned = Math.floor(totalTime / TIME.MINUTE) * this.xpPerMinute;

    // Remove session
    this.voiceSessions.delete(userId);

    logger.debug(`Ended voice session for user ${userId}. Time: ${Math.floor(totalTime / TIME.MINUTE)} minutes, XP: ${xpEarned}`);

    return xpEarned;
  }

  /**
   * Award voice XP to user
   * @param {GuildMember} member - Guild member
   * @param {number} xp - XP to award
   */
  async awardVoiceXP(member, xp) {
    try {
      // This would integrate with the levels service
      // const levelsService = getService('levelsService');
      // await levelsService.addVoiceXP(member.id, member.guild.id, xp);

      logger.debug(`Awarded ${xp} voice XP to ${member.user.tag}`);
    } catch (error) {
      logger.error('Error awarding voice XP:', error);
    }
  }

  /**
   * Handle voice channel creation
   * @param {GuildMember} member - Guild member
   * @param {VoiceChannel} channel - Voice channel
   */
  async handleVoiceChannelCreation(member, channel) {
    try {
      // Placeholder for voice channel auto-creation logic
      // This would handle creating temporary voice channels, etc.
      logger.debug(`Voice channel creation check for ${member.user.tag} in ${channel.name}`);
    } catch (error) {
      logger.error('Error handling voice channel creation:', error);
    }
  }

  /**
   * Handle voice channel deletion
   * @param {VoiceChannel} channel - Voice channel
   */
  async handleVoiceChannelDeletion(channel) {
    try {
      // Placeholder for voice channel auto-deletion logic
      // This would handle deleting empty temporary voice channels
      logger.debug(`Voice channel deletion check for ${channel.name}`);
    } catch (error) {
      logger.error('Error handling voice channel deletion:', error);
    }
  }

  /**
   * Handle voice zone management
   * @param {GuildMember} member - Guild member
   * @param {VoiceChannel} channel - Voice channel
   */
  async handleVoiceZone(member, channel) {
    try {
      // Placeholder for voice zone logic
      // This would handle premium voice zones, auto-roles, etc.
      logger.debug(`Voice zone check for ${member.user.tag} in ${channel.name}`);
    } catch (error) {
      logger.error('Error handling voice zone:', error);
    }
  }

  /**
   * Set XP settings
   * @param {boolean} enabled - Enable XP
   * @param {number} xpPerMinute - XP per minute
   */
  setXPSettings(enabled, xpPerMinute = 1) {
    this.xpEnabled = enabled;
    this.xpPerMinute = xpPerMinute;
    logger.info(`Voice XP settings updated: enabled=${enabled}, xpPerMinute=${xpPerMinute}`);
  }

  /**
   * Get active voice sessions
   * @returns {Array} Active sessions
   */
  getActiveSessions() {
    return Array.from(this.voiceSessions.entries()).map(([userId, session]) => ({
      userId,
      ...session,
      duration: Date.now() - session.startTime
    }));
  }

  /**
   * Get handler statistics
   * @returns {object} Statistics
   */
  getStats() {
    return {
      voiceStateHandlers: this.voiceStateHandlers.length,
      voiceJoinHandlers: this.voiceJoinHandlers.length,
      voiceLeaveHandlers: this.voiceLeaveHandlers.length,
      voiceMoveHandlers: this.voiceMoveHandlers.length,
      voiceMuteHandlers: this.voiceMuteHandlers.length,
      activeSessions: this.voiceSessions.size,
      xpEnabled: this.xpEnabled,
      xpPerMinute: this.xpPerMinute
    };
  }
}

// Singleton instance
const voiceEventHandler = new VoiceEventHandler();

module.exports = { VoiceEventHandler, voiceEventHandler };
