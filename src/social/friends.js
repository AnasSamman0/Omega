/**
 * =============================================================================
 *  Friend Manager
 *  Friend/follow system with social interactions and relationship management
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class FriendManager {
  constructor() {
    this.friends = new Map(); // userId -> friends data
    this.requests = new Map(); // requestId -> friend request data
    this.relationships = new Map(); // userId -> relationship data
    this.interactions = new Map(); // userId -> interaction data
    this.config = {
      enabled: true,
      maxFriends: 100,
      maxRequests: 20,
      requestCooldown: 300000, // 5 minutes
      autoAccept: false,
      mutualFriends: true,
      friendSuggestions: true
    };
  }

  /**
   * Initialize friend manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load friends
      await this.loadFriends();
      
      // Load requests
      await this.loadRequests();
      
      // Load relationships
      await this.loadRelationships();
      
      // Load interactions
      await this.loadInteractions();
      
      // Setup friend intervals
      this.setupFriendIntervals();
      
      logger.info('Friend manager initialized');
    } catch (error) {
      logger.error('Failed to initialize friend manager:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('friend_manager_config', {
        enabled: true,
        maxFriends: 100,
        maxRequests: 20,
        requestCooldown: 300000,
        autoAccept: false,
        mutualFriends: true,
        friendSuggestions: true,
        features: {
          friends: true,
          requests: true,
          relationships: true,
          interactions: true,
          suggestions: true,
          mutual: true
        },
        friends: {
          add: true,
          remove: true,
          block: true,
          favorite: true,
          groups: true
        },
        requests: {
          send: true,
          accept: true,
          decline: true,
          cancel: true,
          expire: true
        },
        interactions: {
          messages: true,
          activities: true,
          gifts: true,
          mentions: true,
          reactions: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Friend manager configuration loaded');
    } catch (error) {
      logger.error('Error loading friend manager configuration:', error);
    }
  }

  /**
   * Load friends
   */
  async loadFriends() {
    try {
      const jsonStore = getService('jsonStore');
      const friends = await jsonStore.read('user_friends', {});
      
      for (const [userId, friendData] of Object.entries(friends)) {
        this.friends.set(userId, friendData);
      }
      
      logger.debug(`Loaded friends for ${this.friends.size} users`);
    } catch (error) {
      logger.error('Error loading friends:', error);
    }
  }

  /**
   * Load requests
   */
  async loadRequests() {
    try {
      const jsonStore = getService('jsonStore');
      const requests = await jsonStore.read('friend_requests', {});
      
      for (const [requestId, requestData] of Object.entries(requests)) {
        this.requests.set(requestId, requestData);
      }
      
      logger.debug(`Loaded ${this.requests.size} friend requests`);
    } catch (error) {
      logger.error('Error loading requests:', error);
    }
  }

  /**
   * Load relationships
   */
  async loadRelationships() {
    try {
      const jsonStore = getService('jsonStore');
      const relationships = await jsonStore.read('user_relationships', {});
      
      for (const [userId, relationshipData] of Object.entries(relationships)) {
        this.relationships.set(userId, relationshipData);
      }
      
      logger.debug(`Loaded relationships for ${this.relationships.size} users`);
    } catch (error) {
      logger.error('Error loading relationships:', error);
    }
  }

  /**
   * Load interactions
   */
  async loadInteractions() {
    try {
      const jsonStore = getService('jsonStore');
      const interactions = await jsonStore.read('friend_interactions', {});
      
      for (const [userId, interactionData] of Object.entries(interactions)) {
        this.interactions.set(userId, interactionData);
      }
      
      logger.debug(`Loaded interactions for ${this.interactions.size} users`);
    } catch (error) {
      logger.error('Error loading interactions:', error);
    }
  }

  /**
   * Setup friend intervals
   */
  setupFriendIntervals() {
    // Clean up expired requests
    setInterval(() => {
      this.cleanupExpiredRequests();
    }, 3600000); // Every hour

    // Generate friend suggestions
    setInterval(() => {
      this.generateFriendSuggestions();
    }, 1800000); // Every 30 minutes

    // Update relationship scores
    setInterval(() => {
      this.updateRelationshipScores();
    }, 3600000); // Every hour

    // Clean up old interactions
    setInterval(() => {
      this.cleanupOldInteractions();
    }, 86400000); // Every day
  }

  /**
   * Send friend request
   * @param {string} fromUserId - Sender user ID
   * @param {string} toUserId - Receiver user ID
   * @param {string} message - Request message
   * @returns {object} Send result
   */
  async sendFriendRequest(fromUserId, toUserId, message = '') {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Friend system disabled' };
      }

      if (fromUserId === toUserId) {
        return { success: false, error: 'Cannot send request to yourself' };
      }

      // Check if already friends
      if (await this.areFriends(fromUserId, toUserId)) {
        return { success: false, error: 'Already friends' };
      }

      // Check if request already exists
      const existingRequest = this.getExistingRequest(fromUserId, toUserId);
      if (existingRequest) {
        return { success: false, error: 'Request already sent' };
      }

      // Check friend limit
      const fromUserFriends = this.friends.get(fromUserId);
      if (fromUserFriends && fromUserFriends.friends.size >= this.config.maxFriends) {
        return { success: false, error: 'Maximum friends reached' };
      }

      // Check cooldown
      const lastRequest = this.getLastRequest(fromUserId);
      if (lastRequest && Date.now - lastRequest.timestamp < this.config.requestCooldown) {
        return { success: false, error: 'Request cooldown active' };
      }

      // Create friend request
      const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;
      const request = {
        id: requestId,
        fromUserId,
        toUserId,
        message,
        status: 'pending',
        timestamp: Date.now,
        expiresAt: Date.now + (7 * 24 * 60 * 60 * 1000), // 7 days
        mutualFriends: await this.getMutualFriends(fromUserId, toUserId)
      };

      this.requests.set(requestId, request);

      // Update statistics
      await this.updateRequestStatistics(fromUserId, toUserId, 'sent');

      // Send notification
      await this.sendFriendRequestNotification(request);

      await this.saveRequest(requestId, request);

      logger.info(`User ${fromUserId} sent friend request to ${toUserId}`);
      return { success: true, requestId };

    } catch (error) {
      logger.error('Error sending friend request:', error);
      return { success: false, error: 'Failed to send request' };
    }
  }

  /**
   * Accept friend request
   * @param {string} requestId - Request ID
   * @param {string} userId - User ID accepting
   * @returns {object} Accept result
   */
  async acceptFriendRequest(requestId, userId) {
    try {
      const request = this.requests.get(requestId);
      if (!request) {
        return { success: false, error: 'Request not found' };
      }

      if (request.toUserId !== userId) {
        return { success: false, error: 'Cannot accept this request' };
      }

      if (request.status !== 'pending') {
        return { success: false, error: 'Request already processed' };
      }

      // Check if expired
      if (Date.now > request.expiresAt) {
        request.status = 'expired';
        await this.saveRequest(requestId, request);
        return { success: false, error: 'Request expired' };
      }

      // Create friendship
      await this.createFriendship(request.fromUserId, request.toUserId);

      // Update request status
      request.status = 'accepted';
      request.processedAt = Date.now;

      // Update statistics
      await this.updateRequestStatistics(request.fromUserId, request.toUserId, 'accepted');

      // Send notification
      await this.sendFriendAcceptNotification(request);

      await this.saveRequest(requestId, request);

      logger.info(`User ${userId} accepted friend request ${requestId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error accepting friend request:', error);
      return { success: false, error: 'Failed to accept request' };
    }
  }

  /**
   * Decline friend request
   * @param {string} requestId - Request ID
   * @param {string} userId - User ID declining
   * @returns {object} Decline result
   */
  async declineFriendRequest(requestId, userId) {
    try {
      const request = this.requests.get(requestId);
      if (!request) {
        return { success: false, error: 'Request not found' };
      }

      if (request.toUserId !== userId) {
        return { success: false, error: 'Cannot decline this request' };
      }

      if (request.status !== 'pending') {
        return { success: false, error: 'Request already processed' };
      }

      // Update request status
      request.status = 'declined';
      request.processedAt = Date.now;

      // Update statistics
      await this.updateRequestStatistics(request.fromUserId, request.toUserId, 'declined');

      await this.saveRequest(requestId, request);

      logger.info(`User ${userId} declined friend request ${requestId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error declining friend request:', error);
      return { success: false, error: 'Failed to decline request' };
    }
  }

  /**
   * Cancel friend request
   * @param {string} requestId - Request ID
   * @param {string} userId - User ID canceling
   * @returns {object} Cancel result
   */
  async cancelFriendRequest(requestId, userId) {
    try {
      const request = this.requests.get(requestId);
      if (!request) {
        return { success: false, error: 'Request not found' };
      }

      if (request.fromUserId !== userId) {
        return { success: false, error: 'Cannot cancel this request' };
      }

      if (request.status !== 'pending') {
        return { success: false, error: 'Request already processed' };
      }

      // Update request status
      request.status = 'cancelled';
      request.processedAt = Date.now;

      // Update statistics
      await this.updateRequestStatistics(request.fromUserId, request.toUserId, 'cancelled');

      await this.saveRequest(requestId, request);

      logger.info(`User ${userId} cancelled friend request ${requestId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error canceling friend request:', error);
      return { success: false, error: 'Failed to cancel request' };
    }
  }

  /**
   * Create friendship
   * @param {string} userId1 - First user ID
   * @param {string} userId2 - Second user ID
   */
  async createFriendship(userId1, userId2) {
    try {
      // Initialize friends data if needed
      let friends1 = this.friends.get(userId1);
      if (!friends1) {
        friends1 = {
          userId: userId1,
          friends: new Map(),
          favorites: new Set(),
          groups: new Map(),
          statistics: {
            totalFriends: 0,
            mutualFriends: 0,
            addedAt: Date.now,
            lastActivity: Date.now
          },
          created: Date.now
        };
        this.friends.set(userId1, friends1);
      }

      let friends2 = this.friends.get(userId2);
      if (!friends2) {
        friends2 = {
          userId: userId2,
          friends: new Map(),
          favorites: new Set(),
          groups: new Map(),
          statistics: {
            totalFriends: 0,
            mutualFriends: 0,
            addedAt: Date.now,
            lastActivity: Date.now
          },
          created: Date.now
        };
        this.friends.set(userId2, friends2);
      }

      // Add to each other's friends list
      const friendshipData = {
        userId: userId2,
        addedAt: Date.now,
        lastInteraction: Date.now,
        interactionCount: 0,
        favorite: false,
        group: null,
        notes: ''
      };

      friends1.friends.set(userId2, friendshipData);
      friends1.statistics.totalFriends++;
      friends1.statistics.lastActivity = Date.now;

      const friendshipData2 = {
        userId: userId1,
        addedAt: Date.now,
        lastInteraction: Date.now,
        interactionCount: 0,
        favorite: false,
        group: null,
        notes: ''
      };

      friends2.friends.set(userId1, friendshipData2);
      friends2.statistics.totalFriends++;
      friends2.statistics.lastActivity = Date.now;

      // Update relationships
      await this.updateRelationship(userId1, userId2, 'friend');
      await this.updateRelationship(userId2, userId1, 'friend');

      // Save friends data
      await this.saveFriends(userId1, friends1);
      await this.saveFriends(userId2, friends2);

      logger.info(`Created friendship between ${userId1} and ${userId2}`);

    } catch (error) {
      logger.error('Error creating friendship:', error);
    }
  }

  /**
   * Remove friend
   * @param {string} userId1 - First user ID
   * @param {string} userId2 - Second user ID
   * @returns {object} Remove result
   */
  async removeFriend(userId1, userId2) {
    try {
      const friends1 = this.friends.get(userId1);
      const friends2 = this.friends.get(userId2);

      if (!friends1 || !friends1.friends.has(userId2)) {
        return { success: false, error: 'Not friends with this user' };
      }

      // Remove from friends lists
      friends1.friends.delete(userId2);
      friends1.statistics.totalFriends--;
      friends1.statistics.lastActivity = Date.now;

      if (friends2) {
        friends2.friends.delete(userId1);
        friends2.statistics.totalFriends--;
        friends2.statistics.lastActivity = Date.now;
      }

      // Update relationships
      await this.updateRelationship(userId1, userId2, 'none');
      await this.updateRelationship(userId2, userId1, 'none');

      // Save friends data
      await this.saveFriends(userId1, friends1);
      if (friends2) {
        await this.saveFriends(userId2, friends2);
      }

      logger.info(`User ${userId1} removed friend ${userId2}`);
      return { success: true };

    } catch (error) {
      logger.error('Error removing friend:', error);
      return { success: false, error: 'Failed to remove friend' };
    }
  }

  /**
   * Block user
   * @param {string} userId - User ID blocking
   * @param {string} blockedUserId - User ID being blocked
   * @returns {object} Block result
   */
  async blockUser(userId, blockedUserId) {
    try {
      // Remove friendship if exists
      if (await this.areFriends(userId, blockedUserId)) {
        await this.removeFriend(userId, blockedUserId);
      }

      // Update relationship to blocked
      await this.updateRelationship(userId, blockedUserId, 'blocked');
      await this.updateRelationship(blockedUserId, userId, 'blocked_by');

      logger.info(`User ${userId} blocked ${blockedUserId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error blocking user:', error);
      return { success: false, error: 'Failed to block user' };
    }
  }

  /**
   * Unblock user
   * @param {string} userId - User ID unblocking
   * @param {string} blockedUserId - User ID being unblocked
   * @returns {object} Unblock result
   */
  async unblockUser(userId, blockedUserId) {
    try {
      // Update relationship to none
      await this.updateRelationship(userId, blockedUserId, 'none');
      await this.updateRelationship(blockedUserId, userId, 'none');

      logger.info(`User ${userId} unblocked ${blockedUserId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error unblocking user:', error);
      return { success: false, error: 'Failed to unblock user' };
    }
  }

  /**
   * Add friend to favorites
   * @param {string} userId - User ID
   * @param {string} friendId - Friend ID
   * @returns {object} Add result
   */
  async addToFavorites(userId, friendId) {
    try {
      const friends = this.friends.get(userId);
      if (!friends || !friends.friends.has(friendId)) {
        return { success: false, error: 'Not friends with this user' };
      }

      friends.friends.get(friendId).favorite = true;
      friends.favorites.add(friendId);
      friends.statistics.lastActivity = Date.now;

      await this.saveFriends(userId, friends);

      logger.info(`User ${userId} added ${friendId} to favorites`);
      return { success: true };

    } catch (error) {
      logger.error('Error adding to favorites:', error);
      return { success: false, error: 'Failed to add to favorites' };
    }
  }

  /**
   * Remove friend from favorites
   * @param {string} userId - User ID
   * @param {string} friendId - Friend ID
   * @returns {object} Remove result
   */
  async removeFromFavorites(userId, friendId) {
    try {
      const friends = this.friends.get(userId);
      if (!friends || !friends.friends.has(friendId)) {
        return { success: false, error: 'Not friends with this user' };
      }

      friends.friends.get(friendId).favorite = false;
      friends.favorites.delete(friendId);
      friends.statistics.lastActivity = Date.now;

      await this.saveFriends(userId, friends);

      logger.info(`User ${userId} removed ${friendId} from favorites`);
      return { success: true };

    } catch (error) {
      logger.error('Error removing from favorites:', error);
      return { success: false, error: 'Failed to remove from favorites' };
    }
  }

  /**
   * Record friend interaction
   * @param {string} userId1 - First user ID
   * @param {string} userId2 - Second user ID
   * @param {string} type - Interaction type
   * @param {object} data - Interaction data
   * @returns {object} Record result
   */
  async recordInteraction(userId1, userId2, type, data = {}) {
    try {
      if (!await this.areFriends(userId1, userId2)) {
        return { success: false, error: 'Not friends with this user' };
      }

      // Update interaction statistics
      const friends1 = this.friends.get(userId1);
      const friends2 = this.friends.get(userId2);

      if (friends1 && friends1.friends.has(userId2)) {
        const friendData = friends1.friends.get(userId2);
        friendData.lastInteraction = Date.now;
        friendData.interactionCount++;
        friends1.statistics.lastActivity = Date.now;
      }

      if (friends2 && friends2.friends.has(userId1)) {
        const friendData = friends2.friends.get(userId1);
        friendData.lastInteraction = Date.now;
        friendData.interactionCount++;
        friends2.statistics.lastActivity = Date.now;
      }

      // Record detailed interaction
      const interaction = {
        userId1,
        userId2,
        type,
        data,
        timestamp: Date.now
      };

      let interactions1 = this.interactions.get(userId1);
      if (!interactions1) {
        interactions1 = {
          userId: userId1,
          interactions: [],
          statistics: {
            totalInteractions: 0,
            uniqueFriends: 0,
            lastInteraction: Date.now
          }
        };
        this.interactions.set(userId1, interactions1);
      }

      interactions1.interactions.push(interaction);
      interactions1.statistics.totalInteractions++;
      interactions1.statistics.lastInteraction = Date.now;

      // Keep only last 100 interactions
      if (interactions1.interactions.length > 100) {
        interactions1.interactions = interactions1.interactions.slice(-100);
      }

      // Update relationship score
      await this.updateRelationshipScore(userId1, userId2, type);

      // Save data
      if (friends1) await this.saveFriends(userId1, friends1);
      if (friends2) await this.saveFriends(userId2, friends2);
      await this.saveInteractions(userId1, interactions1);

      logger.debug(`Recorded interaction between ${userId1} and ${userId2}: ${type}`);
      return { success: true };

    } catch (error) {
      logger.error('Error recording interaction:', error);
      return { success: false, error: 'Failed to record interaction' };
    }
  }

  /**
   * Update relationship
   * @param {string} userId1 - First user ID
   * @param {string} userId2 - Second user ID
   * @param {string} type - Relationship type
   */
  async updateRelationship(userId1, userId2, type) {
    try {
      let relationships1 = this.relationships.get(userId1);
      if (!relationships1) {
        relationships1 = {
          userId: userId1,
          relationships: new Map(),
          statistics: {
            totalFriends: 0,
            totalBlocked: 0,
            totalInteractions: 0,
            relationshipScore: 0
          }
        };
        this.relationships.set(userId1, relationships1);
      }

      const relationship = {
        userId: userId2,
        type,
        addedAt: Date.now,
        lastUpdated: Date.now,
        score: 0
      };

      relationships1.relationships.set(userId2, relationship);

      // Update statistics
      this.updateRelationshipStatistics(userId1);

    } catch (error) {
      logger.error('Error updating relationship:', error);
    }
  }

  /**
   * Update relationship score
   * @param {string} userId1 - First user ID
   * @param {string} userId2 - Second user ID
   * @param {string} interactionType - Interaction type
   */
  async updateRelationshipScore(userId1, userId2, interactionType) {
    try {
      const relationships1 = this.relationships.get(userId1);
      if (!relationships1) return;

      const relationship = relationships1.relationships.get(userId2);
      if (!relationship) return;

      // Calculate score based on interaction type
      const scoreChanges = {
        message: 1,
        mention: 2,
        reaction: 1,
        gift: 5,
        activity: 3,
        voice: 2
      };

      const scoreChange = scoreChanges[interactionType] || 1;
      relationship.score += scoreChange;
      relationship.lastUpdated = Date.now;

    } catch (error) {
      logger.error('Error updating relationship score:', error);
    }
  }

  /**
   * Update relationship statistics
   * @param {string} userId - User ID
   */
  updateRelationshipStatistics(userId) {
    try {
      const relationships = this.relationships.get(userId);
      if (!relationships) return;

      let totalFriends = 0;
      let totalBlocked = 0;
      let totalScore = 0;

      for (const relationship of relationships.relationships.values()) {
        if (relationship.type === 'friend') {
          totalFriends++;
        } else if (relationship.type === 'blocked' || relationship.type === 'blocked_by') {
          totalBlocked++;
        }
        totalScore += relationship.score;
      }

      relationships.statistics.totalFriends = totalFriends;
      relationships.statistics.totalBlocked = totalBlocked;
      relationships.statistics.relationshipScore = totalScore;

    } catch (error) {
      logger.error('Error updating relationship statistics:', error);
    }
  }

  /**
   * Check if users are friends
   * @param {string} userId1 - First user ID
   * @param {string} userId2 - Second user ID
   * @returns {boolean} Are friends
   */
  async areFriends(userId1, userId2) {
    const friends1 = this.friends.get(userId1);
    return friends1 ? friends1.friends.has(userId2) : false;
  }

  /**
   * Get existing request
   * @param {string} fromUserId - From user ID
   * @param {string} toUserId - To user ID
   * @returns {object|null} Existing request
   */
  getExistingRequest(fromUserId, toUserId) {
    for (const request of this.requests.values()) {
      if (request.fromUserId === fromUserId && request.toUserId === toUserId && request.status === 'pending') {
        return request;
      }
    }
    return null;
  }

  /**
   * Get last request
   * @param {string} userId - User ID
   * @returns {object|null} Last request
   */
  getLastRequest(userId) {
    let lastRequest = null;

    for (const request of this.requests.values()) {
      if (request.fromUserId === userId) {
        if (!lastRequest || request.timestamp > lastRequest.timestamp) {
          lastRequest = request;
        }
      }
    }

    return lastRequest;
  }

  /**
   * Get mutual friends
   * @param {string} userId1 - First user ID
   * @param {string} userId2 - Second user ID
   * @returns {Array} Mutual friends
   */
  async getMutualFriends(userId1, userId2) {
    try {
      const friends1 = this.friends.get(userId1);
      const friends2 = this.friends.get(userId2);

      if (!friends1 || !friends2) {
        return [];
      }

      const mutualFriends = [];
      for (const friendId of friends1.friends.keys()) {
        if (friends2.friends.has(friendId)) {
          mutualFriends.push(friendId);
        }
      }

      return mutualFriends;

    } catch (error) {
      logger.error('Error getting mutual friends:', error);
      return [];
    }
  }

  /**
   * Get user friends
   * @param {string} userId - User ID
   * @param {string} type - Friend type (all, favorites)
   * @returns {Array} User friends
   */
  getUserFriends(userId, type = 'all') {
    try {
      const friends = this.friends.get(userId);
      if (!friends) {
        return [];
      }

      let friendList = Array.from(friends.friends.values());

      if (type === 'favorites') {
        friendList = friendList.filter(friend => friend.favorite);
      }

      return friendList;

    } catch (error) {
      logger.error('Error getting user friends:', error);
      return [];
    }
  }

  /**
   * Get friend requests
   * @param {string} userId - User ID
   * @param {string} type - Request type (sent, received)
   * @returns {Array} Friend requests
   */
  getFriendRequests(userId, type = 'received') {
    try {
      let requests = Array.from(this.requests.values());

      if (type === 'sent') {
        requests = requests.filter(request => request.fromUserId === userId);
      } else if (type === 'received') {
        requests = requests.filter(request => request.toUserId === userId);
      }

      return requests.filter(request => request.status === 'pending');

    } catch (error) {
      logger.error('Error getting friend requests:', error);
      return [];
    }
  }

  /**
   * Get friend suggestions
   * @param {string} userId - User ID
   * @param {number} limit - Suggestion limit
   * @returns {Array} Friend suggestions
   */
  async getFriendSuggestions(userId, limit = 10) {
    try {
      if (!this.config.friendSuggestions) {
        return [];
      }

      const friends = this.friends.get(userId);
      if (!friends) {
        return [];
      }

      const suggestions = [];
      const currentFriends = new Set(friends.friends.keys());
      const relationships = this.relationships.get(userId);
      const blockedUsers = relationships ? 
        new Set(Array.from(relationships.relationships.values())
          .filter(r => r.type === 'blocked' || r.type === 'blocked_by')
          .map(r => r.userId)) : new Set();

      // Get friends of friends
      for (const friendId of friends.friends.keys()) {
        const friendFriends = this.friends.get(friendId);
        if (friendFriends) {
          for (const potentialFriendId of friendFriends.friends.keys()) {
            if (potentialFriendId !== userId && 
                !currentFriends.has(potentialFriendId) && 
                !blockedUsers.has(potentialFriendId)) {
              
              const mutualCount = await this.getMutualFriends(userId, potentialFriendId);
              suggestions.push({
                userId: potentialFriendId,
                mutualFriends: mutualCount.length,
                source: 'friend_of_friend',
                score: mutualCount.length * 2
              });
            }
          }
        }
      }

      // Sort by score and limit
      return suggestions
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);

    } catch (error) {
      logger.error('Error getting friend suggestions:', error);
      return [];
    }
  }

  /**
   * Update request statistics
   * @param {string} fromUserId - From user ID
   * @param {string} toUserId - To user ID
   * @param {string} action - Action type
   */
  async updateRequestStatistics(fromUserId, toUserId, action) {
    try {
      // This would update user statistics related to friend requests
      logger.debug(`Updated request statistics: ${fromUserId} -> ${toUserId} (${action})`);
    } catch (error) {
      logger.error('Error updating request statistics:', error);
    }
  }

  /**
   * Send friend request notification
   * @param {object} request - Request data
   */
  async sendFriendRequestNotification(request) {
    try {
      // This would send a Discord notification to the user
      logger.info(`Sending friend request notification to user ${request.toUserId}`);
    } catch (error) {
      logger.error('Error sending friend request notification:', error);
    }
  }

  /**
   * Send friend accept notification
   * @param {object} request - Request data
   */
  async sendFriendAcceptNotification(request) {
    try {
      // This would send a Discord notification to the user
      logger.info(`Sending friend accept notification to user ${request.fromUserId}`);
    } catch (error) {
      logger.error('Error sending friend accept notification:', error);
    }
  }

  /**
   * Clean up expired requests
   */
  async cleanupExpiredRequests() {
    try {
      const now = Date.now;
      let cleaned = 0;

      for (const [requestId, request] of this.requests.entries()) {
        if (request.status === 'pending' && request.expiresAt < now) {
          request.status = 'expired';
          request.processedAt = now;
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} expired friend requests`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired requests:', error);
    }
  }

  /**
   * Generate friend suggestions
   */
  async generateFriendSuggestions() {
    try {
      // This would generate friend suggestions for all users
      logger.debug('Generating friend suggestions');
    } catch (error) {
      logger.error('Error generating friend suggestions:', error);
    }
  }

  /**
   * Update relationship scores
   */
  async updateRelationshipScores() {
    try {
      // This would update relationship scores based on recent activity
      logger.debug('Updating relationship scores');
    } catch (error) {
      logger.error('Error updating relationship scores:', error);
    }
  }

  /**
   * Clean up old interactions
   */
  async cleanupOldInteractions() {
    try {
      const cutoffTime = Date.now - (30 * 24 * 60 * 60 * 1000); // 30 days
      let cleaned = 0;

      for (const [userId, interactions] of this.interactions.entries()) {
        const originalLength = interactions.interactions.length;
        interactions.interactions = interactions.interactions.filter(
          interaction => interaction.timestamp > cutoffTime
        );
        cleaned += originalLength - interactions.interactions.length;

        if (interactions.interactions.length !== originalLength) {
          await this.saveInteractions(userId, interactions);
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} old interactions`);
      }

    } catch (error) {
      logger.error('Error cleaning up old interactions:', error);
    }
  }

  /**
   * Save friends
   */
  async saveFriends(userId, friends) {
    try {
      const jsonStore = getService('jsonStore');
      const allFriends = await jsonStore.read('user_friends', {});
      
      // Convert Maps to objects for storage
      const friendsObject = {
        userId,
        friends: Object.fromEntries(friends.friends),
        favorites: Array.from(friends.favorites),
        groups: Object.fromEntries(friends.groups),
        statistics: friends.statistics,
        created: friends.created
      };
      
      allFriends[userId] = friendsObject;
      await jsonStore.write('user_friends', allFriends);
    } catch (error) {
      logger.error('Error saving friends:', error);
    }
  }

  /**
   * Save request
   */
  async saveRequest(requestId, request) {
    try {
      const jsonStore = getService('jsonStore');
      const requests = await jsonStore.read('friend_requests', {});
      
      requests[requestId] = request;
      await jsonStore.write('friend_requests', requests);
    } catch (error) {
      logger.error('Error saving request:', error);
    }
  }

  /**
   * Save interactions
   */
  async saveInteractions(userId, interactions) {
    try {
      const jsonStore = getService('jsonStore');
      const allInteractions = await jsonStore.read('friend_interactions', {});
      
      allInteractions[userId] = interactions;
      await jsonStore.write('friend_interactions', allInteractions);
    } catch (error) {
      logger.error('Error saving interactions:', error);
    }
  }

  /**
   * Get friend manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalFriends = Array.from(this.friends.values())
      .reduce((sum, friends) => sum + friends.statistics.totalFriends, 0);
    const totalRequests = this.requests.size;
    const pendingRequests = Array.from(this.requests.values())
      .filter(request => request.status === 'pending').length;
    const totalInteractions = Array.from(this.interactions.values())
      .reduce((sum, interactions) => sum + interactions.statistics.totalInteractions, 0);

    return {
      totalUsersWithFriends: this.friends.size,
      totalFriends,
      totalRequests,
      pendingRequests,
      totalInteractions,
      averageFriendsPerUser: this.friends.size > 0 ? totalFriends / this.friends.size : 0,
      config: this.config
    };
  }
}

module.exports = { FriendManager };
