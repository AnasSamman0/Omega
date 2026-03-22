/**
 * =============================================================================
 *  Voice Tracker
 *  Advanced voice channel tracking with session management and analytics
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class VoiceTracker {
  constructor() {
    this.sessions = new Map(); // userId -> voice session data
    this.channels = new Map(); // channelId -> channel data
    this.servers = new Map(); // serverId -> server voice data
    this.statistics = new Map(); // userId -> voice statistics
    this.config = {
      enabled: true,
      trackingInterval: 30000, // 30 seconds
      maxSessionDuration: 86400000, // 24 hours
      afkTimeout: 300000, // 5 minutes
      minSessionDuration: 60000, // 1 minute
      autoCleanup: true,
      crossServerTracking: true
    };
  }

  /**
   * Initialize voice tracker
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load sessions
      await this.loadSessions();
      
      // Load channels
      await this.loadChannels();
      
      // Load servers
      await this.loadServers();
      
      // Load statistics
      await this.loadStatistics();
      
      // Setup tracking intervals
      this.setupTrackingIntervals();
      
      // Clean up inactive sessions
      await this.cleanupInactiveSessions();
      
      logger.info('Voice tracker initialized');
    } catch (error) {
      logger.error('Failed to initialize voice tracker:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('voice_tracker_config', {
        enabled: true,
        trackingInterval: 30000,
        maxSessionDuration: 86400000,
        afkTimeout: 300000,
        minSessionDuration: 60000,
        autoCleanup: true,
        crossServerTracking: true,
        features: {
          tracking: true,
          sessions: true,
          analytics: true,
          afk: true,
          crossServer: true,
          statistics: true
        },
        tracking: {
          join: true,
          leave: true,
          move: true,
          mute: true,
          deafen: true,
          speaking: true
        },
        rewards: {
          timeBased: true,
          participation: true,
          achievements: true,
          streaks: true,
          bonuses: true
        },
        analytics: {
          sessions: true,
          patterns: true,
          engagement: true,
          trends: true,
          crossServer: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Voice tracker configuration loaded');
    } catch (error) {
      logger.error('Error loading voice tracker configuration:', error);
    }
  }

  /**
   * Load sessions
   */
  async loadSessions() {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('voice_sessions', {});
      
      for (const [userId, sessionData] of Object.entries(sessions)) {
        this.sessions.set(userId, sessionData);
      }
      
      logger.debug(`Loaded ${this.sessions.size} voice sessions`);
    } catch (error) {
      logger.error('Error loading sessions:', error);
    }
  }

  /**
   * Load channels
   */
  async loadChannels() {
    try {
      const jsonStore = getService('jsonStore');
      const channels = await jsonStore.read('voice_channels', {});
      
      for (const [channelId, channelData] of Object.entries(channels)) {
        this.channels.set(channelId, channelData);
      }
      
      logger.debug(`Loaded ${this.channels.size} voice channels`);
    } catch (error) {
      logger.error('Error loading channels:', error);
    }
  }

  /**
   * Load servers
   */
  async loadServers() {
    try {
      const jsonStore = getService('jsonStore');
      const servers = await jsonStore.read('voice_servers', {});
      
      for (const [serverId, serverData] of Object.entries(servers)) {
        this.servers.set(serverId, serverData);
      }
      
      logger.debug(`Loaded voice data for ${this.servers.size} servers`);
    } catch (error) {
      logger.error('Error loading servers:', error);
    }
  }

  /**
   * Load statistics
   */
  async loadStatistics() {
    try {
      const jsonStore = getService('jsonStore');
      const statistics = await jsonStore.read('voice_statistics', {});
      
      for (const [userId, statisticsData] of Object.entries(statistics)) {
        this.statistics.set(userId, statisticsData);
      }
      
      logger.debug(`Loaded voice statistics for ${this.statistics.size} users`);
    } catch (error) {
      logger.error('Error loading statistics:', error);
    }
  }

  /**
   * Setup tracking intervals
   */
  setupTrackingIntervals() {
    // Update active sessions
    setInterval(() => {
      this.updateActiveSessions();
    }, this.config.trackingInterval);

    // Clean up inactive sessions
    setInterval(() => {
      this.cleanupInactiveSessions();
    }, 300000); // Every 5 minutes

    // Update channel statistics
    setInterval(() => {
      this.updateChannelStatistics();
    }, 60000); // Every minute

    // Update server statistics
    setInterval(() => {
      this.updateServerStatistics();
    }, 300000); // Every 5 minutes

    // Save data periodically
    setInterval(() => {
      this.saveVoiceData();
    }, 600000); // Every 10 minutes
  }

  /**
   * Handle voice state update
   * @param {object} oldState - Old voice state
   * @param {object} newState - New voice state
   * @param {object} member - Guild member
   */
  async handleVoiceStateUpdate(oldState, newState, member) {
    try {
      if (!this.config.enabled) return;

      const userId = member.id;
      const serverId = member.guild.id;
      const channelId = newState.channelId;
      const oldChannelId = oldState.channelId;

      // Handle joining voice channel
      if (!oldChannelId && channelId) {
        await this.handleVoiceJoin(userId, channelId, serverId, member);
      }
      // Handle leaving voice channel
      else if (oldChannelId && !channelId) {
        await this.handleVoiceLeave(userId, oldChannelId, serverId, member);
      }
      // Handle moving between channels
      else if (oldChannelId && channelId && oldChannelId !== channelId) {
        await this.handleVoiceMove(userId, oldChannelId, channelId, serverId, member);
      }
      // Handle mute/deafen changes
      else if (channelId) {
        await this.handleVoiceStateChange(userId, channelId, serverId, oldState, newState, member);
      }

    } catch (error) {
      logger.error('Error handling voice state update:', error);
    }
  }

  /**
   * Handle voice join
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {string} serverId - Server ID
   * @param {object} member - Guild member
   */
  async handleVoiceJoin(userId, channelId, serverId, member) {
    try {
      // Create new voice session
      const session = {
        userId,
        channelId,
        serverId,
        joinedAt: Date.now,
        lastActivity: Date.now,
        totalDuration: 0,
        speakingTime: 0,
        mutedTime: 0,
        deafenedTime: 0,
        afkTime: 0,
        moves: 0,
        state: {
          speaking: false,
          muted: member.voice.mute || member.voice.selfMute,
          deafened: member.voice.deaf || member.voice.selfDeaf,
          streaming: member.voice.streaming || false
        },
        statistics: {
          messages: 0,
          reactions: 0,
          gameParticipation: 0,
          interactions: 0
        },
        rewards: {
          xp: 0,
          coins: 0,
          streakBonus: 0,
          participationBonus: 0
        }
      };

      this.sessions.set(userId, session);

      // Update channel data
      await this.updateChannelOnJoin(channelId, userId);

      // Update server data
      await this.updateServerOnJoin(serverId, userId, channelId);

      // Initialize user statistics if needed
      await this.initializeUserStatistics(userId);

      logger.debug(`User ${userId} joined voice channel ${channelId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error handling voice join:', error);
      return { success: false };
    }
  }

  /**
   * Handle voice leave
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {string} serverId - Server ID
   * @param {object} member - Guild member
   */
  async handleVoiceLeave(userId, channelId, serverId, member) {
    try {
      const session = this.sessions.get(userId);
      if (!session) return;

      // Finalize session
      session.endedAt = Date.now;
      session.totalDuration = Date.now - session.joinedAt;

      // Apply rewards if session meets minimum duration
      if (session.totalDuration >= this.config.minSessionDuration) {
        await this.applySessionRewards(session);
      }

      // Update user statistics
      await this.updateUserStatistics(userId, session);

      // Update channel data
      await this.updateChannelOnLeave(channelId, userId);

      // Update server data
      await this.updateServerOnLeave(serverId, userId, channelId);

      // Remove session
      this.sessions.delete(userId);

      logger.debug(`User ${userId} left voice channel ${channelId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error handling voice leave:', error);
      return { success: false };
    }
  }

  /**
   * Handle voice move
   * @param {string} userId - User ID
   * @param {string} oldChannelId - Old channel ID
   * @param {string} newChannelId - New channel ID
   * @param {string} serverId - Server ID
   * @param {object} member - Guild member
   */
  async handleVoiceMove(userId, oldChannelId, newChannelId, serverId, member) {
    try {
      const session = this.sessions.get(userId);
      if (!session) return;

      // Update session
      session.channelId = newChannelId;
      session.moves++;
      session.lastActivity = Date.now;

      // Update old channel
      await this.updateChannelOnLeave(oldChannelId, userId);

      // Update new channel
      await this.updateChannelOnJoin(newChannelId, userId);

      // Update server
      await this.updateServerOnMove(serverId, userId, oldChannelId, newChannelId);

      logger.debug(`User ${userId} moved from ${oldChannelId} to ${newChannelId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error handling voice move:', error);
      return { success: false };
    }
  }

  /**
   * Handle voice state change
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   * @param {string} serverId - Server ID
   * @param {object} oldState - Old voice state
   * @param {object} newState - New voice state
   * @param {object} member - Guild member
   */
  async handleVoiceStateChange(userId, channelId, serverId, oldState, newState, member) {
    try {
      const session = this.sessions.get(userId);
      if (!session) return;

      const now = Date.now;
      let stateChanged = false;

      // Check mute state
      const wasMuted = oldState.mute || oldState.selfMute;
      const isMuted = newState.mute || newState.selfMute;
      
      if (wasMuted !== isMuted) {
        if (isMuted) {
          session.mutedStart = now;
        } else if (session.mutedStart) {
          session.mutedTime += now - session.mutedStart;
          session.mutedStart = null;
        }
        session.state.muted = isMuted;
        stateChanged = true;
      }

      // Check deafen state
      const wasDeafened = oldState.deaf || oldState.selfDeaf;
      const isDeafened = newState.deaf || newState.selfDeaf;
      
      if (wasDeafened !== isDeafened) {
        if (isDeafened) {
          session.deafenedStart = now;
        } else if (session.deafenedStart) {
          session.deafenedTime += now - session.deafenedStart;
          session.deafenedStart = null;
        }
        session.state.deafened = isDeafened;
        stateChanged = true;
      }

      // Check speaking state
      const wasSpeaking = oldState.speaking;
      const isSpeaking = newState.speaking;
      
      if (wasSpeaking !== isSpeaking) {
        if (isSpeaking) {
          session.speakingStart = now;
        } else if (session.speakingStart) {
          session.speakingTime += now - session.speakingStart;
          session.speakingStart = null;
        }
        session.state.speaking = isSpeaking;
        stateChanged = true;
      }

      // Check streaming state
      const wasStreaming = oldState.streaming;
      const isStreaming = newState.streaming;
      
      if (wasStreaming !== isStreaming) {
        session.state.streaming = isStreaming;
        stateChanged = true;
      }

      if (stateChanged) {
        session.lastActivity = now;
        await this.updateChannelOnStateChange(channelId, userId, session);
      }

    } catch (error) {
      logger.error('Error handling voice state change:', error);
    }
  }

  /**
   * Update channel on join
   * @param {string} channelId - Channel ID
   * @param {string} userId - User ID
   */
  async updateChannelOnJoin(channelId, userId) {
    try {
      let channel = this.channels.get(channelId);
      
      if (!channel) {
        channel = {
          channelId,
          serverId: null,
          name: '',
          type: 'voice',
          currentUsers: new Set(),
          totalJoins: 0,
          totalDuration: 0,
          statistics: {
            averageSessionLength: 0,
            peakUsers: 0,
            peakTime: 0,
            totalUsers: new Set()
          },
          created: Date.now
        };
        this.channels.set(channelId, channel);
      }

      channel.currentUsers.add(userId);
      channel.totalJoins++;
      channel.statistics.totalUsers.add(userId);

      // Update peak users
      if (channel.currentUsers.size > channel.statistics.peakUsers) {
        channel.statistics.peakUsers = channel.currentUsers.size;
        channel.statistics.peakTime = Date.now;
      }

    } catch (error) {
      logger.error('Error updating channel on join:', error);
    }
  }

  /**
   * Update channel on leave
   * @param {string} channelId - Channel ID
   * @param {string} userId - User ID
   */
  async updateChannelOnLeave(channelId, userId) {
    try {
      const channel = this.channels.get(channelId);
      if (!channel) return;

      channel.currentUsers.delete(userId);

    } catch (error) {
      logger.error('Error updating channel on leave:', error);
    }
  }

  /**
   * Update channel on state change
   * @param {string} channelId - Channel ID
   * @param {string} userId - User ID
   * @param {object} session - Voice session
   */
  async updateChannelOnStateChange(channelId, userId, session) {
    try {
      const channel = this.channels.get(channelId);
      if (!channel) return;

      // Update channel statistics based on state changes
      // This would track speaking patterns, mute durations, etc.

    } catch (error) {
      logger.error('Error updating channel on state change:', error);
    }
  }

  /**
   * Update server on join
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   */
  async updateServerOnJoin(serverId, userId, channelId) {
    try {
      let server = this.servers.get(serverId);
      
      if (!server) {
        server = {
          serverId,
          currentUsers: new Set(),
          totalJoins: 0,
          totalDuration: 0,
          channelUsage: new Map(),
          statistics: {
            averageSessionLength: 0,
            peakUsers: 0,
            peakTime: 0,
            totalUsers: new Set(),
            popularChannels: new Map()
          },
          created: Date.now
        };
        this.servers.set(serverId, server);
      }

      server.currentUsers.add(userId);
      server.totalJoins++;
      server.statistics.totalUsers.add(userId);

      // Update channel usage
      const usage = server.channelUsage.get(channelId) || { joins: 0, duration: 0 };
      usage.joins++;
      server.channelUsage.set(channelId, usage);

      // Update peak users
      if (server.currentUsers.size > server.statistics.peakUsers) {
        server.statistics.peakUsers = server.currentUsers.size;
        server.statistics.peakTime = Date.now;
      }

    } catch (error) {
      logger.error('Error updating server on join:', error);
    }
  }

  /**
   * Update server on leave
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} channelId - Channel ID
   */
  async updateServerOnLeave(serverId, userId, channelId) {
    try {
      const server = this.servers.get(serverId);
      if (!server) return;

      server.currentUsers.delete(userId);

    } catch (error) {
      logger.error('Error updating server on leave:', error);
    }
  }

  /**
   * Update server on move
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} oldChannelId - Old channel ID
   * @param {string} newChannelId - New channel ID
   */
  async updateServerOnMove(serverId, userId, oldChannelId, newChannelId) {
    try {
      const server = this.servers.get(serverId);
      if (!server) return;

      // Update channel usage for old channel
      const oldUsage = server.channelUsage.get(oldChannelId) || { joins: 0, duration: 0 };
      oldUsage.joins++;
      server.channelUsage.set(oldChannelId, oldUsage);

      // Update channel usage for new channel
      const newUsage = server.channelUsage.get(newChannelId) || { joins: 0, duration: 0 };
      newUsage.joins++;
      server.channelUsage.set(newChannelId, newUsage);

    } catch (error) {
      logger.error('Error updating server on move:', error);
    }
  }

  /**
   * Initialize user statistics
   * @param {string} userId - User ID
   */
  async initializeUserStatistics(userId) {
    try {
      if (!this.statistics.has(userId)) {
        const statistics = {
          userId,
          totalSessions: 0,
          totalDuration: 0,
          totalSpeakingTime: 0,
          totalMutedTime: 0,
          averageSessionLength: 0,
          favoriteChannels: new Map(),
          voiceStreak: {
            current: 0,
            longest: 0,
            lastSession: null
          },
          achievements: new Set(),
          firstJoined: Date.now,
          lastActive: Date.now,
          crossServer: this.config.crossServerTracking ? new Map() : null
        };

        this.statistics.set(userId, statistics);
      }

    } catch (error) {
      logger.error('Error initializing user statistics:', error);
    }
  }

  /**
   * Update user statistics
   * @param {string} userId - User ID
   * @param {object} session - Voice session
   */
  async updateUserStatistics(userId, session) {
    try {
      const statistics = this.statistics.get(userId);
      if (!statistics) return;

      // Update basic statistics
      statistics.totalSessions++;
      statistics.totalDuration += session.totalDuration;
      statistics.totalSpeakingTime += session.speakingTime;
      statistics.totalMutedTime += session.mutedTime;
      statistics.lastActive = Date.now;

      // Update average session length
      statistics.averageSessionLength = statistics.totalDuration / statistics.totalSessions;

      // Update favorite channels
      const channelUsage = statistics.favoriteChannels.get(session.channelId) || 0;
      statistics.favoriteChannels.set(session.channelId, channelUsage + session.totalDuration);

      // Update voice streak
      const today = new Date().toDateString();
      const lastSession = new Date(statistics.voiceStreak.lastSession || 0).toDateString();
      
      if (today !== lastSession) {
        const yesterday = new Date(Date.now - 86400000).toDateString();
        
        if (lastSession === yesterday) {
          statistics.voiceStreak.current++;
        } else {
          statistics.voiceStreak.current = 1;
        }
        
        if (statistics.voiceStreak.current > statistics.voiceStreak.longest) {
          statistics.voiceStreak.longest = statistics.voiceStreak.current;
        }
        
        statistics.voiceStreak.lastSession = Date.now;
      }

      // Update cross-server data if enabled
      if (this.config.crossServerTracking && statistics.crossServer) {
        const serverUsage = statistics.crossServer.get(session.serverId) || {
          sessions: 0,
          duration: 0,
          lastVisited: null
        };
        
        serverUsage.sessions++;
        serverUsage.duration += session.totalDuration;
        serverUsage.lastVisited = Date.now;
        
        statistics.crossServer.set(session.serverId, serverUsage);
      }

    } catch (error) {
      logger.error('Error updating user statistics:', error);
    }
  }

  /**
   * Update active sessions
   */
  async updateActiveSessions() {
    try {
      const now = Date.now;

      for (const [userId, session] of this.sessions.entries()) {
        // Check for AFK
        const inactiveTime = now - session.lastActivity;
        
        if (inactiveTime >= this.config.afkTimeout && !session.afk) {
          session.afk = true;
          session.afkStart = now;
        } else if (inactiveTime < this.config.afkTimeout && session.afk) {
          if (session.afkStart) {
            session.afkTime += now - session.afkStart;
            session.afkStart = null;
          }
          session.afk = false;
        }

        // Check for maximum duration
        const sessionDuration = now - session.joinedAt;
        if (sessionDuration >= this.config.maxSessionDuration) {
          // Force end session
          await this.handleVoiceLeave(userId, session.channelId, session.serverId, null);
        }

        // Update current state times
        if (session.state.speaking && session.speakingStart) {
          session.speakingTime += now - session.speakingStart;
          session.speakingStart = now;
        }

        if (session.state.muted && session.mutedStart) {
          session.mutedTime += now - session.mutedStart;
          session.mutedStart = now;
        }

        if (session.state.deafened && session.deafenedStart) {
          session.deafenedTime += now - session.deafenedStart;
          session.deafenedStart = now;
        }
      }

    } catch (error) {
      logger.error('Error updating active sessions:', error);
    }
  }

  /**
   * Clean up inactive sessions
   */
  async cleanupInactiveSessions() {
    try {
      if (!this.config.autoCleanup) return;

      const now = Date.now;
      let cleaned = 0;

      for (const [userId, session] of this.sessions.entries()) {
        const inactiveTime = now - session.lastActivity;
        
        // Remove sessions inactive for more than 1 hour
        if (inactiveTime > 3600000) {
          await this.handleVoiceLeave(userId, session.channelId, session.serverId, null);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} inactive voice sessions`);
      }

    } catch (error) {
      logger.error('Error cleaning up inactive sessions:', error);
    }
  }

  /**
   * Update channel statistics
   */
  async updateChannelStatistics() {
    try {
      for (const [channelId, channel] of this.channels.entries()) {
        // Calculate average session length
        // This would be based on completed sessions
        channel.statistics.averageSessionLength = 0; // Placeholder
      }

    } catch (error) {
      logger.error('Error updating channel statistics:', error);
    }
  }

  /**
   * Update server statistics
   */
  async updateServerStatistics() {
    try {
      for (const [serverId, server] of this.servers.entries()) {
        // Calculate average session length
        server.statistics.averageSessionLength = 0; // Placeholder

        // Update popular channels
        server.statistics.popularChannels = new Map();
        for (const [channelId, usage] of server.channelUsage.entries()) {
          server.statistics.popularChannels.set(channelId, usage.joins);
        }
      }

    } catch (error) {
      logger.error('Error updating server statistics:', error);
    }
  }

  /**
   * Apply session rewards
   * @param {object} session - Voice session
   */
  async applySessionRewards(session) {
    try {
      const voiceRewards = getService('voiceRewards');
      if (!voiceRewards) return;

      await voiceRewards.calculateSessionRewards(session);

    } catch (error) {
      logger.error('Error applying session rewards:', error);
    }
  }

  /**
   * Get user session
   * @param {string} userId - User ID
   * @returns {object|null} User session
   */
  getUserSession(userId) {
    return this.sessions.get(userId) || null;
  }

  /**
   * Get user statistics
   * @param {string} userId - User ID
   * @returns {object|null} User statistics
   */
  getUserStatistics(userId) {
    return this.statistics.get(userId) || null;
  }

  /**
   * Get channel statistics
   * @param {string} channelId - Channel ID
   * @returns {object|null} Channel statistics
   */
  getChannelStatistics(channelId) {
    return this.channels.get(channelId) || null;
  }

  /**
   * Get server statistics
   * @param {string} serverId - Server ID
   * @returns {object|null} Server statistics
   */
  getServerStatistics(serverId) {
    return this.servers.get(serverId) || null;
  }

  /**
   * Get active sessions
   * @param {string} serverId - Server ID (optional)
   * @returns {Array} Active sessions
   */
  getActiveSessions(serverId = null) {
    let sessions = Array.from(this.sessions.values());
    
    if (serverId) {
      sessions = sessions.filter(session => session.serverId === serverId);
    }

    return sessions;
  }

  /**
   * Save voice data
   */
  async saveVoiceData() {
    try {
      // Save sessions
      for (const [userId, session] of this.sessions.entries()) {
        const jsonStore = getService('jsonStore');
        const sessions = await jsonStore.read('voice_sessions', {});
        
        sessions[userId] = session;
        await jsonStore.write('voice_sessions', sessions);
      }

      // Save channels
      const jsonStore = getService('jsonStore');
      const channels = await jsonStore.read('voice_channels', {});
      
      for (const [channelId, channel] of this.channels.entries()) {
        // Convert Sets to Arrays for storage
        const channelData = {
          ...channel,
          currentUsers: Array.from(channel.currentUsers),
          statistics: {
            ...channel.statistics,
            totalUsers: Array.from(channel.statistics.totalUsers)
          }
        };
        
        channels[channelId] = channelData;
      }
      
      await jsonStore.write('voice_channels', channels);

      // Save servers
      const servers = await jsonStore.read('voice_servers', {});
      
      for (const [serverId, server] of this.servers.entries()) {
        const serverData = {
          ...server,
          currentUsers: Array.from(server.currentUsers),
          statistics: {
            ...server.statistics,
            totalUsers: Array.from(server.statistics.totalUsers)
          }
        };
        
        servers[serverId] = serverData;
      }
      
      await jsonStore.write('voice_servers', servers);

      // Save statistics
      const statistics = await jsonStore.read('voice_statistics', {});
      
      for (const [userId, userStats] of this.statistics.entries()) {
        const statsData = {
          ...userStats,
          favoriteChannels: Object.fromEntries(userStats.favoriteChannels),
          achievements: Array.from(userStats.achievements),
          crossServer: userStats.crossServer ? Object.fromEntries(userStats.crossServer) : null
        };
        
        statistics[userId] = statsData;
      }
      
      await jsonStore.write('voice_statistics', statistics);

    } catch (error) {
      logger.error('Error saving voice data:', error);
    }
  }

  /**
   * Get voice tracker statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const activeSessions = this.sessions.size;
    const totalChannels = this.channels.size;
    const totalServers = this.servers.size;
    const totalUsers = this.statistics.size;

    return {
      activeSessions,
      totalChannels,
      totalServers,
      totalUsers,
      averageSessionDuration: Array.from(this.sessions.values())
        .reduce((sum, session) => sum + (Date.now - session.joinedAt), 0) / activeSessions || 0,
      config: this.config
    };
  }
}

module.exports = { VoiceTracker };
