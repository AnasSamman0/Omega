/**
 * =============================================================================
 *  Voice XP Service
 *  Handles voice channel XP tracking and session management
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { TIME } = require('../../shared/constants');

class VoiceXPService {
  constructor() {
    this.voiceSessions = new Map(); // userId -> session data
    this.channelSessions = new Map(); // channelId -> Set of user IDs
    this.config = {
      enabled: true,
      xpPerMinute: 1,
      minSessionMinutes: 1,
      maxSessionMinutes: 480, // 8 hours
      afkKickMinutes: 30,
      soloMultiplier: 1.0,
      groupMultiplier: 1.2,
      requiredMembers: 3
    };
  }

  /**
   * Initialize voice XP service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Start session tracking interval
      this.startSessionTracking();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Voice XP service initialized');
    } catch (error) {
      logger.error('Failed to initialize voice XP service:', error);
      throw error;
    }
  }

  /**
   * Load voice XP configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('voice_xp_config', {
        enabled: true,
        xpPerMinute: 1,
        minSessionMinutes: 1,
        maxSessionMinutes: 480,
        afkKickMinutes: 30,
        soloMultiplier: 1.0,
        groupMultiplier: 1.2,
        requiredMembers: 3,
        excludedChannels: [],
        excludedCategories: [],
        afkChannels: []
      });

      this.config = { ...this.config, ...config };
      logger.debug('Voice XP configuration loaded');
    } catch (error) {
      logger.error('Error loading voice XP configuration:', error);
    }
  }

  /**
   * Start voice session
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {string} channelId - Channel ID
   */
  startVoiceSession(userId, guildId, channelId) {
    try {
      if (!this.config.enabled) return;

      // Check if channel is excluded
      if (this.isChannelExcluded(channelId)) return;

      // Check if user already has a session
      if (this.voiceSessions.has(userId)) {
        this.endVoiceSession(userId);
      }

      const session = {
        userId,
        guildId,
        channelId,
        startTime: Date.now(),
        lastActivity: Date.now(),
        totalMinutes: 0,
        xpEarned: 0,
        isActive: true,
        isMuted: false,
        isDeafened: false,
        afkWarnings: 0
      };

      this.voiceSessions.set(userId, session);

      // Add to channel sessions
      if (!this.channelSessions.has(channelId)) {
        this.channelSessions.set(channelId, new Set());
      }
      this.channelSessions.get(channelId).add(userId);

      logger.debug(`Started voice session for user ${userId} in channel ${channelId}`);

    } catch (error) {
      logger.error('Error starting voice session:', error);
    }
  }

  /**
   * End voice session
   * @param {string} userId - User ID
   * @returns {object} Session result
   */
  endVoiceSession(userId) {
    try {
      const session = this.voiceSessions.get(userId);
      if (!session) return null;

      // Calculate final XP
      const finalXP = this.calculateSessionXP(session);
      session.xpEarned = finalXP;
      session.endTime = Date.now();
      session.isActive = false;

      // Remove from channel sessions
      const channelSession = this.channelSessions.get(session.channelId);
      if (channelSession) {
        channelSession.delete(userId);
        if (channelSession.size === 0) {
          this.channelSessions.delete(session.channelId);
        }
      }

      // Remove from active sessions
      this.voiceSessions.delete(userId);

      logger.debug(`Ended voice session for user ${userId}. XP earned: ${finalXP}`);

      return {
        userId: session.userId,
        guildId: session.guildId,
        channelId: session.channelId,
        duration: session.endTime - session.startTime,
        minutes: session.totalMinutes,
        xp: finalXP
      };

    } catch (error) {
      logger.error('Error ending voice session:', error);
      return null;
    }
  }

  /**
   * Update voice session state
   * @param {string} userId - User ID
   * @param {object} updates - Session updates
   */
  updateVoiceSession(userId, updates) {
    try {
      const session = this.voiceSessions.get(userId);
      if (!session) return;

      Object.assign(session, updates);
      session.lastActivity = Date.now();

      logger.debug(`Updated voice session for user ${userId}:`, updates);
    } catch (error) {
      logger.error('Error updating voice session:', error);
    }
  }

  /**
   * Check if channel is excluded from XP
   * @param {string} channelId - Channel ID
   * @returns {boolean} True if excluded
   */
  isChannelExcluded(channelId) {
    return this.config.excludedChannels.includes(channelId);
  }

  /**
   * Check if channel is AFK channel
   * @param {string} channelId - Channel ID
   * @returns {boolean} True if AFK channel
   */
  isAFKChannel(channelId) {
    return this.config.afkChannels.includes(channelId);
  }

  /**
   * Calculate XP for voice session
   * @param {object} session - Voice session
   * @returns {number} XP earned
   */
  calculateSessionXP(session) {
    try {
      if (session.totalMinutes < this.config.minSessionMinutes) {
        return 0;
      }

      let xp = session.totalMinutes * this.config.xpPerMinute;

      // Apply multipliers
      const multiplier = this.getSessionMultiplier(session);
      xp = Math.round(xp * multiplier);

      return xp;

    } catch (error) {
      logger.error('Error calculating session XP:', error);
      return 0;
    }
  }

  /**
   * Get session multiplier
   * @param {object} session - Voice session
   * @returns {number} Multiplier value
   */
  getSessionMultiplier(session) {
    try {
      // Check if user is muted or deafened
      if (session.isMuted || session.isDeafened) {
        return 0.5; // Reduced XP for muted/deafened users
      }

      // Get channel member count
      const channelSession = this.channelSessions.get(session.channelId);
      const memberCount = channelSession ? channelSession.size : 1;

      // Apply group multiplier
      if (memberCount >= this.config.requiredMembers) {
        return this.config.groupMultiplier;
      } else {
        return this.config.soloMultiplier;
      }

    } catch (error) {
      logger.error('Error getting session multiplier:', error);
      return 1.0;
    }
  }

  /**
   * Start session tracking interval
   */
  startSessionTracking() {
    // Track sessions every minute
    setInterval(() => {
      this.trackSessions();
    }, TIME.MINUTE);
  }

  /**
   * Track active voice sessions
   */
  trackSessions() {
    try {
      const now = Date.now();
      const sessionsToAward = [];

      for (const [userId, session] of this.voiceSessions.entries()) {
        if (!session.isActive) continue;

        // Check if session should end (max duration)
        const sessionDuration = now - session.startTime;
        if (sessionDuration > this.config.maxSessionMinutes * TIME.MINUTE) {
          sessionsToAward.push(userId);
          continue;
        }

        // Update session minutes
        session.totalMinutes = Math.floor(sessionDuration / TIME.MINUTE);

        // Check for AFK
        const inactiveTime = now - session.lastActivity;
        if (inactiveTime > this.config.afkKickMinutes * TIME.MINUTE) {
          session.afkWarnings++;
          
          if (session.afkWarnings >= 3) {
            sessionsToAward.push(userId);
            continue;
          }
        }

        // Award XP for this minute
        const minuteXP = this.config.xpPerMinute * this.getSessionMultiplier(session);
        if (minuteXP > 0) {
          this.awardVoiceXP(userId, session.guildId, Math.round(minuteXP));
        }
      }

      // End sessions that need to be closed
      for (const userId of sessionsToAward) {
        const result = this.endVoiceSession(userId);
        if (result && result.xp > 0) {
          this.awardVoiceXP(userId, result.guildId, result.xp);
        }
      }

    } catch (error) {
      logger.error('Error tracking sessions:', error);
    }
  }

  /**
   * Award voice XP to user
   * @param {string} userId - User ID
   * @param {string} guildId - Guild ID
   * @param {number} xp - XP amount
   */
  async awardVoiceXP(userId, guildId, xp) {
    try {
      const levelsService = getService('levelsService');
      await levelsService.addXP(userId, guildId, xp, 'voice', {
        timestamp: Date.now()
      });

    } catch (error) {
      logger.error('Error awarding voice XP:', error);
    }
  }

  /**
   * Handle voice state update
   * @param {VoiceState} oldState - Old voice state
   * @param {VoiceState} newState - New voice state
   */
  handleVoiceStateUpdate(oldState, newState) {
    try {
      if (!this.config.enabled) return;

      const userId = newState.member?.id || oldState.member?.id;
      if (!userId) return;

      const guildId = newState.guild?.id || oldState.guild?.id;

      // Check for channel join
      if (!oldState.channelId && newState.channelId) {
        this.startVoiceSession(userId, guildId, newState.channelId);
      }
      // Check for channel leave
      else if (oldState.channelId && !newState.channelId) {
        const result = this.endVoiceSession(userId);
        if (result && result.xp > 0) {
          this.awardVoiceXP(userId, result.guildId, result.xp);
        }
      }
      // Check for channel move
      else if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
        const result = this.endVoiceSession(userId);
        if (result && result.xp > 0) {
          this.awardVoiceXP(userId, result.guildId, result.xp);
        }
        this.startVoiceSession(userId, guildId, newState.channelId);
      }

      // Update mute/deafen state
      if (newState.channelId) {
        const session = this.voiceSessions.get(userId);
        if (session) {
          const isMuted = newState.mute || newState.selfMute;
          const isDeafened = newState.deaf || newState.selfDeaf;
          
          if (session.isMuted !== isMuted || session.isDeafened !== isDeafened) {
            this.updateVoiceSession(userId, {
              isMuted,
              isDeafened,
              lastActivity: Date.now()
            });
          }
        }
      }

    } catch (error) {
      logger.error('Error handling voice state update:', error);
    }
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    // Clean up inactive sessions every 5 minutes
    setInterval(() => {
      this.cleanupInactiveSessions();
    }, 5 * TIME.MINUTE);
  }

  /**
   * Clean up inactive sessions
   */
  cleanupInactiveSessions() {
    try {
      const now = Date.now();
      const inactiveThreshold = 10 * TIME.MINUTE; // 10 minutes of inactivity
      const sessionsToEnd = [];

      for (const [userId, session] of this.voiceSessions.entries()) {
        if (!session.isActive) continue;

        const inactiveTime = now - session.lastActivity;
        if (inactiveTime > inactiveThreshold) {
          sessionsToEnd.push(userId);
        }
      }

      for (const userId of sessionsToEnd) {
        const result = this.endVoiceSession(userId);
        logger.debug(`Cleaned up inactive voice session for user ${userId}`);
      }

      if (sessionsToEnd.length > 0) {
        logger.debug(`Cleaned up ${sessionsToEnd.length} inactive voice sessions`);
      }

    } catch (error) {
      logger.error('Error cleaning up inactive sessions:', error);
    }
  }

  /**
   * Get user's current voice session
   * @param {string} userId - User ID
   * @returns {object|null} Session data
   */
  getUserSession(userId) {
    return this.voiceSessions.get(userId) || null;
  }

  /**
   * Get all active sessions
   * @returns {Array} Array of active sessions
   */
  getActiveSessions() {
    return Array.from(this.voiceSessions.values()).filter(session => session.isActive);
  }

  /**
   * Get sessions in a channel
   * @param {string} channelId - Channel ID
   * @returns {Array} Array of sessions in channel
   */
  getChannelSessions(channelId) {
    const userIds = this.channelSessions.get(channelId);
    if (!userIds) return [];

    return Array.from(userIds)
      .map(userId => this.voiceSessions.get(userId))
      .filter(session => session && session.isActive);
  }

  /**
   * Get voice XP statistics
   * @returns {object} Statistics
   */
  getStatistics() {
    const activeSessions = this.getActiveSessions();
    const totalXP = activeSessions.reduce((sum, session) => sum + session.xpEarned, 0);
    const totalMinutes = activeSessions.reduce((sum, session) => sum + session.totalMinutes, 0);

    return {
      activeSessions: activeSessions.length,
      channelSessions: this.channelSessions.size,
      totalXP,
      totalMinutes,
      averageSessionLength: activeSessions.length > 0 ? totalMinutes / activeSessions.length : 0,
      config: this.config
    };
  }

  /**
   * Update configuration
   * @param {object} newConfig - New configuration
   */
  async updateConfiguration(newConfig) {
    try {
      this.config = { ...this.config, ...newConfig };
      
      // Save to database
      const jsonStore = getService('jsonStore');
      await jsonStore.write('voice_xp_config', this.config);

      logger.info('Voice XP configuration updated');
    } catch (error) {
      logger.error('Error updating voice XP configuration:', error);
    }
  }

  /**
   * Add excluded channel
   * @param {string} channelId - Channel ID
   */
  async addExcludedChannel(channelId) {
    try {
      if (!this.config.excludedChannels.includes(channelId)) {
        this.config.excludedChannels.push(channelId);
        await this.updateConfiguration(this.config);
        logger.info(`Added excluded channel: ${channelId}`);
      }
    } catch (error) {
      logger.error('Error adding excluded channel:', error);
    }
  }

  /**
   * Remove excluded channel
   * @param {string} channelId - Channel ID
   */
  async removeExcludedChannel(channelId) {
    try {
      const index = this.config.excludedChannels.indexOf(channelId);
      if (index > -1) {
        this.config.excludedChannels.splice(index, 1);
        await this.updateConfiguration(this.config);
        logger.info(`Removed excluded channel: ${channelId}`);
      }
    } catch (error) {
      logger.error('Error removing excluded channel:', error);
    }
  }
}

module.exports = { VoiceXPService };
