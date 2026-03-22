/**
 * =============================================================================
 *  Voice Tracker Service
 *  Tracks voice channel activity for XP and analytics
 * =============================================================================
 */

"use strict";

const { logger } = require('../../shared/logger');

class VoiceTracker {
  constructor() {
    this.initialized = false;
    this.voiceStates = new Map();
    this.voiceHistory = new Map();
  }

  /**
   * Initialize voice tracker
   */
  async initialize() {
    try {
      this.initialized = true;
      logger.info('Voice tracker service initialized');
    } catch (error) {
      logger.error('Failed to initialize voice tracker:', error);
      throw error;
    }
  }

  /**
   * Handle voice state update
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   * @param {GuildMember} member - Guild member
   */
  async handleVoiceStateUpdate(oldState, newState, member) {
    if (!this.initialized || !member) return;

    try {
      const userId = member.id;
      const guildId = member.guild.id;

      // User joined a voice channel
      if (!oldState.channelId && newState.channelId) {
        this.handleVoiceJoin(userId, guildId, newState.channelId);
      }

      // User left a voice channel
      if (oldState.channelId && !newState.channelId) {
        this.handleVoiceLeave(userId, guildId, oldState.channelId);
      }

      // User moved between channels
      if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
        this.handleVoiceMove(userId, guildId, oldState.channelId, newState.channelId);
      }

    } catch (error) {
      logger.error('Error handling voice state update:', error);
    }
  }

  /**
   * Handle user joining voice channel
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} channelId - Channel ID
   */
  handleVoiceJoin(userId, guildId, channelId) {
    const key = `${guildId}:${userId}`;
    
    this.voiceStates.set(key, {
      userId,
      guildId,
      channelId,
      joinTime: Date.now(),
      totalTime: 0
    });

    logger.debug(`User ${userId} joined voice channel ${channelId} in guild ${guildId}`);
  }

  /**
   * Handle user leaving voice channel
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} channelId - Channel ID
   */
  handleVoiceLeave(userId, guildId, channelId) {
    const key = `${guildId}:${userId}`;
    const voiceState = this.voiceStates.get(key);
    
    if (voiceState) {
      const sessionTime = Date.now() - voiceState.joinTime;
      
      // Update voice history
      if (!this.voiceHistory.has(userId)) {
        this.voiceHistory.set(userId, []);
      }
      
      const history = this.voiceHistory.get(userId);
      history.push({
        guildId,
        channelId,
        joinTime: voiceState.joinTime,
        leaveTime: Date.now(),
        duration: sessionTime
      });

      // Keep only last 50 sessions
      if (history.length > 50) {
        this.voiceHistory.set(userId, history.slice(-50));
      }

      this.voiceStates.delete(key);
      logger.debug(`User ${userId} left voice channel ${channelId} in guild ${guildId} after ${sessionTime}ms`);
    }
  }

  /**
   * Handle user moving between voice channels
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} oldChannelId - Old channel ID
   * @param {string} newChannelId - New channel ID
   */
  handleVoiceMove(userId, guildId, oldChannelId, newChannelId) {
    const key = `${guildId}:${userId}`;
    const voiceState = this.voiceStates.get(key);
    
    if (voiceState) {
      voiceState.channelId = newChannelId;
      logger.debug(`User ${userId} moved from voice channel ${oldChannelId} to ${newChannelId} in guild ${guildId}`);
    }
  }

  /**
   * Get current voice state for user
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @returns {object|null} Current voice state
   */
  getVoiceState(userId, guildId) {
    const key = `${guildId}:${userId}`;
    return this.voiceStates.get(key) || null;
  }

  /**
   * Get voice history for user
   * @param {string} userId - User ID
   * @returns {Array} Voice history
   */
  getVoiceHistory(userId) {
    return this.voiceHistory.get(userId) || [];
  }

  /**
   * Get guild voice statistics
   * @param {string} guildId - Guild ID
   * @returns {object} Guild voice statistics
   */
  getGuildStats(guildId) {
    const currentUsers = Array.from(this.voiceStates.values())
      .filter(state => state.guildId === guildId);

    const totalVoiceTime = Array.from(this.voiceHistory.values())
      .flat()
      .filter(session => session.guildId === guildId)
      .reduce((total, session) => total + session.duration, 0);

    return {
      currentUsers: currentUsers.length,
      totalVoiceTime,
      averageSessionTime: currentUsers.length > 0 ? 
        totalVoiceTime / currentUsers.length : 0
    };
  }

  /**
   * Clean up old voice history
   */
  cleanup() {
    const cutoffTime = Date.now() - (30 * 24 * 60 * 60 * 1000); // 30 days ago
    
    for (const [userId, history] of this.voiceHistory.entries()) {
      const filteredHistory = history.filter(session => 
        session.leaveTime > cutoffTime
      );
      
      if (filteredHistory.length === 0) {
        this.voiceHistory.delete(userId);
      } else {
        this.voiceHistory.set(userId, filteredHistory);
      }
    }

    logger.debug('Cleaned up old voice history data');
  }

  /**
   * Destroy voice tracker
   */
  destroy() {
    this.voiceStates.clear();
    this.voiceHistory.clear();
    this.initialized = false;
    logger.info('Voice tracker service destroyed');
  }
}

module.exports = { VoiceTracker };
