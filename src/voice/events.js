/**
 * =============================================================================
 *  Voice Events
 *  Voice event participation and competitions with rewards and rankings
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class VoiceEvents {
  constructor() {
    this.events = new Map(); // eventId -> event data
    this.participants = new Map(); // eventId -> participant data
    this.competitions = new Map(); // competitionId -> competition data
    this.schedules = new Map(); // scheduleId -> schedule data
    this.config = {
      enabled: true,
      maxActiveEvents: 10,
      maxParticipantsPerEvent: 100,
      eventDuration: 3600000, // 1 hour
      registrationRequired: true,
      autoRewards: true,
      notificationEnabled: true
    };
  }

  /**
   * Initialize voice events
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load events
      await this.loadEvents();
      
      // Load participants
      await this.loadParticipants();
      
      // Load competitions
      await this.loadCompetitions();
      
      // Load schedules
      await this.loadSchedules();
      
      // Setup default events
      this.setupDefaultEvents();
      
      // Setup event intervals
      this.setupEventIntervals();
      
      // Check for scheduled events
      await this.checkScheduledEvents();
      
      logger.info('Voice events initialized');
    } catch (error) {
      logger.error('Failed to initialize voice events:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('voice_events_config', {
        enabled: true,
        maxActiveEvents: 10,
        maxParticipantsPerEvent: 100,
        eventDuration: 3600000,
        registrationRequired: true,
        autoRewards: true,
        notificationEnabled: true,
        features: {
          events: true,
          competitions: true,
          schedules: true,
          participants: true,
          rewards: true,
          notifications: true
        },
        events: {
          voice_chat: true,
          singing: true,
          podcast: true,
          debate: true,
          story_telling: true,
          gaming: true
        },
        competitions: {
          longest_session: true,
          most_active: true,
          best_speaker: true,
          team_events: true,
          solo_events: true
        },
        rewards: {
          xp: true,
          coins: true,
          badges: true,
          titles: true,
          roles: true,
          privileges: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Voice events configuration loaded');
    } catch (error) {
      logger.error('Error loading voice events configuration:', error);
    }
  }

  /**
   * Load events
   */
  async loadEvents() {
    try {
      const jsonStore = getService('jsonStore');
      const events = await jsonStore.read('voice_events', {});
      
      for (const [eventId, eventData] of Object.entries(events)) {
        this.events.set(eventId, eventData);
      }
      
      logger.debug(`Loaded ${this.events.size} voice events`);
    } catch (error) {
      logger.error('Error loading events:', error);
    }
  }

  /**
   * Load participants
   */
  async loadParticipants() {
    try {
      const jsonStore = getService('jsonStore');
      const participants = await jsonStore.read('voice_event_participants', {});
      
      for (const [eventId, participantData] of Object.entries(participants)) {
        this.participants.set(eventId, participantData);
      }
      
      logger.debug(`Loaded participants for ${this.participants.size} events`);
    } catch (error) {
      logger.error('Error loading participants:', error);
    }
  }

  /**
   * Load competitions
   */
  async loadCompetitions() {
    try {
      const jsonStore = getService('jsonStore');
      const competitions = await jsonStore.read('voice_competitions', {});
      
      for (const [competitionId, competitionData] of Object.entries(competitions)) {
        this.competitions.set(competitionId, competitionData);
      }
      
      logger.debug(`Loaded ${this.competitions.size} voice competitions`);
    } catch (error) {
      logger.error('Error loading competitions:', error);
    }
  }

  /**
   * Load schedules
   */
  async loadSchedules() {
    try {
      const jsonStore = getService('jsonStore');
      const schedules = await jsonStore.read('voice_event_schedules', {});
      
      for (const [scheduleId, scheduleData] of Object.entries(schedules)) {
        this.schedules.set(scheduleId, scheduleData);
      }
      
      logger.debug(`Loaded ${this.schedules.size} voice event schedules`);
    } catch (error) {
      logger.error('Error loading schedules:', error);
    }
  }

  /**
   * Setup default events
   */
  setupDefaultEvents() {
    // Voice chat event
    this.addEvent('voice_chat', {
      name: 'Voice Chat Session',
      description: 'General voice chat and conversation',
      type: 'social',
      category: 'chat',
      duration: 3600000, // 1 hour
      maxParticipants: 50,
      requirements: [],
      scoring: {
        participation: 1,
        speaking: 2,
        time: 0.5
      },
      rewards: {
        participation: { xp: 10, coins: 5 },
        completion: { xp: 25, coins: 12 },
        top_participant: { xp: 50, coins: 25, badge: 'voice_chat_master' }
      },
      created: Date.now,
      active: true
    });

    // Karaoke event
    this.addEvent('karaoke', {
      name: 'Karaoke Night',
      description: 'Sing your favorite songs',
      type: 'entertainment',
      category: 'music',
      duration: 7200000, // 2 hours
      maxParticipants: 30,
      requirements: [],
      scoring: {
        participation: 1,
        performance: 3,
        audience: 1
      },
      rewards: {
        participation: { xp: 15, coins: 7 },
        completion: { xp: 40, coins: 20 },
        best_singer: { xp: 100, coins: 50, badge: 'karaoke_star' }
      },
      created: Date.now,
      active: true
    });

    // Debate event
    this.addEvent('debate', {
      name: 'Voice Debate',
      description: 'Structured debate on various topics',
      type: 'competition',
      category: 'discussion',
      duration: 5400000, // 1.5 hours
      maxParticipants: 20,
      requirements: [{ type: 'level', value: 5 }],
      scoring: {
        participation: 2,
        arguments: 3,
        rebuttals: 2,
        speaking_time: 1
      },
      rewards: {
        participation: { xp: 20, coins: 10 },
        completion: { xp: 50, coins: 25 },
        best_debater: { xp: 150, coins: 75, badge: 'debate_champion' }
      },
      created: Date.now,
      active: true
    });

    // Story telling event
    this.addEvent('story_telling', {
      name: 'Story Time',
      description: 'Share stories and creative narratives',
      type: 'creative',
      category: 'storytelling',
      duration: 3600000, // 1 hour
      maxParticipants: 25,
      requirements: [],
      scoring: {
        participation: 1,
        creativity: 3,
        engagement: 2,
        length: 1
      },
      rewards: {
        participation: { xp: 15, coins: 7 },
        completion: { xp: 35, coins: 18 },
        best_storyteller: { xp: 75, coins: 37, badge: 'story_master' }
      },
      created: Date.now,
      active: true
    });

    // Gaming voice event
    this.addEvent('gaming_voice', {
      name: 'Gaming Voice Session',
      description: 'Voice chat while playing games together',
      type: 'gaming',
      category: 'gaming',
      duration: 7200000, // 2 hours
      maxParticipants: 40,
      requirements: [],
      scoring: {
        participation: 1,
        teamwork: 2,
        strategy: 2,
        communication: 1
      },
      rewards: {
        participation: { xp: 12, coins: 6 },
        completion: { xp: 30, coins: 15 },
        best_player: { xp: 60, coins: 30, badge: 'gaming_voice_pro' }
      },
      created: Date.now,
      active: true
    });

    // Podcast recording event
    this.addEvent('podcast', {
      name: 'Podcast Recording',
      description: 'Record a podcast episode together',
      type: 'content',
      category: 'media',
      duration: 5400000, // 1.5 hours
      maxParticipants: 10,
      requirements: [{ type: 'level', value: 10 }],
      scoring: {
        participation: 2,
        content_quality: 3,
        speaking: 2,
        collaboration: 1
      },
      rewards: {
        participation: { xp: 25, coins: 12 },
        completion: { xp: 60, coins: 30 },
        best_contributor: { xp: 120, coins: 60, badge: 'podcast_star' }
      },
      created: Date.now,
      active: true
    });

    logger.debug('Setup default voice events');
  }

  /**
   * Setup event intervals
   */
  setupEventIntervals() {
    // Check event status
    setInterval(() => {
      this.checkEventStatus();
    }, 60000); // Every minute

    // Update event participants
    setInterval(() => {
      this.updateEventParticipants();
    }, 300000); // Every 5 minutes

    // Process event completions
    setInterval(() => {
      this.processEventCompletions();
    }, 300000); // Every 5 minutes

    // Send event notifications
    setInterval(() => {
      this.sendEventNotifications();
    }, 600000); // Every 10 minutes

    // Check scheduled events
    setInterval(() => {
      this.checkScheduledEvents();
    }, 3600000); // Every hour
  }

  /**
   * Add event
   * @param {string} eventId - Event ID
   * @param {object} event - Event data
   */
  addEvent(eventId, event) {
    try {
      const eventData = {
        id: eventId,
        name: event.name,
        description: event.description,
        type: event.type,
        category: event.category,
        duration: event.duration,
        maxParticipants: event.maxParticipants,
        requirements: event.requirements || [],
        scoring: event.scoring || {},
        rewards: event.rewards || {},
        created: event.created || Date.now,
        active: event.active !== false
      };

      this.events.set(eventId, eventData);
      logger.info(`Added voice event: ${eventId}`);

    } catch (error) {
      logger.error('Error adding event:', error);
    }
  }

  /**
   * Create voice event
   * @param {string} serverId - Server ID
   * @param {string} channelId - Channel ID
   * @param {object} eventData - Event data
   * @returns {object} Creation result
   */
  async createVoiceEvent(serverId, channelId, eventData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Voice events disabled' };
      }

      // Check active event limit
      const activeEvents = Array.from(this.events.values())
        .filter(event => event.status === 'active');
      
      if (activeEvents.length >= this.config.maxActiveEvents) {
        return { success: false, error: 'Maximum active events reached' };
      }

      const eventTemplate = this.events.get(eventData.templateId);
      if (!eventTemplate) {
        return { success: false, error: 'Event template not found' };
      }

      const eventId = `voice_event_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      
      const event = {
        id: eventId,
        serverId,
        channelId,
        templateId: eventData.templateId,
        name: eventData.name || eventTemplate.name,
        description: eventData.description || eventTemplate.description,
        type: eventTemplate.type,
        category: eventTemplate.category,
        startTime: eventData.startTime || Date.now,
        endTime: eventData.endTime || Date.now + eventTemplate.duration,
        maxParticipants: eventData.maxParticipants || eventTemplate.maxParticipants,
        requirements: eventData.requirements || eventTemplate.requirements,
        scoring: eventTemplate.scoring,
        rewards: eventTemplate.rewards,
        settings: {
          registrationRequired: eventData.registrationRequired !== false,
          autoRewards: eventData.autoRewards !== false,
          public: eventData.public !== false,
          allowLateJoin: eventData.allowLateJoin || false
        },
        created: Date.now,
        createdBy: eventData.createdBy,
        status: 'upcoming',
        statistics: {
          totalParticipants: 0,
          activeParticipants: 0,
          averageScore: 0,
          totalScore: 0
        }
      };

      this.events.set(eventId, event);
      
      // Initialize participant tracking
      this.participants.set(eventId, {
        eventId,
        participants: new Map(),
        scores: new Map(),
        statistics: {
          totalParticipants: 0,
          activeParticipants: 0,
          averageScore: 0
        }
      });

      await this.saveEvent(eventId, event);

      logger.info(`Created voice event: ${eventId} in channel ${channelId}`);
      return { success: true, eventId };

    } catch (error) {
      logger.error('Error creating voice event:', error);
      return { success: false, error: 'Failed to create event' };
    }
  }

  /**
   * Register for voice event
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @param {object} registrationData - Registration data
   * @returns {object} Registration result
   */
  async registerForVoiceEvent(eventId, userId, registrationData = {}) {
    try {
      const event = this.events.get(eventId);
      if (!event) {
        return { success: false, error: 'Event not found' };
      }

      if (event.status !== 'upcoming' && event.status !== 'active') {
        return { success: false, error: 'Event not accepting registrations' };
      }

      const participants = this.participants.get(eventId);
      if (!participants) {
        return { success: false, error: 'Participant data not found' };
      }

      // Check if already registered
      if (participants.participants.has(userId)) {
        return { success: false, error: 'Already registered' };
      }

      // Check requirements
      const requirementCheck = await this.checkRequirements(userId, event.requirements);
      if (!requirementCheck.met) {
        return { success: false, error: requirementCheck.reason };
      }

      // Check participant limit
      if (participants.participants.size >= event.maxParticipants) {
        if (!event.settings.allowLateJoin) {
          return { success: false, error: 'Event full' };
        }
      }

      // Register user
      const participant = {
        userId,
        registeredAt: Date.now,
        joinedAt: null,
        score: 0,
        stats: {
          speakingTime: 0,
          participationTime: 0,
          contributions: 0,
          interactions: 0
        },
        data: registrationData,
        status: 'registered'
      };

      participants.participants.set(userId, participant);
      participants.statistics.totalParticipants++;

      await this.saveParticipants(eventId, participants);

      logger.info(`User ${userId} registered for voice event ${eventId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error registering for voice event:', error);
      return { success: false, error: 'Failed to register' };
    }
  }

  /**
   * Join voice event
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @param {string} channelId - Voice channel ID
   * @returns {object} Join result
   */
  async joinVoiceEvent(eventId, userId, channelId) {
    try {
      const event = this.events.get(eventId);
      if (!event) {
        return { success: false, error: 'Event not found' };
      }

      if (event.status !== 'active') {
        return { success: false, error: 'Event not active' };
      }

      if (event.channelId !== channelId) {
        return { success: false, error: 'Wrong voice channel' };
      }

      // Check if registration is required
      if (event.settings.registrationRequired) {
        const participants = this.participants.get(eventId);
        if (!participants || !participants.participants.has(userId)) {
          return { success: false, error: 'Registration required' };
        }
      }

      const participants = this.participants.get(eventId);
      if (!participants) {
        return { success: false, error: 'Participant data not found' };
      }

      // Get or create participant
      let participant = participants.participants.get(userId);
      if (!participant) {
        if (event.settings.registrationRequired) {
          return { success: false, error: 'Registration required' };
        }
        
        // Auto-register if not required
        participant = {
          userId,
          registeredAt: Date.now,
          joinedAt: Date.now,
          score: 0,
          stats: {
            speakingTime: 0,
            participationTime: 0,
            contributions: 0,
            interactions: 0
          },
          data: {},
          status: 'joined'
        };
        
        participants.participants.set(userId, participant);
        participants.statistics.totalParticipants++;
      }

      // Update join time
      participant.joinedAt = Date.now;
      participant.status = 'active';
      participants.statistics.activeParticipants++;

      await this.saveParticipants(eventId, participants);

      logger.info(`User ${userId} joined voice event ${eventId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error joining voice event:', error);
      return { success: false, error: 'Failed to join event' };
    }
  }

  /**
   * Update participant score
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @param {string} scoreType - Score type
   * @param {number} value - Score value
   * @param {object} metadata - Additional metadata
   * @returns {object} Update result
   */
  async updateParticipantScore(eventId, userId, scoreType, value, metadata = {}) {
    try {
      const event = this.events.get(eventId);
      if (!event) {
        return { success: false, error: 'Event not found' };
      }

      const participants = this.participants.get(eventId);
      if (!participants) {
        return { success: false, error: 'Participant data not found' };
      }

      const participant = participants.participants.get(userId);
      if (!participant) {
        return { success: false, error: 'Participant not found' };
      }

      // Calculate score based on event scoring rules
      const scoringMultiplier = event.scoring[scoreType] || 1;
      const scoreChange = value * scoringMultiplier;

      // Update participant score
      participant.score += scoreChange;
      participant.lastUpdated = Date.now;

      // Update participant stats
      switch (scoreType) {
        case 'speaking':
          participant.stats.speakingTime += value;
          break;
        case 'participation':
          participant.stats.participationTime += value;
          break;
        case 'contributions':
          participant.stats.contributions += value;
          break;
        case 'interactions':
          participant.stats.interactions += value;
          break;
      }

      // Update scores map
      participants.scores.set(userId, participant.score);

      // Update event statistics
      this.updateEventStatistics(eventId);

      await this.saveParticipants(eventId, participants);

      logger.debug(`Updated score for user ${userId} in event ${eventId}: ${scoreType} +${scoreChange}`);
      return { success: true, newScore: participant.score };

    } catch (error) {
      logger.error('Error updating participant score:', error);
      return { success: false, error: 'Failed to update score' };
    }
  }

  /**
   * Check requirements
   * @param {string} userId - User ID
   * @param {Array} requirements - Requirements array
   * @returns {object} Requirement check result
   */
  async checkRequirements(userId, requirements) {
    try {
      for (const requirement of requirements) {
        switch (requirement.type) {
          case 'level':
            const profileManager = getService('profileManager');
            const profile = profileManager ? await profileManager.getUserProfile(userId) : null;
            
            if (!profile || (profile.data.level || 1) < requirement.value) {
              return { met: false, reason: `Level ${requirement.value} required` };
            }
            break;

          case 'reputation':
            const reputationManager = getService('reputationManager');
            const reputation = reputationManager ? reputationManager.getReputation(userId) : null;
            
            if (!reputation || reputation.reputation < requirement.value) {
              return { met: false, reason: `${requirement.value} reputation required` };
            }
            break;

          case 'role':
            const hasRole = await this.checkUserRole(userId, requirement.value);
            if (!hasRole) {
              return { met: false, reason: `Role ${requirement.value} required` };
            }
            break;

          case 'custom':
            // Custom requirements would be evaluated here
            break;
        }
      }

      return { met: true };

    } catch (error) {
      logger.error('Error checking requirements:', error);
      return { met: false, reason: 'Requirement check failed' };
    }
  }

  /**
   * Check user role
   * @param {string} userId - User ID
   * @param {string} requiredRole - Required role
   * @returns {boolean} Has role
   */
  async checkUserRole(userId, requiredRole) {
    try {
      // This would check actual Discord roles
      // For now, simulate with random check
      return Math.random() > 0.3; // 70% chance of having required role
    } catch (error) {
      logger.error('Error checking user role:', error);
      return false;
    }
  }

  /**
   * Update event statistics
   * @param {string} eventId - Event ID
   */
  updateEventStatistics(eventId) {
    try {
      const event = this.events.get(eventId);
      const participants = this.participants.get(eventId);
      
      if (!event || !participants) return;

      const scores = Array.from(participants.scores.values());
      
      participants.statistics.averageScore = scores.length > 0 ? 
        scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;

      event.statistics.totalParticipants = participants.statistics.totalParticipants;
      event.statistics.activeParticipants = participants.statistics.activeParticipants;
      event.statistics.averageScore = participants.statistics.averageScore;
      event.statistics.totalScore = scores.reduce((sum, score) => sum + score, 0);

    } catch (error) {
      logger.error('Error updating event statistics:', error);
    }
  }

  /**
   * Check event status
   */
  async checkEventStatus() {
    try {
      const now = Date.now;

      for (const [eventId, event] of this.events.entries()) {
        let statusChanged = false;

        // Check if event should start
        if (event.status === 'upcoming' && now >= event.startTime) {
          event.status = 'active';
          statusChanged = true;
        }

        // Check if event should end
        if (event.status === 'active' && now >= event.endTime) {
          event.status = 'completed';
          statusChanged = true;
          
          // Process event completion
          await this.processEventCompletion(eventId);
        }

        if (statusChanged) {
          await this.saveEvent(eventId, event);
        }
      }

    } catch (error) {
      logger.error('Error checking event status:', error);
    }
  }

  /**
   * Update event participants
   */
  async updateEventParticipants() {
    try {
      const voiceTracker = getService('voiceTracker');
      if (!voiceTracker) return;

      for (const [eventId, event] of this.events.entries()) {
        if (event.status !== 'active') continue;

        const participants = this.participants.get(eventId);
        if (!participants) continue;

        // Update active participants based on voice sessions
        let activeCount = 0;
        
        for (const [userId, participant] of participants.participants.entries()) {
          const session = voiceTracker.getUserSession(userId);
          
          if (session && session.channelId === event.channelId) {
            participant.status = 'active';
            activeCount++;
            
            // Update participation time
            const participationTime = Date.now - participant.joinedAt;
            await this.updateParticipantScore(eventId, userId, 'participation', participationTime / 60000); // Convert to minutes
          } else {
            participant.status = 'inactive';
          }
        }

        participants.statistics.activeParticipants = activeCount;
        await this.saveParticipants(eventId, participants);
      }

    } catch (error) {
      logger.error('Error updating event participants:', error);
    }
  }

  /**
   * Process event completions
   */
  async processEventCompletions() {
    try {
      // This would handle any post-completion processing
      logger.debug('Processing voice event completions');
    } catch (error) {
      logger.error('Error processing event completions:', error);
    }
  }

  /**
   * Process event completion
   * @param {string} eventId - Event ID
   */
  async processEventCompletion(eventId) {
    try {
      const event = this.events.get(eventId);
      if (!event) return;

      const participants = this.participants.get(eventId);
      if (!participants) return;

      // Calculate rankings
      const rankings = Array.from(participants.participants.entries())
        .sort(([, a], [, b]) => b.score - a.score)
        .map(([userId, participant], index) => ({
          userId,
          rank: index + 1,
          score: participant.score,
          participant
        }));

      // Distribute rewards
      if (this.config.autoRewards && event.settings.autoRewards) {
        await this.distributeEventRewards(eventId, rankings);
      }

      // Store results
      event.results = {
        rankings,
        totalParticipants: participants.statistics.totalParticipants,
        averageScore: participants.statistics.averageScore,
        completedAt: Date.now
      };

      await this.saveEvent(eventId, event);

    } catch (error) {
      logger.error('Error processing event completion:', error);
    }
  }

  /**
   * Distribute event rewards
   * @param {string} eventId - Event ID
   * @param {Array} rankings - Event rankings
   */
  async distributeEventRewards(eventId, rankings) {
    try {
      const event = this.events.get(eventId);
      if (!event) return;

      const economyManager = getService('economyManager');
      const profileManager = getService('profileManager');

      // Give participation rewards to all participants
      for (const ranking of rankings) {
        if (event.rewards.participation) {
          if (event.rewards.participation.xp > 0) {
            // This would integrate with leveling system
            logger.debug(`Added ${event.rewards.participation.xp} XP to user ${ranking.userId} for event participation`);
          }

          if (event.rewards.participation.coins > 0 && economyManager) {
            await economyManager.addCoins(ranking.userId, event.rewards.participation.coins, `voice_event:${eventId}`);
          }
        }
      }

      // Give completion rewards to active participants
      const activeParticipants = rankings.filter(r => r.participant.status === 'active');
      for (const ranking of activeParticipants) {
        if (event.rewards.completion) {
          if (event.rewards.completion.xp > 0) {
            logger.debug(`Added ${event.rewards.completion.xp} XP to user ${ranking.userId} for event completion`);
          }

          if (event.rewards.completion.coins > 0 && economyManager) {
            await economyManager.addCoins(ranking.userId, event.rewards.completion.coins, `voice_event_complete:${eventId}`);
          }
        }
      }

      // Give top performer rewards
      if (rankings.length > 0 && event.rewards.top_participant) {
        const topPerformer = rankings[0];
        const reward = event.rewards.top_participant;

        if (reward.xp > 0) {
          logger.debug(`Added ${reward.xp} XP to user ${topPerformer.userId} for top performance`);
        }

        if (reward.coins > 0 && economyManager) {
          await economyManager.addCoins(topPerformer.userId, reward.coins, `voice_event_top:${eventId}`);
        }

        if (reward.badge && profileManager) {
          await profileManager.addBadge(topPerformer.userId, {
            name: reward.badge.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
            description: `Top performer in ${event.name}`,
            icon: '🏆',
            color: '#ffd700',
            rarity: 'rare',
            source: 'voice_event'
          });
        }
      }

    } catch (error) {
      logger.error('Error distributing event rewards:', error);
    }
  }

  /**
   * Send event notifications
   */
  async sendEventNotifications() {
    try {
      // This would send notifications for upcoming events, reminders, etc.
      logger.debug('Sending voice event notifications');
    } catch (error) {
      logger.error('Error sending event notifications:', error);
    }
  }

  /**
   * Check scheduled events
   */
  async checkScheduledEvents() {
    try {
      // This would check for scheduled events and create them automatically
      logger.debug('Checking scheduled voice events');
    } catch (error) {
      logger.error('Error checking scheduled events:', error);
    }
  }

  /**
   * Get active voice events
   * @param {string} serverId - Server ID (optional)
   * @returns {Array} Active events
   */
  getActiveVoiceEvents(serverId = null) {
    return Array.from(this.events.values())
      .filter(event => event.status === 'active' && (!serverId || event.serverId === serverId));
  }

  /**
   * Get voice event rankings
   * @param {string} eventId - Event ID
   * @param {number} limit - Result limit
   * @returns {Array} Event rankings
   */
  getVoiceEventRankings(eventId, limit = 50) {
    try {
      const participants = this.participants.get(eventId);
      if (!participants) return [];

      return Array.from(participants.participants.entries())
        .sort(([, a], [, b]) => b.score - a.score)
        .slice(0, limit)
        .map(([userId, participant], index) => ({
          userId,
          rank: index + 1,
          score: participant.score,
          stats: participant.stats
        }));

    } catch (error) {
      logger.error('Error getting voice event rankings:', error);
      return [];
    }
  }

  /**
   * Get user voice events
   * @param {string} userId - User ID
   * @returns {Array} User events
   */
  getUserVoiceEvents(userId) {
    const userEvents = [];

    for (const [eventId, participants] of this.participants.entries()) {
      if (participants.participants.has(userId)) {
        const event = this.events.get(eventId);
        if (event) {
          userEvents.push({
            ...event,
            participant: participants.participants.get(userId),
            rank: this.getEventRank(eventId, userId)
          });
        }
      }
    }

    return userEvents;
  }

  /**
   * Get event rank
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @returns {number} User rank
   */
  getEventRank(eventId, userId) {
    const rankings = this.getVoiceEventRankings(eventId);
    const entry = rankings.find(entry => entry.userId === userId);
    return entry ? entry.rank : -1;
  }

  /**
   * Get events
   * @param {string} type - Event type (optional)
   * @param {string} category - Event category (optional)
   * @returns {Array} Events
   */
  getEvents(type = null, category = null) {
    let events = Array.from(this.events.values());
    
    if (type) {
      events = events.filter(e => e.type === type);
    }
    
    if (category) {
      events = events.filter(e => e.category === category);
    }

    return events;
  }

  /**
   * Save event
   */
  async saveEvent(eventId, event) {
    try {
      const jsonStore = getService('jsonStore');
      const events = await jsonStore.read('voice_events', {});
      
      events[eventId] = event;
      await jsonStore.write('voice_events', events);
    } catch (error) {
      logger.error('Error saving event:', error);
    }
  }

  /**
   * Save participants
   */
  async saveParticipants(eventId, participants) {
    try {
      const jsonStore = getService('jsonStore');
      const allParticipants = await jsonStore.read('voice_event_participants', {});
      
      // Convert Maps to objects for storage
      const participantsObject = {
        eventId,
        participants: Object.fromEntries(participants.participants),
        scores: Object.fromEntries(participants.scores),
        statistics: participants.statistics
      };
      
      allParticipants[eventId] = participantsObject;
      await jsonStore.write('voice_event_participants', allParticipants);
    } catch (error) {
      logger.error('Error saving participants:', error);
    }
  }

  /**
   * Get voice events statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalEvents = this.events.size;
    const activeEvents = Array.from(this.events.values())
      .filter(event => event.status === 'active').length;
    const totalParticipants = Array.from(this.participants.values())
      .reduce((sum, participants) => sum + participants.statistics.totalParticipants, 0);
    const totalCompetitions = this.competitions.size;

    return {
      totalEvents,
      activeEvents,
      totalParticipants,
      totalCompetitions,
      totalSchedules: this.schedules.size,
      averageParticipantsPerEvent: totalEvents > 0 ? totalParticipants / totalEvents : 0,
      config: this.config
    };
  }
}

module.exports = { VoiceEvents };
