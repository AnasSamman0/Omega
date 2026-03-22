/**
 * =============================================================================
 *  Event Manager
 *  Comprehensive event system with seasonal events, competitions, and rewards
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class EventManager {
  constructor() {
    this.events = new Map(); // eventId -> event data
    this.participants = new Map(); // eventId -> participant data
    this.registrations = new Map(); // eventId -> registration data
    this.rewards = new Map(); // eventId -> reward data
    this.seasonalEvents = new Map(); // seasonId -> seasonal event data
    this.config = {
      enabled: true,
      maxActiveEvents: 10,
      maxParticipantsPerEvent: 1000,
      registrationRequired: true,
      autoRewards: true,
      eventDuration: 86400000, // 24 hours
      reminderInterval: 3600000 // 1 hour
    };
  }

  /**
   * Initialize event manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load events
      await this.loadEvents();
      
      // Load participants
      await this.loadParticipants();
      
      // Load registrations
      await this.loadRegistrations();
      
      // Load rewards
      await this.loadRewards();
      
      // Load seasonal events
      await this.loadSeasonalEvents();
      
      // Setup default seasonal events
      this.setupDefaultSeasonalEvents();
      
      // Setup event intervals
      this.setupEventIntervals();
      
      // Check for automatic events
      await this.checkAutomaticEvents();
      
      logger.info('Event manager initialized');
    } catch (error) {
      logger.error('Failed to initialize event manager:', error);
      throw error;
    }
  }

  /**
   * Load event manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('event_manager_config', {
        enabled: true,
        maxActiveEvents: 10,
        maxParticipantsPerEvent: 1000,
        registrationRequired: true,
        autoRewards: true,
        eventDuration: 86400000,
        reminderInterval: 3600000,
        features: {
          events: true,
          competitions: true,
          seasonal: true,
          daily: true,
          weekly: true,
          monthly: true
        },
        events: {
          gaming: true,
          social: true,
          creative: true,
          educational: true,
          community: true
        },
        competitions: {
          leaderboards: true,
          scoring: true,
          rewards: true,
          brackets: true,
          tournaments: true
        },
        rewards: {
          coins: true,
          xp: true,
          badges: true,
          titles: true,
          items: true,
          privileges: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Event manager configuration loaded');
    } catch (error) {
      logger.error('Error loading event manager configuration:', error);
    }
  }

  /**
   * Load events
   */
  async loadEvents() {
    try {
      const jsonStore = getService('jsonStore');
      const events = await jsonStore.read('event_manager_events', {});
      
      for (const [eventId, eventData] of Object.entries(events)) {
        this.events.set(eventId, eventData);
      }
      
      logger.debug(`Loaded ${this.events.size} events`);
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
      const participants = await jsonStore.read('event_participants', {});
      
      for (const [eventId, participantData] of Object.entries(participants)) {
        this.participants.set(eventId, participantData);
      }
      
      logger.debug(`Loaded participants for ${this.participants.size} events`);
    } catch (error) {
      logger.error('Error loading participants:', error);
    }
  }

  /**
   * Load registrations
   */
  async loadRegistrations() {
    try {
      const jsonStore = getService('jsonStore');
      const registrations = await jsonStore.read('event_registrations', {});
      
      for (const [eventId, registrationData] of Object.entries(registrations)) {
        this.registrations.set(eventId, registrationData);
      }
      
      logger.debug(`Loaded registrations for ${this.registrations.size} events`);
    } catch (error) {
      logger.error('Error loading registrations:', error);
    }
  }

  /**
   * Load rewards
   */
  async loadRewards() {
    try {
      const jsonStore = getService('jsonStore');
      const rewards = await jsonStore.read('event_rewards', {});
      
      for (const [eventId, rewardData] of Object.entries(rewards)) {
        this.rewards.set(eventId, rewardData);
      }
      
      logger.debug(`Loaded rewards for ${this.rewards.size} events`);
    } catch (error) {
      logger.error('Error loading rewards:', error);
    }
  }

  /**
   * Load seasonal events
   */
  async loadSeasonalEvents() {
    try {
      const jsonStore = getService('jsonStore');
      const seasonalEvents = await jsonStore.read('seasonal_events', {});
      
      for (const [seasonId, seasonData] of Object.entries(seasonalEvents)) {
        this.seasonalEvents.set(seasonId, seasonData);
      }
      
      logger.debug(`Loaded ${this.seasonalEvents.size} seasonal events`);
    } catch (error) {
      logger.error('Error loading seasonal events:', error);
    }
  }

  /**
   * Setup default seasonal events
   */
  setupDefaultSeasonalEvents() {
    // Winter events
    this.addSeasonalEvent('winter', {
      name: 'Winter Festival',
      description: 'Celebrate the winter season with special events',
      season: 'winter',
      months: [12, 1, 2],
      events: [
        {
          name: 'Snowball Fight',
          type: 'competition',
          description: 'Virtual snowball fight competition',
          duration: 86400000, // 1 day
          maxParticipants: 100,
          rewards: {
            1: { coins: 1000, xp: 500, badge: 'snowball_champion' },
            2: { coins: 500, xp: 250, badge: 'snowball_master' },
            3: { coins: 250, xp: 125, badge: 'snowball_participant' }
          }
        },
        {
          name: 'Winter Quest',
          type: 'quest',
          description: 'Complete winter-themed quests',
          duration: 604800000, // 1 week
          maxParticipants: 200,
          rewards: {
            completion: { coins: 750, xp: 375, badge: 'winter_quester' }
          }
        }
      ],
      created: Date.now,
      active: true
    });

    // Spring events
    this.addSeasonalEvent('spring', {
      name: 'Spring Celebration',
      description: 'Welcome spring with fresh events',
      season: 'spring',
      months: [3, 4, 5],
      events: [
        {
          name: 'Easter Egg Hunt',
          type: 'scavenger',
          description: 'Find hidden Easter eggs',
          duration: 86400000, // 1 day
          maxParticipants: 150,
          rewards: {
            1: { coins: 800, xp: 400, badge: 'egg_hunter' },
            2: { coins: 400, xp: 200, badge: 'egg_finder' },
            3: { coins: 200, xp: 100, badge: 'egg_participant' }
          }
        },
        {
          name: 'Spring Growth',
          type: 'community',
          description: 'Community growth challenge',
          duration: 1209600000, // 2 weeks
          maxParticipants: 300,
          rewards: {
            participation: { coins: 300, xp: 150, badge: 'spring_helper' }
          }
        }
      ],
      created: Date.now,
      active: true
    });

    // Summer events
    this.addSeasonalEvent('summer', {
      name: 'Summer Festival',
      description: 'Summer fun events and competitions',
      season: 'summer',
      months: [6, 7, 8],
      events: [
        {
          name: 'Summer Games',
          type: 'competition',
          description: 'Multi-game summer competition',
          duration: 172800000, // 2 days
          maxParticipants: 200,
          rewards: {
            1: { coins: 1500, xp: 750, badge: 'summer_champion' },
            2: { coins: 750, xp: 375, badge: 'summer_master' },
            3: { coins: 375, xp: 188, badge: 'summer_participant' }
          }
        },
        {
          name: 'Beach Party',
          type: 'social',
          description: 'Social beach party event',
          duration: 43200000, // 12 hours
          maxParticipants: 100,
          rewards: {
            participation: { coins: 200, xp: 100, badge: 'beach_goer' }
          }
        }
      ],
      created: Date.now,
      active: true
    });

    // Fall events
    this.addSeasonalEvent('fall', {
      name: 'Autumn Harvest',
      description: 'Fall harvest events and activities',
      season: 'fall',
      months: [9, 10, 11],
      events: [
        {
          name: 'Pumpkin Carving',
          type: 'creative',
          description: 'Creative pumpkin carving contest',
          duration: 86400000, // 1 day
          maxParticipants: 100,
          rewards: {
            1: { coins: 600, xp: 300, badge: 'pumpkin_artist' },
            2: { coins: 300, xp: 150, badge: 'pumpkin_carver' },
            3: { coins: 150, xp: 75, badge: 'pumpkin_helper' }
          }
        },
        {
          name: 'Harvest Festival',
          type: 'community',
          description: 'Community harvest celebration',
          duration: 86400000, // 1 day
          maxParticipants: 250,
          rewards: {
            participation: { coins: 250, xp: 125, badge: 'harvester' }
          }
        }
      ],
      created: Date.now,
      active: true
    });

    logger.debug('Setup default seasonal events');
  }

  /**
   * Setup event intervals
   */
  setupEventIntervals() {
    // Check event status
    setInterval(() => {
      this.checkEventStatus();
    }, 60000); // Every minute

    // Send event reminders
    setInterval(() => {
      this.sendEventReminders();
    }, this.config.reminderInterval);

    // Process event completions
    setInterval(() => {
      this.processEventCompletions();
    }, 300000); // Every 5 minutes

    // Check for seasonal events
    setInterval(() => {
      this.checkSeasonalEvents();
    }, 3600000); // Every hour
  }

  /**
   * Add seasonal event
   * @param {string} seasonId - Season ID
   * @param {object} season - Season data
   */
  addSeasonalEvent(seasonId, season) {
    try {
      const seasonData = {
        id: seasonId,
        name: season.name,
        description: season.description,
        season: season.season,
        months: season.months,
        events: season.events || [],
        created: season.created || Date.now,
        active: season.active !== false
      };

      this.seasonalEvents.set(seasonId, seasonData);
      logger.info(`Added seasonal event: ${seasonId}`);

    } catch (error) {
      logger.error('Error adding seasonal event:', error);
    }
  }

  /**
   * Create event
   * @param {string} serverId - Server ID
   * @param {object} eventData - Event data
   * @returns {object} Creation result
   */
  async createEvent(serverId, eventData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Event system disabled' };
      }

      // Check active event limit
      const activeEvents = Array.from(this.events.values())
        .filter(event => event.serverId === serverId && event.status === 'active');
      
      if (activeEvents.length >= this.config.maxActiveEvents) {
        return { success: false, error: 'Maximum active events reached' };
      }

      const eventId = `event_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      
      const event = {
        id: eventId,
        serverId,
        name: eventData.name,
        description: eventData.description,
        type: eventData.type || 'competition',
        category: eventData.category || 'general',
        startTime: eventData.startTime || Date.now,
        endTime: eventData.endTime || Date.now + this.config.eventDuration,
        maxParticipants: eventData.maxParticipants || this.config.maxParticipantsPerEvent,
        registrationRequired: eventData.registrationRequired !== false,
        rules: eventData.rules || [],
        requirements: eventData.requirements || [],
        rewards: eventData.rewards || {},
        status: 'upcoming',
        created: Date.now,
        createdBy: eventData.createdBy,
        settings: {
          autoRewards: eventData.autoRewards !== false,
          allowLateJoin: eventData.allowLateJoin || false,
          showLeaderboard: eventData.showLeaderboard !== false,
          private: eventData.private || false
        }
      };

      this.events.set(eventId, event);
      
      // Initialize participant tracking
      this.participants.set(eventId, {
        eventId,
        participants: new Map(),
        scores: new Map(),
        stats: {
          totalParticipants: 0,
          activeParticipants: 0,
          averageScore: 0
        }
      });

      // Initialize registration tracking
      this.registrations.set(eventId, {
        eventId,
        registrations: new Map(),
        waitlist: new Map(),
        stats: {
          totalRegistrations: 0,
          waitlistCount: 0
        }
      });

      await this.saveEvent(eventId, event);

      logger.info(`Created event: ${eventId} for server ${serverId}`);
      return { success: true, eventId };

    } catch (error) {
      logger.error('Error creating event:', error);
      return { success: false, error: 'Failed to create event' };
    }
  }

  /**
   * Register for event
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @param {object} registrationData - Registration data
   * @returns {object} Registration result
   */
  async registerForEvent(eventId, userId, registrationData = {}) {
    try {
      const event = this.events.get(eventId);
      if (!event) {
        return { success: false, error: 'Event not found' };
      }

      if (event.status !== 'upcoming' && event.status !== 'active') {
        return { success: false, error: 'Event not accepting registrations' };
      }

      const registrations = this.registrations.get(eventId);
      if (!registrations) {
        return { success: false, error: 'Registration data not found' };
      }

      // Check if already registered
      if (registrations.registrations.has(userId)) {
        return { success: false, error: 'Already registered' };
      }

      // Check requirements
      const requirementCheck = await this.checkRequirements(userId, event.requirements);
      if (!requirementCheck.met) {
        return { success: false, error: requirementCheck.reason };
      }

      // Check participant limit
      if (registrations.registrations.size >= event.maxParticipants) {
        if (!event.settings.allowLateJoin) {
          return { success: false, error: 'Event full' };
        }
        
        // Add to waitlist
        registrations.waitlist.set(userId, {
          userId,
          registeredAt: Date.now,
          data: registrationData
        });
        registrations.stats.waitlistCount++;
        
        await this.saveRegistrations(eventId, registrations);
        return { success: true, waitlisted: true };
      }

      // Register user
      const registration = {
        userId,
        registeredAt: Date.now,
        data: registrationData,
        status: 'registered'
      };

      registrations.registrations.set(userId, registration);
      registrations.stats.totalRegistrations++;

      await this.saveRegistrations(eventId, registrations);

      logger.info(`User ${userId} registered for event ${eventId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error registering for event:', error);
      return { success: false, error: 'Failed to register' };
    }
  }

  /**
   * Join event
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @returns {object} Join result
   */
  async joinEvent(eventId, userId) {
    try {
      const event = this.events.get(eventId);
      if (!event) {
        return { success: false, error: 'Event not found' };
      }

      if (event.status !== 'active') {
        return { success: false, error: 'Event not active' };
      }

      // Check if registration is required
      if (event.registrationRequired) {
        const registrations = this.registrations.get(eventId);
        if (!registrations || !registrations.registrations.has(userId)) {
          return { success: false, error: 'Registration required' };
        }
      }

      const participants = this.participants.get(eventId);
      if (!participants) {
        return { success: false, error: 'Participant data not found' };
      }

      // Check if already joined
      if (participants.participants.has(userId)) {
        return { success: false, error: 'Already joined' };
      }

      // Add participant
      const participant = {
        userId,
        joinedAt: Date.now,
        score: 0,
        stats: {
          actions: 0,
          completions: 0,
          timeSpent: 0
        },
        data: {}
      };

      participants.participants.set(userId, participant);
      participants.stats.totalParticipants++;
      participants.stats.activeParticipants++;

      await this.saveParticipants(eventId, participants);

      logger.info(`User ${userId} joined event ${eventId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error joining event:', error);
      return { success: false, error: 'Failed to join event' };
    }
  }

  /**
   * Update participant score
   * @param {string} eventId - Event ID
   * @param {string} userId - User ID
   * @param {number} score - Score to add
   * @param {object} data - Additional data
   * @returns {object} Update result
   */
  async updateParticipantScore(eventId, userId, score, data = {}) {
    try {
      const participants = this.participants.get(eventId);
      if (!participants) {
        return { success: false, error: 'Event not found' };
      }

      const participant = participants.participants.get(userId);
      if (!participant) {
        return { success: false, error: 'Participant not found' };
      }

      // Update score
      participant.score += score;
      participant.stats.actions++;
      
      // Update additional data
      Object.assign(participant.data, data);

      // Update scores map
      participants.scores.set(userId, participant.score);

      // Update statistics
      this.updateEventStatistics(eventId);

      await this.saveParticipants(eventId, participants);

      logger.debug(`Updated score for user ${userId} in event ${eventId}: +${score}`);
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
            // This would check Discord roles
            // For now, simulate with random check
            if (Math.random() > 0.7) { // 30% chance of having required role
              return { met: false, reason: `Role ${requirement.value} required` };
            }
            break;

          case 'coins':
            const economyManager = getService('economyManager');
            const balance = economyManager ? await economyManager.getBalance(userId) : 0;
            
            if (balance < requirement.value) {
              return { met: false, reason: `${requirement.value} coins required` };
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
   * Update event statistics
   * @param {string} eventId - Event ID
   */
  updateEventStatistics(eventId) {
    try {
      const participants = this.participants.get(eventId);
      if (!participants) return;

      const scores = Array.from(participants.scores.values());
      
      participants.stats.averageScore = scores.length > 0 ? 
        scores.reduce((sum, score) => sum + score, 0) / scores.length : 0;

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
          
          // Auto-join registered participants
          if (!event.registrationRequired) {
            await this.autoJoinParticipants(eventId);
          }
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
   * Auto-join participants
   * @param {string} eventId - Event ID
   */
  async autoJoinParticipants(eventId) {
    try {
      const registrations = this.registrations.get(eventId);
      if (!registrations) return;

      for (const [userId, registration] of registrations.registrations.entries()) {
        await this.joinEvent(eventId, userId);
      }

    } catch (error) {
      logger.error('Error auto-joining participants:', error);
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
      this.rewards.set(eventId, {
        eventId,
        rankings,
        totalParticipants: participants.stats.totalParticipants,
        averageScore: participants.stats.averageScore,
        completedAt: Date.now
      });

      await this.saveRewards(eventId, this.rewards.get(eventId));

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

      for (const ranking of rankings) {
        let rewards = {};

        // Check rank-based rewards
        for (const [rank, reward] of Object.entries(event.rewards)) {
          if (parseInt(rank) === ranking.rank) {
            rewards = reward;
            break;
          }
        }

        // Apply coin rewards
        if (rewards.coins && economyManager) {
          await economyManager.addCoins(ranking.userId, rewards.coins, `event_reward:${eventId}`);
        }

        // Apply XP rewards
        if (rewards.xp) {
          // This would integrate with leveling system
          logger.debug(`Added ${rewards.xp} XP to user ${ranking.userId} for event ${eventId}`);
        }

        // Apply badge rewards
        if (rewards.badge && profileManager) {
          await profileManager.addBadge(ranking.userId, {
            name: rewards.badge.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase()),
            description: `Awarded for ${ranking.rank} place in ${event.name}`,
            icon: '🏆',
            color: '#ffd700',
            rarity: 'rare',
            source: 'event'
          });
        }

        // Apply title rewards
        if (rewards.title && profileManager) {
          await profileManager.addTitle(ranking.userId, {
            name: rewards.title,
            description: `Title for ${ranking.rank} place in ${event.name}`,
            color: '#ffffff',
            source: 'event'
          });
        }
      }

    } catch (error) {
      logger.error('Error distributing event rewards:', error);
    }
  }

  /**
   * Send event reminders
   */
  async sendEventReminders() {
    try {
      const now = Date.now;
      const reminderWindow = this.config.reminderInterval * 2; // 2 hours

      for (const [eventId, event] of this.events.entries()) {
        if (event.status !== 'upcoming') continue;

        const timeUntilStart = event.startTime - now;
        
        // Send reminder if event starts within reminder window
        if (timeUntilStart > 0 && timeUntilStart <= reminderWindow) {
          await this.sendEventReminder(eventId);
        }
      }

    } catch (error) {
      logger.error('Error sending event reminders:', error);
    }
  }

  /**
   * Send event reminder
   * @param {string} eventId - Event ID
   */
  async sendEventReminder(eventId) {
    try {
      const event = this.events.get(eventId);
      if (!event) return;

      const registrations = this.registrations.get(eventId);
      if (!registrations) return;

      // This would send Discord messages to registered users
      logger.info(`Sending reminder for event ${eventId} to ${registrations.registrations.size} users`);

    } catch (error) {
      logger.error('Error sending event reminder:', error);
    }
  }

  /**
   * Process event completions
   */
  async processEventCompletions() {
    try {
      // This would handle any post-completion processing
      logger.debug('Processing event completions');
    } catch (error) {
      logger.error('Error processing event completions:', error);
    }
  }

  /**
   * Check seasonal events
   */
  async checkSeasonalEvents() {
    try {
      const currentMonth = new Date().getMonth() + 1; // 1-12
      
      for (const [seasonId, season] of this.seasonalEvents.entries()) {
        if (season.months.includes(currentMonth) && season.active) {
          // Check if seasonal events should be activated
          await this.activateSeasonalEvents(seasonId);
        }
      }

    } catch (error) {
      logger.error('Error checking seasonal events:', error);
    }
  }

  /**
   * Activate seasonal events
   * @param {string} seasonId - Season ID
   */
  async activateSeasonalEvents(seasonId) {
    try {
      const season = this.seasonalEvents.get(seasonId);
      if (!season) return;

      // This would activate seasonal events for the current season
      logger.info(`Activating seasonal events for ${season.name}`);

    } catch (error) {
      logger.error('Error activating seasonal events:', error);
    }
  }

  /**
   * Check automatic events
   */
  async checkAutomaticEvents() {
    try {
      // Create daily events
      await this.createDailyEvents();
      
      // Create weekly events
      await this.createWeeklyEvents();
      
    } catch (error) {
      logger.error('Error checking automatic events:', error);
    }
  }

  /**
   * Create daily events
   */
  async createDailyEvents() {
    try {
      // This would create automatic daily events
      logger.debug('Creating daily events');
    } catch (error) {
      logger.error('Error creating daily events:', error);
    }
  }

  /**
   * Create weekly events
   */
  async createWeeklyEvents() {
    try {
      // This would create automatic weekly events
      logger.debug('Creating weekly events');
    } catch (error) {
      logger.error('Error creating weekly events:', error);
    }
  }

  /**
   * Get event leaderboard
   * @param {string} eventId - Event ID
   * @param {number} limit - Result limit
   * @returns {Array} Leaderboard entries
   */
  getEventLeaderboard(eventId, limit = 50) {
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
      logger.error('Error getting event leaderboard:', error);
      return [];
    }
  }

  /**
   * Get active events
   * @param {string} serverId - Server ID (optional)
   * @returns {Array} Active events
   */
  getActiveEvents(serverId = null) {
    return Array.from(this.events.values())
      .filter(event => event.status === 'active' && (!serverId || event.serverId === serverId));
  }

  /**
   * Get user events
   * @param {string} userId - User ID
   * @returns {Array} User events
   */
  getUserEvents(userId) {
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
    const leaderboard = this.getEventLeaderboard(eventId);
    const entry = leaderboard.find(entry => entry.userId === userId);
    return entry ? entry.rank : -1;
  }

  /**
   * Save event
   */
  async saveEvent(eventId, event) {
    try {
      const jsonStore = getService('jsonStore');
      const events = await jsonStore.read('event_manager_events', {});
      
      events[eventId] = event;
      await jsonStore.write('event_manager_events', events);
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
      const allParticipants = await jsonStore.read('event_participants', {});
      
      allParticipants[eventId] = participants;
      await jsonStore.write('event_participants', allParticipants);
    } catch (error) {
      logger.error('Error saving participants:', error);
    }
  }

  /**
   * Save registrations
   */
  async saveRegistrations(eventId, registrations) {
    try {
      const jsonStore = getService('jsonStore');
      const allRegistrations = await jsonStore.read('event_registrations', {});
      
      allRegistrations[eventId] = registrations;
      await jsonStore.write('event_registrations', allRegistrations);
    } catch (error) {
      logger.error('Error saving registrations:', error);
    }
  }

  /**
   * Save rewards
   */
  async saveRewards(eventId, rewards) {
    try {
      const jsonStore = getService('jsonStore');
      const allRewards = await jsonStore.read('event_rewards', {});
      
      allRewards[eventId] = rewards;
      await jsonStore.write('event_rewards', allRewards);
    } catch (error) {
      logger.error('Error saving rewards:', error);
    }
  }

  /**
   * Get event manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalEvents = this.events.size;
    const activeEvents = Array.from(this.events.values())
      .filter(event => event.status === 'active').length;
    const totalParticipants = Array.from(this.participants.values())
      .reduce((sum, participants) => sum + participants.stats.totalParticipants, 0);
    const totalRegistrations = Array.from(this.registrations.values())
      .reduce((sum, registrations) => sum + registrations.stats.totalRegistrations, 0);

    return {
      totalEvents,
      activeEvents,
      totalParticipants,
      totalRegistrations,
      totalSeasonalEvents: this.seasonalEvents.size,
      totalRewards: this.rewards.size,
      averageParticipantsPerEvent: totalEvents > 0 ? totalParticipants / totalEvents : 0,
      config: this.config
    };
  }
}

module.exports = { EventManager };
