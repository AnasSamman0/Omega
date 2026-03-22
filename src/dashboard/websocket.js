/**
 * =============================================================================
 *  Dashboard WebSocket
 *  Real-time WebSocket communication for dashboard
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardWebSocket {
  constructor() {
    this.connections = new Map(); // socketId -> connection data
    this.userConnections = new Map(); // userId -> Set of socketIds
    this.subscriptions = new Map(); // userId -> Set of channels
    this.rooms = new Map(); // room -> Set of socketIds
    this.messageQueue = new Map(); // userId -> Array of messages
    this.config = {
      enabled: true,
      heartbeatInterval: 30000, // 30 seconds
      maxConnectionsPerUser: 5,
      messageQueueSize: 100,
      compression: true,
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000
    };
  }

  /**
   * Initialize WebSocket service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Start heartbeat interval
      this.startHeartbeatInterval();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Dashboard WebSocket service initialized');
    } catch (error) {
      logger.error('Failed to initialize dashboard WebSocket service:', error);
      throw error;
    }
  }

  /**
   * Load WebSocket configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('dashboard_websocket_config', {
        enabled: true,
        heartbeatInterval: 30000,
        maxConnectionsPerUser: 5,
        messageQueueSize: 100,
        compression: true,
        reconnection: true,
        reconnectionAttempts: 5,
        reconnectionDelay: 1000,
        channels: {
          widgets: true,
          notifications: true,
          analytics: true,
          premium: true,
          levels: true,
          system: true
        },
        events: {
          user_connected: true,
          user_disconnected: true,
          widget_updated: true,
          notification_added: true,
          analytics_updated: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard WebSocket configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard WebSocket configuration:', error);
    }
  }

  /**
   * Handle new WebSocket connection
   * @param {object} socket - Socket.IO socket
   */
  handleConnection(socket) {
    try {
      const userId = socket.user.id;
      const socketId = socket.id;

      // Check connection limit
      const userConnections = this.userConnections.get(userId) || new Set();
      if (userConnections.size >= this.config.maxConnectionsPerUser) {
        socket.emit('error', { message: 'Too many connections' });
        socket.disconnect();
        return;
      }

      // Store connection
      this.connections.set(socketId, {
        socket,
        userId,
        connectedAt: Date.now(),
        lastActivity: Date.now(),
        subscriptions: new Set(),
        rooms: new Set()
      });

      // Update user connections
      userConnections.add(socketId);
      this.userConnections.set(userId, userConnections);

      // Join user room
      socket.join(`user:${userId}`);
      this.rooms.get(`user:${userId}`)?.add(socketId) || this.rooms.set(`user:${userId}`, new Set([socketId]));

      // Setup socket event handlers
      this.setupSocketEventHandlers(socket);

      // Send welcome message
      socket.emit('connected', {
        message: 'Connected to dashboard WebSocket',
        userId,
        socketId,
        timestamp: Date.now()
      });

      // Send queued messages
      this.sendQueuedMessages(userId, socketId);

      // Broadcast user connection
      this.broadcastToSystem('user_connected', {
        userId,
        socketId,
        timestamp: Date.now()
      });

      logger.info(`Dashboard WebSocket user connected: ${userId} (${socketId})`);

    } catch (error) {
      logger.error('Error handling WebSocket connection:', error);
      socket.emit('error', { message: 'Connection failed' });
      socket.disconnect();
    }
  }

  /**
   * Setup socket event handlers
   * @param {object} socket - Socket.IO socket
   */
  setupSocketEventHandlers(socket) {
    const userId = socket.user.id;
    const socketId = socket.id;

    // Handle subscription
    socket.on('subscribe', (data) => {
      this.handleSubscription(socket, data);
    });

    // Handle unsubscription
    socket.on('unsubscribe', (data) => {
      this.handleUnsubscription(socket, data);
    });

    // Handle room join
    socket.on('join_room', (data) => {
      this.handleJoinRoom(socket, data);
    });

    // Handle room leave
    socket.on('leave_room', (data) => {
      this.handleLeaveRoom(socket, data);
    });

    // Handle ping
    socket.on('ping', () => {
      socket.emit('pong', { timestamp: Date.now() });
    });

    // Handle heartbeat response
    socket.on('heartbeat_response', () => {
      const connection = this.connections.get(socketId);
      if (connection) {
        connection.lastActivity = Date.now();
      }
    });

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      this.handleDisconnection(socket, reason);
    });

    // Handle error
    socket.on('error', (error) => {
      logger.error(`WebSocket error for user ${userId}:`, error);
    });
  }

  /**
   * Handle subscription
   * @param {object} socket - Socket.IO socket
   * @param {object} data - Subscription data
   */
  handleSubscription(socket, data) {
    try {
      const { channels } = data;
      const userId = socket.user.id;
      const socketId = socket.id;
      const connection = this.connections.get(socketId);

      if (!connection || !Array.isArray(channels)) {
        return socket.emit('error', { message: 'Invalid subscription data' });
      }

      const validChannels = Object.keys(this.config.channels).filter(key => this.config.channels[key]);
      const subscribedChannels = [];

      for (const channel of channels) {
        if (!validChannels.includes(channel)) {
          continue;
        }

        // Add to connection subscriptions
        connection.subscriptions.add(channel);

        // Add to user subscriptions
        if (!this.subscriptions.has(userId)) {
          this.subscriptions.set(userId, new Set());
        }
        this.subscriptions.get(userId).add(channel);

        // Join channel room
        socket.join(`channel:${channel}`);
        this.rooms.get(`channel:${channel}`)?.add(socketId) || this.rooms.set(`channel:${channel}`, new Set([socketId]));

        subscribedChannels.push(channel);
      }

      socket.emit('subscribed', { channels: subscribedChannels });

      logger.debug(`User ${userId} subscribed to channels: ${subscribedChannels.join(', ')}`);

    } catch (error) {
      logger.error('Error handling subscription:', error);
      socket.emit('error', { message: 'Subscription failed' });
    }
  }

  /**
   * Handle unsubscription
   * @param {object} socket - Socket.IO socket
   * @param {object} data - Unsubscription data
   */
  handleUnsubscription(socket, data) {
    try {
      const { channels } = data;
      const userId = socket.user.id;
      const socketId = socket.id;
      const connection = this.connections.get(socketId);

      if (!connection || !Array.isArray(channels)) {
        return socket.emit('error', { message: 'Invalid unsubscription data' });
      }

      const unsubscribedChannels = [];

      for (const channel of channels) {
        // Remove from connection subscriptions
        connection.subscriptions.delete(channel);

        // Remove from user subscriptions
        const userSubscriptions = this.subscriptions.get(userId);
        if (userSubscriptions) {
          userSubscriptions.delete(channel);
        }

        // Leave channel room
        socket.leave(`channel:${channel}`);
        const channelRoom = this.rooms.get(`channel:${channel}`);
        if (channelRoom) {
          channelRoom.delete(socketId);
        }

        unsubscribedChannels.push(channel);
      }

      socket.emit('unsubscribed', { channels: unsubscribedChannels });

      logger.debug(`User ${userId} unsubscribed from channels: ${unsubscribedChannels.join(', ')}`);

    } catch (error) {
      logger.error('Error handling unsubscription:', error);
      socket.emit('error', { message: 'Unsubscription failed' });
    }
  }

  /**
   * Handle room join
   * @param {object} socket - Socket.IO socket
   * @param {object} data - Room data
   */
  handleJoinRoom(socket, data) {
    try {
      const { room } = data;
      const userId = socket.user.id;
      const socketId = socket.id;
      const connection = this.connections.get(socketId);

      if (!connection || !room) {
        return socket.emit('error', { message: 'Invalid room data' });
      }

      // Validate room name
      if (!this.isValidRoomName(room)) {
        return socket.emit('error', { message: 'Invalid room name' });
      }

      // Join room
      socket.join(room);
      connection.rooms.add(room);
      this.rooms.get(room)?.add(socketId) || this.rooms.set(room, new Set([socketId]));

      socket.emit('room_joined', { room });

      logger.debug(`User ${userId} joined room: ${room}`);

    } catch (error) {
      logger.error('Error handling room join:', error);
      socket.emit('error', { message: 'Failed to join room' });
    }
  }

  /**
   * Handle room leave
   * @param {object} socket - Socket.IO socket
   * @param {object} data - Room data
   */
  handleLeaveRoom(socket, data) {
    try {
      const { room } = data;
      const userId = socket.user.id;
      const socketId = socket.id;
      const connection = this.connections.get(socketId);

      if (!connection || !room) {
        return socket.emit('error', { message: 'Invalid room data' });
      }

      // Leave room
      socket.leave(room);
      connection.rooms.delete(room);
      const roomConnections = this.rooms.get(room);
      if (roomConnections) {
        roomConnections.delete(socketId);
      }

      socket.emit('room_left', { room });

      logger.debug(`User ${userId} left room: ${room}`);

    } catch (error) {
      logger.error('Error handling room leave:', error);
      socket.emit('error', { message: 'Failed to leave room' });
    }
  }

  /**
   * Handle disconnection
   * @param {object} socket - Socket.IO socket
   * @param {string} reason - Disconnection reason
   */
  handleDisconnection(socket, reason) {
    try {
      const userId = socket.user.id;
      const socketId = socket.id;

      // Remove connection
      this.connections.delete(socketId);

      // Update user connections
      const userConnections = this.userConnections.get(userId);
      if (userConnections) {
        userConnections.delete(socketId);
        if (userConnections.size === 0) {
          this.userConnections.delete(userId);
        }
      }

      // Clean up room connections
      for (const [room, connections] of this.rooms.entries()) {
        connections.delete(socketId);
        if (connections.size === 0) {
          this.rooms.delete(room);
        }
      }

      // Broadcast user disconnection
      this.broadcastToSystem('user_disconnected', {
        userId,
        socketId,
        reason,
        timestamp: Date.now()
      });

      logger.info(`Dashboard WebSocket user disconnected: ${userId} (${socketId}) - ${reason}`);

    } catch (error) {
      logger.error('Error handling WebSocket disconnection:', error);
    }
  }

  /**
   * Send message to user
   * @param {string} userId - User ID
   * @param {string} event - Event name
   * @param {object} data - Message data
   */
  sendToUser(userId, event, data) {
    try {
      const userConnections = this.userConnections.get(userId);
      
      if (!userConnections || userConnections.size === 0) {
        // Queue message for when user reconnects
        this.queueMessage(userId, { event, data });
        return false;
      }

      const message = {
        event,
        data,
        timestamp: Date.now()
      };

      // Send to all user connections
      for (const socketId of userConnections) {
        const connection = this.connections.get(socketId);
        if (connection) {
          connection.socket.emit(event, data);
        }
      }

      return true;

    } catch (error) {
      logger.error('Error sending message to user:', error);
      return false;
    }
  }

  /**
   * Broadcast message to channel
   * @param {string} channel - Channel name
   * @param {string} event - Event name
   * @param {object} data - Message data
   */
  broadcastToChannel(channel, event, data) {
    try {
      const room = this.rooms.get(`channel:${channel}`);
      
      if (!room || room.size === 0) {
        return false;
      }

      const message = {
        event,
        data,
        channel,
        timestamp: Date.now()
      };

      // Broadcast to channel room
      const dashboardServer = getService('dashboardServer');
      const io = dashboardServer.getSocketIO();
      
      if (io) {
        io.to(`channel:${channel}`).emit(event, data);
      }

      return true;

    } catch (error) {
      logger.error('Error broadcasting to channel:', error);
      return false;
    }
  }

  /**
   * Broadcast message to room
   * @param {string} room - Room name
   * @param {string} event - Event name
   * @param {object} data - Message data
   */
  broadcastToRoom(room, event, data) {
    try {
      const roomConnections = this.rooms.get(room);
      
      if (!roomConnections || roomConnections.size === 0) {
        return false;
      }

      const message = {
        event,
        data,
        room,
        timestamp: Date.now()
      };

      // Broadcast to room
      const dashboardServer = getService('dashboardServer');
      const io = dashboardServer.getSocketIO();
      
      if (io) {
        io.to(room).emit(event, data);
      }

      return true;

    } catch (error) {
      logger.error('Error broadcasting to room:', error);
      return false;
    }
  }

  /**
   * Broadcast message to all users
   * @param {string} event - Event name
   * @param {object} data - Message data
   */
  broadcastToAll(event, data) {
    try {
      const message = {
        event,
        data,
        timestamp: Date.now()
      };

      // Broadcast to all connections
      const dashboardServer = getService('dashboardServer');
      const io = dashboardServer.getSocketIO();
      
      if (io) {
        io.emit(event, data);
      }

      return true;

    } catch (error) {
      logger.error('Error broadcasting to all:', error);
      return false;
    }
  }

  /**
   * Broadcast to system channel
   * @param {string} event - Event name
   * @param {object} data - Message data
   */
  broadcastToSystem(event, data) {
    if (!this.config.events?.system) {
      return;
    }

    this.broadcastToChannel('system', event, data);
  }

  /**
   * Send notification to user
   * @param {string} userId - User ID
   * @param {object} notification - Notification data
   */
  sendNotification(userId, notification) {
    if (!this.config.events?.notification_added) {
      return;
    }

    this.sendToUser(userId, 'notification_added', notification);
  }

  /**
   * Send widget update to user
   * @param {string} userId - User ID
   * @param {string} widgetId - Widget ID
   * @param {object} data - Widget data
   */
  sendWidgetUpdate(userId, widgetId, data) {
    if (!this.config.events?.widget_updated) {
      return;
    }

    this.sendToUser(userId, 'widget_updated', { widgetId, data });
  }

  /**
   * Send analytics update to channel
   * @param {string} channel - Analytics channel
   * @param {object} data - Analytics data
   */
  sendAnalyticsUpdate(channel, data) {
    if (!this.config.events?.analytics_updated) {
      return;
    }

    this.broadcastToChannel('analytics', 'analytics_updated', { channel, data });
  }

  /**
   * Check if user is connected
   * @param {string} userId - User ID
   * @returns {boolean} True if connected
   */
  isUserConnected(userId) {
    const userConnections = this.userConnections.get(userId);
    return userConnections && userConnections.size > 0;
  }

  /**
   * Get user connections
   * @param {string} userId - User ID
   * @returns {Set} Set of socket IDs
   */
  getUserConnections(userId) {
    return this.userConnections.get(userId) || new Set();
  }

  /**
   * Get user subscriptions
   * @param {string} userId - User ID
   * @returns {Set} Set of channels
   */
  getUserSubscriptions(userId) {
    return this.subscriptions.get(userId) || new Set();
  }

  /**
   * Get user last activity
   * @param {string} userId - User ID
   * @returns {number} Last activity timestamp
   */
  getUserLastActivity(userId) {
    const userConnections = this.userConnections.get(userId);
    if (!userConnections || userConnections.size === 0) {
      return null;
    }

    let lastActivity = 0;
    for (const socketId of userConnections) {
      const connection = this.connections.get(socketId);
      if (connection && connection.lastActivity > lastActivity) {
        lastActivity = connection.lastActivity;
      }
    }

    return lastActivity || null;
  }

  /**
   * Subscribe user to channel
   * @param {string} userId - User ID
   * @param {string} channel - Channel name
   * @returns {boolean} True if subscribed
   */
  subscribeUser(userId, channel) {
    try {
      if (!this.config.channels[channel]) {
        return false;
      }

      const userConnections = this.userConnections.get(userId);
      if (!userConnections || userConnections.size === 0) {
        return false;
      }

      // Add to user subscriptions
      if (!this.subscriptions.has(userId)) {
        this.subscriptions.set(userId, new Set());
      }
      this.subscriptions.get(userId).add(channel);

      // Join all user connections to channel room
      for (const socketId of userConnections) {
        const connection = this.connections.get(socketId);
        if (connection) {
          connection.socket.join(`channel:${channel}`);
          connection.subscriptions.add(channel);
        }
      }

      return true;

    } catch (error) {
      logger.error('Error subscribing user to channel:', error);
      return false;
    }
  }

  /**
   * Unsubscribe user from channel
   * @param {string} userId - User ID
   * @param {string} channel - Channel name
   * @returns {boolean} True if unsubscribed
   */
  unsubscribeUser(userId, channel) {
    try {
      const userConnections = this.userConnections.get(userId);
      if (!userConnections) {
        return false;
      }

      // Remove from user subscriptions
      const userSubscriptions = this.subscriptions.get(userId);
      if (userSubscriptions) {
        userSubscriptions.delete(channel);
      }

      // Leave all user connections from channel room
      for (const socketId of userConnections) {
        const connection = this.connections.get(socketId);
        if (connection) {
          connection.socket.leave(`channel:${channel}`);
          connection.subscriptions.delete(channel);
        }
      }

      return true;

    } catch (error) {
      logger.error('Error unsubscribing user from channel:', error);
      return false;
    }
  }

  /**
   * Queue message for user
   * @param {string} userId - User ID
   * @param {object} message - Message to queue
   */
  queueMessage(userId, message) {
    try {
      if (!this.messageQueue.has(userId)) {
        this.messageQueue.set(userId, []);
      }

      const queue = this.messageQueue.get(userId);
      queue.push(message);

      // Keep only recent messages
      if (queue.length > this.config.messageQueueSize) {
        queue.shift();
      }

    } catch (error) {
      logger.error('Error queuing message:', error);
    }
  }

  /**
   * Send queued messages to user
   * @param {string} userId - User ID
   * @param {string} socketId - Socket ID
   */
  sendQueuedMessages(userId, socketId) {
    try {
      const queue = this.messageQueue.get(userId);
      if (!queue || queue.length === 0) {
        return;
      }

      const connection = this.connections.get(socketId);
      if (!connection) {
        return;
      }

      // Send queued messages
      for (const message of queue) {
        connection.socket.emit(message.event, message.data);
      }

      // Clear queue
      this.messageQueue.delete(userId);

      logger.debug(`Sent ${queue.length} queued messages to user ${userId}`);

    } catch (error) {
      logger.error('Error sending queued messages:', error);
    }
  }

  /**
   * Validate room name
   * @param {string} room - Room name
   * @returns {boolean} True if valid
   */
  isValidRoomName(room) {
    // Basic validation - allow alphanumeric, underscores, and hyphens
    return /^[a-zA-Z0-9_-]+$/.test(room) && room.length <= 50;
  }

  /**
   * Start heartbeat interval
   */
  startHeartbeatInterval() {
    if (this.config.heartbeatInterval <= 0) {
      return;
    }

    setInterval(() => {
      this.sendHeartbeat();
    }, this.config.heartbeatInterval);
  }

  /**
   * Send heartbeat to all connections
   */
  sendHeartbeat() {
    try {
      const now = Date.now();
      const dashboardServer = getService('dashboardServer');
      const io = dashboardServer.getSocketIO();
      
      if (io) {
        io.emit('heartbeat', { timestamp: now });
      }

      // Check for inactive connections
      this.checkInactiveConnections(now);

    } catch (error) {
      logger.error('Error sending heartbeat:', error);
    }
  }

  /**
   * Check for inactive connections
   * @param {number} now - Current timestamp
   */
  checkInactiveConnections(now) {
    try {
      const timeout = this.config.heartbeatInterval * 2; // 2 missed heartbeats
      const inactiveConnections = [];

      for (const [socketId, connection] of this.connections.entries()) {
        if (now - connection.lastActivity > timeout) {
          inactiveConnections.push(socketId);
        }
      }

      for (const socketId of inactiveConnections) {
        const connection = this.connections.get(socketId);
        if (connection) {
          connection.socket.disconnect();
          logger.debug(`Disconnected inactive connection: ${socketId}`);
        }
      }

    } catch (error) {
      logger.error('Error checking inactive connections:', error);
    }
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    // Clean up every 5 minutes
    setInterval(() => {
      this.cleanup();
    }, 5 * 60 * 1000);
  }

  /**
   * Clean up expired data
   */
  cleanup() {
    try {
      // Clean up empty rooms
      for (const [room, connections] of this.rooms.entries()) {
        if (connections.size === 0) {
          this.rooms.delete(room);
        }
      }

      // Clean up empty subscriptions
      for (const [userId, subscriptions] of this.subscriptions.entries()) {
        if (subscriptions.size === 0) {
          this.subscriptions.delete(userId);
        }
      }

      // Clean up old message queues
      const cutoffTime = Date.now() - (60 * 60 * 1000); // 1 hour ago
      for (const [userId, queue] of this.messageQueue.entries()) {
        if (queue.length === 0) {
          this.messageQueue.delete(userId);
        } else if (queue[0].timestamp < cutoffTime) {
          // Remove old messages
          const filteredQueue = queue.filter(msg => msg.timestamp > cutoffTime);
          if (filteredQueue.length === 0) {
            this.messageQueue.delete(userId);
          } else {
            this.messageQueue.set(userId, filteredQueue);
          }
        }
      }

      logger.debug('WebSocket cleanup completed');

    } catch (error) {
      logger.error('Error during WebSocket cleanup:', error);
    }
  }

  /**
   * Get WebSocket service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalConnections: this.connections.size,
      connectedUsers: this.userConnections.size,
      totalSubscriptions: Array.from(this.subscriptions.values())
        .reduce((sum, set) => sum + set.size, 0),
      totalRooms: this.rooms.size,
      queuedMessages: Array.from(this.messageQueue.values())
        .reduce((sum, queue) => sum + queue.length, 0),
      config: this.config
    };
  }
}

module.exports = { DashboardWebSocket };
