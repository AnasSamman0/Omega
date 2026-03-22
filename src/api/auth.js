/**
 * =============================================================================
 *  Authentication Service
 *  API authentication and authorization system
 * =============================================================================
 */

"use strict";

const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class AuthenticationService {
  constructor() {
    this.tokens = new Map(); // token -> token data
    this.sessions = new Map(); // sessionId -> session data
    this.refreshTokens = new Map(); // refreshToken -> token data
    this.config = {
      jwtSecret: 'your-secret-key-change-in-production',
      jwtExpiration: '1h',
      refreshExpiration: '7d',
      tokenLength: 32,
      maxTokensPerUser: 5,
      maxSessionsPerUser: 10,
      passwordMinLength: 8,
      loginAttempts: {
        max: 5,
        window: 15 * 60 * 1000, // 15 minutes
        lockoutDuration: 30 * 60 * 1000 // 30 minutes
      }
    };
  }

  /**
   * Initialize authentication service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load tokens and sessions
      await this.loadTokens();
      await this.loadSessions();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Authentication service initialized');
    } catch (error) {
      logger.error('Failed to initialize authentication service:', error);
      throw error;
    }
  }

  /**
   * Load authentication configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('auth_config', {
        jwtSecret: 'your-secret-key-change-in-production',
        jwtExpiration: '1h',
        refreshExpiration: '7d',
        tokenLength: 32,
        maxTokensPerUser: 5,
        maxSessionsPerUser: 10,
        passwordMinLength: 8,
        loginAttempts: {
          max: 5,
          window: 15 * 60 * 1000,
          lockoutDuration: 30 * 60 * 1000
        },
        oauth: {
          discord: {
            enabled: false,
            clientId: null,
            clientSecret: null,
            redirectUri: null
          },
          google: {
            enabled: false,
            clientId: null,
            clientSecret: null,
            redirectUri: null
          }
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Authentication configuration loaded');
    } catch (error) {
      logger.error('Error loading authentication configuration:', error);
    }
  }

  /**
   * Load tokens
   */
  async loadTokens() {
    try {
      const jsonStore = getService('jsonStore');
      const tokens = await jsonStore.read('auth_tokens', {});
      
      for (const [tokenId, tokenData] of Object.entries(tokens)) {
        this.tokens.set(tokenId, tokenData);
      }
      
      logger.debug(`Loaded ${this.tokens.size} authentication tokens`);
    } catch (error) {
      logger.error('Error loading tokens:', error);
    }
  }

  /**
   * Load sessions
   */
  async loadSessions() {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('auth_sessions', {});
      
      for (const [sessionId, sessionData] of Object.entries(sessions)) {
        this.sessions.set(sessionId, sessionData);
      }
      
      logger.debug(`Loaded ${this.sessions.size} authentication sessions`);
    } catch (error) {
      logger.error('Error loading sessions:', error);
    }
  }

  /**
   * Generate JWT token
   * @param {object} payload - Token payload
   * @returns {string} JWT token
   */
  generateJWT(payload) {
    try {
      return jwt.sign(payload, this.config.jwtSecret, {
        expiresIn: this.config.jwtExpiration,
        issuer: 'discord-bot-api',
        audience: 'discord-bot-users'
      });
    } catch (error) {
      logger.error('Error generating JWT:', error);
      throw error;
    }
  }

  /**
   * Verify JWT token
   * @param {string} token - JWT token
   * @returns {object} Verification result
   */
  verifyJWT(token) {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret, {
        issuer: 'discord-bot-api',
        audience: 'discord-bot-users'
      });

      return { valid: true, decoded };
    } catch (error) {
      return { valid: false, error: error.message };
    }
  }

  /**
   * Generate refresh token
   * @param {string} userId - User ID
   * @returns {object} Refresh token data
   */
  generateRefreshToken(userId) {
    try {
      const refreshToken = crypto.randomBytes(this.config.tokenLength).toString('hex');
      const tokenId = `rt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;

      const tokenData = {
        id: tokenId,
        token: refreshToken,
        userId,
        createdAt: Date.now(),
        expiresAt: Date.now() + this.parseExpiration(this.config.refreshExpiration),
        lastUsed: Date.now(),
        usageCount: 0
      };

      this.refreshTokens.set(refreshToken, tokenData);
      this.saveRefreshToken(refreshToken, tokenData);

      return {
        token: refreshToken,
        expiresAt: tokenData.expiresAt
      };

    } catch (error) {
      logger.error('Error generating refresh token:', error);
      throw error;
    }
  }

  /**
   * Verify refresh token
   * @param {string} refreshToken - Refresh token
   * @returns {object} Verification result
   */
  verifyRefreshToken(refreshToken) {
    try {
      const tokenData = this.refreshTokens.get(refreshToken);
      
      if (!tokenData) {
        return { valid: false, error: 'Token not found' };
      }

      if (Date.now() > tokenData.expiresAt) {
        this.refreshTokens.delete(refreshToken);
        return { valid: false, error: 'Token expired' };
      }

      // Update usage
      tokenData.lastUsed = Date.now();
      tokenData.usageCount++;
      this.saveRefreshToken(refreshToken, tokenData);

      return { valid: true, tokenData };

    } catch (error) {
      logger.error('Error verifying refresh token:', error);
      return { valid: false, error: error.message };
    }
  }

  /**
   * Create session
   * @param {string} userId - User ID
   * @param {object} sessionData - Additional session data
   * @returns {object} Session data
   */
  async createSession(userId, sessionData = {}) {
    try {
      const sessionId = crypto.randomBytes(this.config.tokenLength).toString('hex');
      
      const session = {
        id: sessionId,
        userId,
        createdAt: Date.now(),
        lastAccessed: Date.now(),
        expiresAt: Date.now() + this.parseExpiration(this.config.jwtExpiration),
        data: sessionData,
        userAgent: sessionData.userAgent,
        ipAddress: sessionData.ipAddress
      };

      // Check session limit
      const userSessions = Array.from(this.sessions.values())
        .filter(s => s.userId === userId && Date.now() < s.expiresAt);

      if (userSessions.length >= this.config.maxSessionsPerUser) {
        // Remove oldest session
        const oldestSession = userSessions.sort((a, b) => a.createdAt - b.createdAt)[0];
        this.sessions.delete(oldestSession.id);
        await this.saveSession(oldestSession.id, null);
      }

      this.sessions.set(sessionId, session);
      await this.saveSession(sessionId, session);

      return session;

    } catch (error) {
      logger.error('Error creating session:', error);
      throw error;
    }
  }

  /**
   * Get session
   * @param {string} sessionId - Session ID
   * @returns {object|null} Session data
   */
  async getSession(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      
      if (!session || Date.now() > session.expiresAt) {
        if (session) {
          this.sessions.delete(sessionId);
          await this.saveSession(sessionId, null);
        }
        return null;
      }

      // Update last accessed
      session.lastAccessed = Date.now();
      await this.saveSession(sessionId, session);

      return session;

    } catch (error) {
      logger.error('Error getting session:', error);
      return null;
    }
  }

  /**
   * Delete session
   * @param {string} sessionId - Session ID
   */
  async deleteSession(sessionId) {
    try {
      this.sessions.delete(sessionId);
      await this.saveSession(sessionId, null);
    } catch (error) {
      logger.error('Error deleting session:', error);
    }
  }

  /**
   * Delete all user sessions
   * @param {string} userId - User ID
   */
  async deleteUserSessions(userId) {
    try {
      const sessionsToDelete = [];
      
      for (const [sessionId, session] of this.sessions.entries()) {
        if (session.userId === userId) {
          sessionsToDelete.push(sessionId);
        }
      }

      for (const sessionId of sessionsToDelete) {
        this.sessions.delete(sessionId);
        await this.saveSession(sessionId, null);
      }

      logger.info(`Deleted ${sessionsToDelete.length} sessions for user ${userId}`);

    } catch (error) {
      logger.error('Error deleting user sessions:', error);
    }
  }

  /**
   * Hash password
   * @param {string} password - Plain password
   * @returns {string} Hashed password
   */
  async hashPassword(password) {
    try {
      const saltRounds = 12;
      return await bcrypt.hash(password, saltRounds);
    } catch (error) {
      logger.error('Error hashing password:', error);
      throw error;
    }
  }

  /**
   * Verify password
   * @param {string} password - Plain password
   * @param {string} hashedPassword - Hashed password
   * @returns {boolean} True if password matches
   */
  async verifyPassword(password, hashedPassword) {
    try {
      return await bcrypt.compare(password, hashedPassword);
    } catch (error) {
      logger.error('Error verifying password:', error);
      return false;
    }
  }

  /**
   * Check login attempts
   * @param {string} identifier - User identifier (email, IP, etc.)
   * @returns {object} Check result
   */
  async checkLoginAttempts(identifier) {
    try {
      const jsonStore = getService('jsonStore');
      const loginAttempts = await jsonStore.read('login_attempts', {});
      
      const attempts = loginAttempts[identifier] || [];
      const now = Date.now();
      
      // Filter recent attempts
      const recentAttempts = attempts.filter(attempt => 
        now - attempt.timestamp < this.config.loginAttempts.window
      );

      // Update attempts
      loginAttempts[identifier] = recentAttempts;
      await jsonStore.write('login_attempts', loginAttempts);

      // Check if locked out
      const lockoutEnd = recentAttempts
        .filter(attempt => attempt.success === false)
        .sort((a, b) => b.timestamp - a.timestamp)[0]?.timestamp + this.config.loginAttempts.lockoutDuration;

      if (lockoutEnd && now < lockoutEnd) {
        return {
          allowed: false,
          locked: true,
          lockoutEnd,
          attempts: recentAttempts.filter(a => !a.success).length,
          maxAttempts: this.config.loginAttempts.max
        };
      }

      return {
        allowed: true,
        locked: false,
        attempts: recentAttempts.filter(a => !a.success).length,
        maxAttempts: this.config.loginAttempts.max
      };

    } catch (error) {
      logger.error('Error checking login attempts:', error);
      return { allowed: true, locked: false };
    }
  }

  /**
   * Record login attempt
   * @param {string} identifier - User identifier
   * @param {boolean} success - Login success
   * @param {object} metadata - Additional metadata
   */
  async recordLoginAttempt(identifier, success, metadata = {}) {
    try {
      const jsonStore = getService('jsonStore');
      const loginAttempts = await jsonStore.read('login_attempts', {});
      
      if (!loginAttempts[identifier]) {
        loginAttempts[identifier] = [];
      }

      loginAttempts[identifier].push({
        timestamp: Date.now(),
        success,
        ipAddress: metadata.ipAddress,
        userAgent: metadata.userAgent
      });

      // Keep only recent attempts
      loginAttempts[identifier] = loginAttempts[identifier].filter(attempt =>
        Date.now() - attempt.timestamp < this.config.loginAttempts.window * 2
      );

      await jsonStore.write('login_attempts', loginAttempts);

    } catch (error) {
      logger.error('Error recording login attempt:', error);
    }
  }

  /**
   * Authenticate user
   * @param {string} identifier - User identifier (email, username)
   * @param {string} password - User password
   * @param {object} metadata - Request metadata
   * @returns {object} Authentication result
   */
  async authenticateUser(identifier, password, metadata = {}) {
    try {
      // Check login attempts
      const attemptCheck = await this.checkLoginAttempts(identifier);
      
      if (!attemptCheck.allowed) {
        await this.recordLoginAttempt(identifier, false, metadata);
        
        return {
          success: false,
          error: 'Too many failed login attempts. Please try again later.',
          locked: true,
          lockoutEnd: attemptCheck.lockoutEnd
        };
      }

      // Get user (this would integrate with your user service)
      const userService = getService('userService'); // Assuming you have a user service
      const user = await userService.getUserByIdentifier(identifier);

      if (!user) {
        await this.recordLoginAttempt(identifier, false, metadata);
        return { success: false, error: 'Invalid credentials' };
      }

      // Verify password
      const passwordValid = await this.verifyPassword(password, user.passwordHash);
      
      if (!passwordValid) {
        await this.recordLoginAttempt(identifier, false, metadata);
        return { success: false, error: 'Invalid credentials' };
      }

      // Record successful login
      await this.recordLoginAttempt(identifier, true, metadata);

      // Create session
      const session = await this.createSession(user.id, metadata);

      // Generate tokens
      const jwtPayload = {
        userId: user.id,
        sessionId: session.id,
        roles: user.roles || [],
        permissions: user.permissions || []
      };

      const accessToken = this.generateJWT(jwtPayload);
      const refreshToken = this.generateRefreshToken(user.id);

      return {
        success: true,
        user: {
          id: user.id,
          username: user.username,
          email: user.email,
          roles: user.roles || [],
          permissions: user.permissions || []
        },
        tokens: {
          accessToken,
          refreshToken: refreshToken.token,
          expiresIn: this.parseExpiration(this.config.jwtExpiration),
          tokenType: 'Bearer'
        },
        session: {
          id: session.id,
          createdAt: session.createdAt
        }
      };

    } catch (error) {
      logger.error('Error authenticating user:', error);
      return { success: false, error: 'Authentication failed' };
    }
  }

  /**
   * Refresh access token
   * @param {string} refreshToken - Refresh token
   * @returns {object} Refresh result
   */
  async refreshAccessToken(refreshToken) {
    try {
      const verification = this.verifyRefreshToken(refreshToken);
      
      if (!verification.valid) {
        return { success: false, error: verification.error };
      }

      const tokenData = verification.tokenData;
      
      // Get user
      const userService = getService('userService');
      const user = await userService.getUserById(tokenData.userId);

      if (!user) {
        return { success: false, error: 'User not found' };
      }

      // Generate new tokens
      const jwtPayload = {
        userId: user.id,
        roles: user.roles || [],
        permissions: user.permissions || []
      };

      const accessToken = this.generateJWT(jwtPayload);
      const newRefreshToken = this.generateRefreshToken(user.id);

      // Remove old refresh token
      this.refreshTokens.delete(refreshToken);
      await this.saveRefreshToken(refreshToken, null);

      return {
        success: true,
        tokens: {
          accessToken,
          refreshToken: newRefreshToken.token,
          expiresIn: this.parseExpiration(this.config.jwtExpiration),
          tokenType: 'Bearer'
        }
      };

    } catch (error) {
      logger.error('Error refreshing access token:', error);
      return { success: false, error: 'Token refresh failed' };
    }
  }

  /**
   * Logout user
   * @param {string} sessionId - Session ID
   * @param {string} refreshToken - Refresh token
   */
  async logout(sessionId, refreshToken) {
    try {
      // Delete session
      if (sessionId) {
        await this.deleteSession(sessionId);
      }

      // Delete refresh token
      if (refreshToken) {
        this.refreshTokens.delete(refreshToken);
        await this.saveRefreshToken(refreshToken, null);
      }

      logger.info('User logged out successfully');

    } catch (error) {
      logger.error('Error during logout:', error);
    }
  }

  /**
   * Parse expiration string to milliseconds
   * @param {string} expiration - Expiration string (e.g., '1h', '7d')
   * @returns {number} Milliseconds
   */
  parseExpiration(expiration) {
    const unit = expiration.slice(-1);
    const value = parseInt(expiration.slice(0, -1));

    switch (unit) {
      case 's': return value * 1000;
      case 'm': return value * 60 * 1000;
      case 'h': return value * 60 * 60 * 1000;
      case 'd': return value * 24 * 60 * 60 * 1000;
      default: return value;
    }
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    // Clean up expired tokens and sessions every hour
    setInterval(() => {
      this.cleanupExpiredData();
    }, 60 * 60 * 1000);
  }

  /**
   * Clean up expired tokens and sessions
   */
  cleanupExpiredData() {
    try {
      const now = Date.now();
      let cleanedTokens = 0;
      let cleanedSessions = 0;

      // Clean expired refresh tokens
      for (const [token, tokenData] of this.refreshTokens.entries()) {
        if (now > tokenData.expiresAt) {
          this.refreshTokens.delete(token);
          this.saveRefreshToken(token, null);
          cleanedTokens++;
        }
      }

      // Clean expired sessions
      for (const [sessionId, sessionData] of this.sessions.entries()) {
        if (now > sessionData.expiresAt) {
          this.sessions.delete(sessionId);
          this.saveSession(sessionId, null);
          cleanedSessions++;
        }
      }

      if (cleanedTokens > 0 || cleanedSessions > 0) {
        logger.debug(`Cleaned up ${cleanedTokens} expired tokens and ${cleanedSessions} expired sessions`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired data:', error);
    }
  }

  /**
   * Save session to database
   */
  async saveSession(sessionId, sessionData) {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('auth_sessions', {});
      
      if (sessionData) {
        sessions[sessionId] = sessionData;
      } else {
        delete sessions[sessionId];
      }
      
      await jsonStore.write('auth_sessions', sessions);
    } catch (error) {
      logger.error('Error saving session:', error);
    }
  }

  /**
   * Save refresh token to database
   */
  async saveRefreshToken(refreshToken, tokenData) {
    try {
      const jsonStore = getService('jsonStore');
      const refreshTokens = await jsonStore.read('refresh_tokens', {});
      
      if (tokenData) {
        refreshTokens[refreshToken] = tokenData;
      } else {
        delete refreshTokens[refreshToken];
      }
      
      await jsonStore.write('refresh_tokens', refreshTokens);
    } catch (error) {
      logger.error('Error saving refresh token:', error);
    }
  }

  /**
   * Get authentication service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      activeTokens: this.tokens.size,
      activeSessions: this.sessions.size,
      refreshTokens: this.refreshTokens.size,
      config: this.config
    };
  }
}

module.exports = { AuthenticationService };
