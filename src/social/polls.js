/**
 * =============================================================================
 *  Poll Manager
 *  Advanced polling system with multiple question types, voting, and results
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class PollManager {
  constructor() {
    this.polls = new Map(); // pollId -> poll data
    this.votes = new Map(); // pollId -> vote data
    this.templates = new Map(); // templateId -> poll template
    this.results = new Map(); // pollId -> poll results
    this.config = {
      enabled: true,
      maxActivePolls: 20,
      maxOptions: 10,
      minOptions: 2,
      voteCooldown: 300000, // 5 minutes
      anonymousVoting: false,
      publicResults: true,
      allowChangeVote: true
    };
  }

  /**
   * Initialize poll manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load polls
      await this.loadPolls();
      
      // Load votes
      await this.loadVotes();
      
      // Load templates
      await this.loadTemplates();
      
      // Load results
      await this.loadResults();
      
      // Setup default templates
      this.setupDefaultTemplates();
      
      // Setup poll intervals
      this.setupPollIntervals();
      
      logger.info('Poll manager initialized');
    } catch (error) {
      logger.error('Failed to initialize poll manager:', error);
      throw error;
    }
  }

  /**
   * Load poll manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('poll_manager_config', {
        enabled: true,
        maxActivePolls: 20,
        maxOptions: 10,
        minOptions: 2,
        voteCooldown: 300000,
        anonymousVoting: false,
        publicResults: true,
        allowChangeVote: true,
        features: {
          polls: true,
          voting: true,
          results: true,
          templates: true,
          analytics: true
        },
        polls: {
          single_choice: true,
          multiple_choice: true,
          ranking: true,
          rating: true,
          text: true,
          image: true
        },
        voting: {
          anonymous: true,
          public: true,
          change_vote: true,
          cooldown: true,
          restrictions: true
        },
        results: {
          real_time: true,
          detailed: true,
          charts: true,
          export: true,
          analytics: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Poll manager configuration loaded');
    } catch (error) {
      logger.error('Error loading poll manager configuration:', error);
    }
  }

  /**
   * Load polls
   */
  async loadPolls() {
    try {
      const jsonStore = getService('jsonStore');
      const polls = await jsonStore.read('poll_manager_polls', {});
      
      for (const [pollId, pollData] of Object.entries(polls)) {
        this.polls.set(pollId, pollData);
      }
      
      logger.debug(`Loaded ${this.polls.size} polls`);
    } catch (error) {
      logger.error('Error loading polls:', error);
    }
  }

  /**
   * Load votes
   */
  async loadVotes() {
    try {
      const jsonStore = getService('jsonStore');
      const votes = await jsonStore.read('poll_votes', {});
      
      for (const [pollId, voteData] of Object.entries(votes)) {
        this.votes.set(pollId, voteData);
      }
      
      logger.debug(`Loaded votes for ${this.votes.size} polls`);
    } catch (error) {
      logger.error('Error loading votes:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('poll_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} poll templates`);
    } catch (error) {
      logger.error('Error loading templates:', error);
    }
  }

  /**
   * Load results
   */
  async loadResults() {
    try {
      const jsonStore = getService('jsonStore');
      const results = await jsonStore.read('poll_results', {});
      
      for (const [pollId, resultData] of Object.entries(results)) {
        this.results.set(pollId, resultData);
      }
      
      logger.debug(`Loaded results for ${this.results.size} polls`);
    } catch (error) {
      logger.error('Error loading results:', error);
    }
  }

  /**
   * Setup default templates
   */
  setupDefaultTemplates() {
    // Single choice template
    this.addTemplate('single_choice', {
      name: 'Single Choice Poll',
      description: 'Choose one option from multiple choices',
      type: 'single_choice',
      settings: {
        minOptions: 2,
        maxOptions: 10,
        allowMultiple: false,
        showResults: true,
        anonymous: false
      },
      display: {
        type: 'buttons',
        layout: 'vertical',
        showPercentages: true,
        showVoteCount: true
      }
    });

    // Multiple choice template
    this.addTemplate('multiple_choice', {
      name: 'Multiple Choice Poll',
      description: 'Choose multiple options',
      type: 'multiple_choice',
      settings: {
        minOptions: 2,
        maxOptions: 10,
        allowMultiple: true,
        maxSelections: 5,
        showResults: true,
        anonymous: false
      },
      display: {
        type: 'checkboxes',
        layout: 'vertical',
        showPercentages: true,
        showVoteCount: true
      }
    });

    // Ranking template
    this.addTemplate('ranking', {
      name: 'Ranking Poll',
      description: 'Rank options in order of preference',
      type: 'ranking',
      settings: {
        minOptions: 2,
        maxOptions: 8,
        allowMultiple: false,
        showResults: true,
        anonymous: false
      },
      display: {
        type: 'dropdown',
        layout: 'vertical',
        showPercentages: false,
        showVoteCount: true
      }
    });

    // Rating template
    this.addTemplate('rating', {
      name: 'Rating Poll',
      description: 'Rate on a scale',
      type: 'rating',
      settings: {
        minRating: 1,
        maxRating: 5,
        allowDecimal: false,
        showResults: true,
        anonymous: false
      },
      display: {
        type: 'stars',
        layout: 'horizontal',
        showAverage: true,
        showDistribution: true
      }
    });

    // Yes/No template
    this.addTemplate('yes_no', {
      name: 'Yes/No Poll',
      description: 'Simple yes or no question',
      type: 'single_choice',
      settings: {
        minOptions: 2,
        maxOptions: 2,
        allowMultiple: false,
        showResults: true,
        anonymous: false
      },
      display: {
        type: 'buttons',
        layout: 'horizontal',
        showPercentages: true,
        showVoteCount: true
      }
    });

    logger.debug('Setup default poll templates');
  }

  /**
   * Setup poll intervals
   */
  setupPollIntervals() {
    // Update poll results
    setInterval(() => {
      this.updatePollResults();
    }, 30000); // Every 30 seconds

    // Clean up expired polls
    setInterval(() => {
      this.cleanupExpiredPolls();
    }, 3600000); // Every hour

    // Generate poll analytics
    setInterval(() => {
      this.generatePollAnalytics();
    }, 600000); // Every 10 minutes
  }

  /**
   * Add poll template
   * @param {string} templateId - Template ID
   * @param {object} template - Template data
   */
  addTemplate(templateId, template) {
    try {
      const templateData = {
        id: templateId,
        name: template.name,
        description: template.description,
        type: template.type,
        settings: template.settings || {},
        display: template.display || {},
        created: Date.now,
        active: true
      };

      this.templates.set(templateId, templateData);
      logger.info(`Added poll template: ${templateId}`);

    } catch (error) {
      logger.error('Error adding poll template:', error);
    }
  }

  /**
   * Create poll
   * @param {string} serverId - Server ID
   * @param {string} channelId - Channel ID
   * @param {object} pollData - Poll data
   * @returns {object} Creation result
   */
  async createPoll(serverId, channelId, pollData) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Poll system disabled' };
      }

      // Check active poll limit
      const activePolls = Array.from(this.polls.values())
        .filter(poll => poll.serverId === serverId && poll.status === 'active');
      
      if (activePolls.length >= this.config.maxActivePolls) {
        return { success: false, error: 'Maximum active polls reached' };
      }

      // Validate poll data
      const validation = this.validatePollData(pollData);
      if (!validation.valid) {
        return { success: false, error: validation.errors };
      }

      const pollId = `poll_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      
      const poll = {
        id: pollId,
        serverId,
        channelId,
        title: pollData.title,
        description: pollData.description || '',
        type: pollData.type || 'single_choice',
        options: pollData.options || [],
        settings: {
          anonymous: pollData.anonymous || this.config.anonymousVoting,
          publicResults: pollData.publicResults !== false,
          allowChangeVote: pollData.allowChangeVote !== false,
          endTime: pollData.endTime || Date.now + (24 * 60 * 60 * 1000), // 24 hours default
          minVotes: pollData.minVotes || 0,
          requireRole: pollData.requireRole || null
        },
        created: Date.now,
        createdBy: pollData.createdBy,
        status: 'active',
        statistics: {
          totalVotes: 0,
          uniqueVoters: 0,
          averageRating: 0,
          participationRate: 0
        }
      };

      this.polls.set(pollId, poll);
      
      // Initialize vote tracking
      this.votes.set(pollId, {
        pollId,
        votes: new Map(),
        uniqueVoters: new Set(),
        lastUpdated: Date.now
      });

      // Initialize results tracking
      this.results.set(pollId, {
        pollId,
        results: new Map(),
        analytics: {
          votesOverTime: [],
          participationByHour: {},
          optionPerformance: new Map()
        },
        lastCalculated: Date.now
      });

      await this.savePoll(pollId, poll);

      logger.info(`Created poll: ${pollId} in channel ${channelId}`);
      return { success: true, pollId };

    } catch (error) {
      logger.error('Error creating poll:', error);
      return { success: false, error: 'Failed to create poll' };
    }
  }

  /**
   * Validate poll data
   * @param {object} pollData - Poll data
   * @returns {object} Validation result
   */
  validatePollData(pollData) {
    try {
      const errors = [];

      // Check title
      if (!pollData.title || typeof pollData.title !== 'string') {
        errors.push('Title is required and must be text');
      }

      // Check options
      if (!Array.isArray(pollData.options)) {
        errors.push('Options must be an array');
      } else {
        if (pollData.options.length < this.config.minOptions) {
          errors.push(`Minimum ${this.config.minOptions} options required`);
        }
        
        if (pollData.options.length > this.config.maxOptions) {
          errors.push(`Maximum ${this.config.maxOptions} options allowed`);
        }

        // Check option format
        for (const [index, option] of pollData.options.entries()) {
          if (!option.id || !option.text) {
            errors.push(`Option ${index + 1} must have id and text`);
          }
        }
      }

      // Check type
      const validTypes = ['single_choice', 'multiple_choice', 'ranking', 'rating'];
      if (pollData.type && !validTypes.includes(pollData.type)) {
        errors.push('Invalid poll type');
      }

      return {
        valid: errors.length === 0,
        errors
      };

    } catch (error) {
      logger.error('Error validating poll data:', error);
      return { valid: false, errors: ['Validation failed'] };
    }
  }

  /**
   * Vote in poll
   * @param {string} pollId - Poll ID
   * @param {string} userId - User ID
   * @param {Array} selectedOptions - Selected option IDs
   * @returns {object} Vote result
   */
  async voteInPoll(pollId, userId, selectedOptions) {
    try {
      const poll = this.polls.get(pollId);
      if (!poll) {
        return { success: false, error: 'Poll not found' };
      }

      if (poll.status !== 'active') {
        return { success: false, error: 'Poll is not active' };
      }

      // Check if poll has ended
      if (Date.now > poll.settings.endTime) {
        return { success: false, error: 'Poll has ended' };
      }

      // Check cooldown
      const lastVote = this.getUserLastVote(pollId, userId);
      if (lastVote && Date.now - lastVote.timestamp < this.config.voteCooldown) {
        return { success: false, error: 'Vote cooldown active' };
      }

      // Check role requirements
      if (poll.settings.requireRole) {
        const hasRole = await this.checkUserRole(userId, poll.settings.requireRole);
        if (!hasRole) {
          return { success: false, error: 'Insufficient permissions' };
        }
      }

      // Validate selected options
      const optionValidation = this.validateSelectedOptions(poll, selectedOptions);
      if (!optionValidation.valid) {
        return { success: false, error: optionValidation.error };
      }

      const votes = this.votes.get(pollId);
      if (!votes) {
        return { success: false, error: 'Vote data not found' };
      }

      // Remove previous vote if changing vote is allowed
      let previousVote = null;
      if (poll.settings.allowChangeVote && votes.votes.has(userId)) {
        previousVote = votes.votes.get(userId);
      }

      // Record vote
      const vote = {
        userId,
        selectedOptions,
        timestamp: Date.now,
        anonymous: poll.settings.anonymous,
        changed: previousVote !== null
      };

      votes.votes.set(userId, vote);
      votes.uniqueVoters.add(userId);
      votes.lastUpdated = Date.now;

      // Update poll statistics
      this.updatePollStatistics(pollId, previousVote, vote);

      // Update results
      await this.updatePollResults(pollId);

      await this.saveVotes(pollId, votes);

      logger.info(`User ${userId} voted in poll ${pollId}`);
      return { success: true, vote };

    } catch (error) {
      logger.error('Error voting in poll:', error);
      return { success: false, error: 'Failed to vote' };
    }
  }

  /**
   * Get user last vote
   * @param {string} pollId - Poll ID
   * @param {string} userId - User ID
   * @returns {object|null} Last vote
   */
  getUserLastVote(pollId, userId) {
    const votes = this.votes.get(pollId);
    return votes ? votes.votes.get(userId) : null;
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
   * Validate selected options
   * @param {object} poll - Poll data
   * @param {Array} selectedOptions - Selected options
   * @returns {object} Validation result
   */
  validateSelectedOptions(poll, selectedOptions) {
    try {
      if (!Array.isArray(selectedOptions)) {
        return { valid: false, error: 'Selected options must be an array' };
      }

      // Check if options exist
      const pollOptionIds = poll.options.map(opt => opt.id);
      for (const optionId of selectedOptions) {
        if (!pollOptionIds.includes(optionId)) {
          return { valid: false, error: 'Invalid option selected' };
        }
      }

      // Check selection limits based on poll type
      switch (poll.type) {
        case 'single_choice':
          if (selectedOptions.length !== 1) {
            return { valid: false, error: 'Must select exactly one option' };
          }
          break;

        case 'multiple_choice':
          if (selectedOptions.length === 0) {
            return { valid: false, error: 'Must select at least one option' };
          }
          // Could add max selections limit here
          break;

        case 'ranking':
          if (selectedOptions.length !== poll.options.length) {
            return { valid: false, error: 'Must rank all options' };
          }
          break;

        case 'rating':
          if (selectedOptions.length !== 1) {
            return { valid: false, error: 'Must select exactly one rating' };
          }
          const rating = parseInt(selectedOptions[0]);
          if (isNaN(rating) || rating < 1 || rating > 5) {
            return { valid: false, error: 'Invalid rating' };
          }
          break;
      }

      return { valid: true };

    } catch (error) {
      logger.error('Error validating selected options:', error);
      return { valid: false, error: 'Validation failed' };
    }
  }

  /**
   * Update poll statistics
   * @param {string} pollId - Poll ID
   * @param {object} previousVote - Previous vote
   * @param {object} newVote - New vote
   */
  updatePollStatistics(pollId, previousVote, newVote) {
    try {
      const poll = this.polls.get(pollId);
      if (!poll) return;

      const votes = this.votes.get(pollId);
      if (!votes) return;

      // Update total votes
      if (!previousVote) {
        poll.statistics.totalVotes++;
      }

      // Update unique voters
      poll.statistics.uniqueVoters = votes.uniqueVoters.size;

      // Calculate participation rate (would need server member count)
      poll.statistics.participationRate = 0; // Placeholder

      // Calculate average rating for rating polls
      if (poll.type === 'rating') {
        let totalRating = 0;
        let ratingCount = 0;

        for (const vote of votes.votes.values()) {
          const rating = parseInt(vote.selectedOptions[0]);
          if (!isNaN(rating)) {
            totalRating += rating;
            ratingCount++;
          }
        }

        poll.statistics.averageRating = ratingCount > 0 ? totalRating / ratingCount : 0;
      }

    } catch (error) {
      logger.error('Error updating poll statistics:', error);
    }
  }

  /**
   * Update poll results
   * @param {string} pollId - Poll ID
   */
  async updatePollResults(pollId) {
    try {
      const poll = this.polls.get(pollId);
      const votes = this.votes.get(pollId);
      const results = this.results.get(pollId);

      if (!poll || !votes || !results) return;

      // Calculate results for each option
      const optionResults = new Map();

      for (const option of poll.options) {
        optionResults.set(option.id, {
          optionId: option.id,
          optionText: option.text,
          votes: 0,
          percentage: 0,
          voters: []
        });
      }

      // Count votes
      for (const vote of votes.votes.values()) {
        for (const optionId of vote.selectedOptions) {
          const result = optionResults.get(optionId);
          if (result) {
            result.votes++;
            
            if (!poll.settings.anonymous) {
              result.voters.push(vote.userId);
            }
          }
        }
      }

      // Calculate percentages
      const totalVotes = Array.from(optionResults.values())
        .reduce((sum, result) => sum + result.votes, 0);

      for (const result of optionResults.values()) {
        result.percentage = totalVotes > 0 ? (result.votes / totalVotes) * 100 : 0;
      }

      // Update results
      results.results = optionResults;
      results.lastCalculated = Date.now;

      // Update analytics
      this.updatePollAnalytics(pollId, votes, results);

      await this.saveResults(pollId, results);

    } catch (error) {
      logger.error('Error updating poll results:', error);
    }
  }

  /**
   * Update poll analytics
   * @param {string} pollId - Poll ID
   * @param {object} votes - Vote data
   * @param {object} results - Results data
   */
  updatePollAnalytics(pollId, votes, results) {
    try {
      const analytics = results.analytics;
      
      // Track votes over time
      const now = Date.now;
      analytics.votesOverTime.push({
        timestamp: now,
        totalVotes: votes.uniqueVoters.size
      });

      // Keep only last 24 hours of data
      const cutoffTime = now - (24 * 60 * 60 * 1000);
      analytics.votesOverTime = analytics.votesOverTime
        .filter(entry => entry.timestamp > cutoffTime);

      // Track participation by hour
      const hour = new Date(now).getHours();
      analytics.participationByHour[hour] = (analytics.participationByHour[hour] || 0) + 1;

      // Track option performance
      for (const [optionId, result] of results.results.entries()) {
        const performance = analytics.optionPerformance.get(optionId) || {
          optionId,
          votes: 0,
          percentage: 0,
          trend: []
        };

        performance.votes = result.votes;
        performance.percentage = result.percentage;
        
        performance.trend.push({
          timestamp: now,
          votes: result.votes,
          percentage: result.percentage
        });

        // Keep only last 24 hours of trend data
        performance.trend = performance.trend
          .filter(entry => entry.timestamp > cutoffTime);

        analytics.optionPerformance.set(optionId, performance);
      }

    } catch (error) {
      logger.error('Error updating poll analytics:', error);
    }
  }

  /**
   * End poll
   * @param {string} pollId - Poll ID
   * @param {string} endedBy - Who ended the poll
   * @returns {object} End result
   */
  async endPoll(pollId, endedBy) {
    try {
      const poll = this.polls.get(pollId);
      if (!poll) {
        return { success: false, error: 'Poll not found' };
      }

      if (poll.status !== 'active') {
        return { success: false, error: 'Poll is not active' };
      }

      poll.status = 'ended';
      poll.endedAt = Date.now;
      poll.endedBy = endedBy;

      // Final results update
      await this.updatePollResults(pollId);

      await this.savePoll(pollId, poll);

      logger.info(`Ended poll: ${pollId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error ending poll:', error);
      return { success: false, error: 'Failed to end poll' };
    }
  }

  /**
   * Get poll results
   * @param {string} pollId - Poll ID
   * @param {string} userId - Requesting user ID (for permissions)
   * @returns {object|null} Poll results
   */
  async getPollResults(pollId, userId = null) {
    try {
      const poll = this.polls.get(pollId);
      if (!poll) {
        return { error: 'Poll not found' };
      }

      // Check if results are public
      if (!poll.settings.publicResults && userId !== poll.createdBy) {
        return { error: 'Results are not public' };
      }

      const results = this.results.get(pollId);
      if (!results) {
        return { error: 'Results not available' };
      }

      const votes = this.votes.get(pollId);
      
      return {
        poll: {
          id: poll.id,
          title: poll.title,
          type: poll.type,
          status: poll.status,
          statistics: poll.statistics
        },
        results: Array.from(results.results.values()),
        analytics: results.analytics,
        totalVotes: votes ? votes.uniqueVoters.size : 0,
        userVote: userId ? this.getUserLastVote(pollId, userId) : null
      };

    } catch (error) {
      logger.error('Error getting poll results:', error);
      return { error: 'Failed to get results' };
    }
  }

  /**
   * Get active polls
   * @param {string} serverId - Server ID
   * @param {string} channelId - Channel ID (optional)
   * @returns {Array} Active polls
   */
  getActivePolls(serverId, channelId = null) {
    return Array.from(this.polls.values())
      .filter(poll => 
        poll.status === 'active' && 
        poll.serverId === serverId && 
        (!channelId || poll.channelId === channelId)
      );
  }

  /**
   * Get user polls
   * @param {string} userId - User ID
   * @returns {Array} User polls
   */
  getUserPolls(userId) {
    const userPolls = [];

    for (const poll of this.polls.values()) {
      const votes = this.votes.get(poll.id);
      if (votes && votes.votes.has(userId)) {
        userPolls.push({
          poll,
          vote: votes.votes.get(userId)
        });
      }
    }

    return userPolls;
  }

  /**
   * Get poll statistics
   * @param {string} pollId - Poll ID
   * @returns {object} Poll statistics
   */
  getPollStatistics(pollId) {
    const poll = this.polls.get(pollId);
    if (!poll) return null;

    const votes = this.votes.get(pollId);
    const results = this.results.get(pollId);

    return {
      poll: {
        id: poll.id,
        title: poll.title,
        type: poll.type,
        status: poll.status,
        created: poll.created,
        createdBy: poll.createdBy
      },
      statistics: poll.statistics,
      votes: votes ? {
        totalVotes: votes.uniqueVoters.size,
        lastUpdated: votes.lastUpdated
      } : null,
      results: results ? {
        totalOptions: results.results.size,
        lastCalculated: results.lastCalculated
      } : null
    };
  }

  /**
   * Clean up expired polls
   */
  async cleanupExpiredPolls() {
    try {
      const now = Date.now;
      let cleaned = 0;

      for (const [pollId, poll] of this.polls.entries()) {
        if (poll.status === 'active' && poll.settings.endTime < now) {
          await this.endPoll(pollId, 'system');
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} expired polls`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired polls:', error);
    }
  }

  /**
   * Generate poll analytics
   */
  async generatePollAnalytics() {
    try {
      // This would generate comprehensive analytics reports
      logger.debug('Generating poll analytics');
    } catch (error) {
      logger.error('Error generating poll analytics:', error);
    }
  }

  /**
   * Get templates
   * @param {string} type - Template type (optional)
   * @returns {Array} Poll templates
   */
  getTemplates(type = null) {
    let templates = Array.from(this.templates.values());
    
    if (type) {
      templates = templates.filter(t => t.type === type);
    }

    return templates;
  }

  /**
   * Save poll
   */
  async savePoll(pollId, poll) {
    try {
      const jsonStore = getService('jsonStore');
      const polls = await jsonStore.read('poll_manager_polls', {});
      
      polls[pollId] = poll;
      await jsonStore.write('poll_manager_polls', polls);
    } catch (error) {
      logger.error('Error saving poll:', error);
    }
  }

  /**
   * Save votes
   */
  async saveVotes(pollId, votes) {
    try {
      const jsonStore = getService('jsonStore');
      const allVotes = await jsonStore.read('poll_votes', {});
      
      // Convert Map to object for storage
      const votesObject = {
        pollId,
        votes: Object.fromEntries(votes.votes),
        uniqueVoters: Array.from(votes.uniqueVoters),
        lastUpdated: votes.lastUpdated
      };
      
      allVotes[pollId] = votesObject;
      await jsonStore.write('poll_votes', allVotes);
    } catch (error) {
      logger.error('Error saving votes:', error);
    }
  }

  /**
   * Save results
   */
  async saveResults(pollId, results) {
    try {
      const jsonStore = getService('jsonStore');
      const allResults = await jsonStore.read('poll_results', {});
      
      // Convert Maps to objects for storage
      const resultsObject = {
        pollId,
        results: Object.fromEntries(results.results),
        analytics: {
          votesOverTime: results.analytics.votesOverTime,
          participationByHour: results.analytics.participationByHour,
          optionPerformance: Object.fromEntries(results.analytics.optionPerformance)
        },
        lastCalculated: results.lastCalculated
      };
      
      allResults[pollId] = resultsObject;
      await jsonStore.write('poll_results', allResults);
    } catch (error) {
      logger.error('Error saving results:', error);
    }
  }

  /**
   * Get poll manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalPolls = this.polls.size;
    const activePolls = Array.from(this.polls.values())
      .filter(poll => poll.status === 'active').length;
    const totalVotes = Array.from(this.votes.values())
      .reduce((sum, votes) => sum + votes.uniqueVoters.size, 0);
    const totalResults = this.results.size;

    return {
      totalPolls,
      activePolls,
      totalVotes,
      totalResults,
      totalTemplates: this.templates.size,
      averageVotesPerPoll: totalPolls > 0 ? totalVotes / totalPolls : 0,
      config: this.config
    };
  }
}

module.exports = { PollManager };
