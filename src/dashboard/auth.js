/**
 * =============================================================================
 *  Dashboard Authentication
 *  Dashboard user authentication and session management
 * =============================================================================
 */

"use strict";

const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const crypto = require('crypto');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardAuth {
  constructor() {
    this.sessions = new Map(); // sessionId -> session data
    this.users = new Map(); // userId -> user data
    this.resetTokens = new Map(); // token -> reset data
    this.config = {
      jwtSecret: 'dashboard-secret-key-change-in-production',
      jwtExpiration: '24h',
      sessionTimeout: 3600000, // 1 hour
      maxSessionsPerUser: 3,
      passwordMinLength: 8,
      loginAttempts: {
        max: 5,
        window: 15 * 60 * 1000, // 15 minutes
        lockoutDuration: 30 * 60 * 1000 // 30 minutes
      }
    };
  }

  /**
   * Initialize dashboard authentication
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load users
      await this.loadUsers();
      
      // Load sessions
      await this.loadSessions();
      
      // Load reset tokens
      await this.loadResetTokens();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Dashboard authentication initialized');
    } catch (error) {
      logger.error('Failed to initialize dashboard authentication:', error);
      throw error;
    }
  }

  /**
   * Load authentication configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('dashboard_auth_config', {
        jwtSecret: 'dashboard-secret-key-change-in-production',
        jwtExpiration: '24h',
        sessionTimeout: 3600000,
        maxSessionsPerUser: 3,
        passwordMinLength: 8,
        loginAttempts: {
          max: 5,
          window: 15 * 60 * 1000,
          lockoutDuration: 30 * 60 * 1000
        },
        registration: {
          enabled: true,
          requireEmailVerification: false,
          defaultRole: 'user'
        },
        security: {
          enforceStrongPasswords: true,
          sessionEncryption: true,
          csrfProtection: true,
          rateLimiting: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard authentication configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard authentication configuration:', error);
    }
  }

  /**
   * Load users
   */
  async loadUsers() {
    try {
      const jsonStore = getService('jsonStore');
      const users = await jsonStore.read('dashboard_users', {});
      
      for (const [userId, userData] of Object.entries(users)) {
        this.users.set(userId, userData);
      }
      
      logger.debug(`Loaded ${this.users.size} dashboard users`);
    } catch (error) {
      logger.error('Error loading dashboard users:', error);
    }
  }

  /**
   * Load sessions
   */
  async loadSessions() {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('dashboard_sessions', {});
      
      for (const [sessionId, sessionData] of Object.entries(sessions)) {
        // Only load non-expired sessions
        if (Date.now() < sessionData.expiresAt) {
          this.sessions.set(sessionId, sessionData);
        }
      }
      
      logger.debug(`Loaded ${this.sessions.size} active dashboard sessions`);
    } catch (error) {
      logger.error('Error loading dashboard sessions:', error);
    }
  }

  /**
   * Load reset tokens
   */
  async loadResetTokens() {
    try {
      const jsonStore = getService('jsonStore');
      const resetTokens = await jsonStore.read('dashboard_reset_tokens', {});
      
      for (const [token, tokenData] of Object.entries(resetTokens)) {
        // Only load non-expired tokens
        if (Date.now() < tokenData.expiresAt) {
          this.resetTokens.set(token, tokenData);
        }
      }
      
      logger.debug(`Loaded ${this.resetTokens.size} reset tokens`);
    } catch (error) {
      logger.error('Error loading reset tokens:', error);
    }
  }

  /**
   * Handle login request
   */
  async handleLogin(req, res) {
    try {
      const { email, password, rememberMe = false } = req.body;

      if (!email || !password) {
        return res.status(400).json({
          success: false,
          error: 'Email and password are required'
        });
      }

      // Check login attempts
      const attemptCheck = await this.checkLoginAttempts(email);
      
      if (!attemptCheck.allowed) {
        return res.status(429).json({
          success: false,
          error: 'Too many failed login attempts. Please try again later.',
          locked: true,
          lockoutEnd: attemptCheck.lockoutEnd
        });
      }

      // Authenticate user
      const authResult = await this.authenticateUser(email, password);
      
      if (!authResult.success) {
        await this.recordLoginAttempt(email, false, {
          ipAddress: req.ip,
          userAgent: req.get('User-Agent')
        });
        
        return res.status(401).json({
          success: false,
          error: authResult.error
        });
      }

      // Record successful login
      await this.recordLoginAttempt(email, true, {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent')
      });

      // Create session
      const sessionResult = await this.createSession(authResult.user, {
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        rememberMe
      });

      if (!sessionResult.success) {
        return res.status(500).json({
          success: false,
          error: 'Failed to create session'
        });
      }

      // Set authentication cookie
      const cookieOptions = {
        httpOnly: true,
        secure: this.config.security?.sessionEncryption || false,
        sameSite: 'strict',
        maxAge: rememberMe ? 7 * 24 * 60 * 60 * 1000 : this.config.sessionTimeout
      };

      res.cookie('dashboard_token', sessionResult.token, cookieOptions);

      res.json({
        success: true,
        user: {
          id: authResult.user.id,
          email: authResult.user.email,
          username: authResult.user.username,
          role: authResult.user.role,
          avatar: authResult.user.avatar
        },
        sessionId: sessionResult.sessionId,
        expiresIn: rememberMe ? '7d' : '24h'
      });

    } catch (error) {
      logger.error('Error handling login:', error);
      res.status(500).json({
        success: false,
        error: 'Login failed'
      });
    }
  }

  /**
   * Handle logout request
   */
  async handleLogout(req, res) {
    try {
      const token = req.cookies?.dashboard_token || req.headers.authorization?.replace('Bearer ', '');
      
      if (token) {
        const authResult = await this.verifyToken(token);
        
        if (authResult.valid) {
          await this.deleteSession(authResult.sessionId);
        }
      }

      // Clear authentication cookie
      res.clearCookie('dashboard_token');

      res.json({
        success: true,
        message: 'Logged out successfully'
      });

    } catch (error) {
      logger.error('Error handling logout:', error);
      res.status(500).json({
        success: false,
        error: 'Logout failed'
      });
    }
  }

  /**
   * Handle register request
   */
  async handleRegister(req, res) {
    try {
      if (!this.config.registration.enabled) {
        return res.status(403).json({
          success: false,
          error: 'Registration is disabled'
        });
      }

      const { username, email, password, confirmPassword } = req.body;

      // Validate input
      if (!username || !email || !password) {
        return res.status(400).json({
          success: false,
          error: 'Username, email, and password are required'
        });
      }

      if (password !== confirmPassword) {
        return res.status(400).json({
          success: false,
          error: 'Passwords do not match'
        });
      }

      if (password.length < this.config.passwordMinLength) {
        return res.status(400).json({
          success: false,
          error: `Password must be at least ${this.config.passwordMinLength} characters long`
        });
      }

      // Check if user already exists
      if (await this.getUserByEmail(email)) {
        return res.status(409).json({
          success: false,
          error: 'A user with this email already exists'
        });
      }

      if (await this.getUserByUsername(username)) {
        return res.status(409).json({
          success: false,
          error: 'A user with this username already exists'
        });
      }

      // Validate password strength
      if (this.config.security?.enforceStrongPasswords) {
        const passwordValidation = this.validatePasswordStrength(password);
        if (!passwordValidation.valid) {
          return res.status(400).json({
            success: false,
            error: passwordValidation.error
          });
        }
      }

      // Create user
      const userResult = await this.createUser({
        username,
        email,
        password,
        role: this.config.registration.defaultRole
      });

      if (!userResult.success) {
        return res.status(500).json({
          success: false,
          error: 'Failed to create user'
        });
      }

      res.status(201).json({
        success: true,
        message: 'User created successfully. You can now log in.',
        user: {
          id: userResult.user.id,
          username: userResult.user.username,
          email: userResult.user.email,
          role: userResult.user.role
        }
      });

    } catch (error) {
      logger.error('Error handling registration:', error);
      res.status(500).json({
        success: false,
        error: 'Registration failed'
      });
    }
  }

  /**
   * Handle refresh token request
   */
  async handleRefreshToken(req, res) {
    try {
      const token = req.cookies?.dashboard_token || req.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return res.status(401).json({
          success: false,
          error: 'No token provided'
        });
      }

      const authResult = await this.verifyToken(token);
      
      if (!authResult.valid) {
        return res.status(401).json({
          success: false,
          error: 'Invalid token'
        });
      }

      // Update session
      const sessionResult = await this.updateSession(authResult.sessionId);
      
      if (!sessionResult.success) {
        return res.status(500).json({
          success: false,
          error: 'Failed to refresh session'
        });
      }

      // Set new token cookie
      const cookieOptions = {
        httpOnly: true,
        secure: this.config.security?.sessionEncryption || false,
        sameSite: 'strict',
        maxAge: this.config.sessionTimeout
      };

      res.cookie('dashboard_token', sessionResult.token, cookieOptions);

      res.json({
        success: true,
        token: sessionResult.token,
        expiresIn: '24h'
      });

    } catch (error) {
      logger.error('Error handling token refresh:', error);
      res.status(500).json({
        success: false,
        error: 'Token refresh failed'
      });
    }
  }

  /**
   * Authenticate user
   * @param {string} email - User email
   * @param {string} password - User password
   * @returns {object} Authentication result
   */
  async authenticateUser(email, password) {
    try {
      const user = await this.getUserByEmail(email);
      
      if (!user) {
        return { success: false, error: 'Invalid email or password' };
      }

      const passwordValid = await this.verifyPassword(password, user.passwordHash);
      
      if (!passwordValid) {
        return { success: false, error: 'Invalid email or password' };
      }

      // Check if user is active
      if (user.status !== 'active') {
        return { success: false, error: 'Account is disabled' };
      }

      return { success: true, user };

    } catch (error) {
      logger.error('Error authenticating user:', error);
      return { success: false, error: 'Authentication failed' };
    }
  }

  /**
   * Create user
   * @param {object} userData - User data
   * @returns {object} User creation result
   */
  async createUser(userData) {
    try {
      const userId = this.generateUserId();
      const passwordHash = await this.hashPassword(userData.password);

      const user = {
        id: userId,
        username: userData.username,
        email: userData.email,
        passwordHash,
        role: userData.role || 'user',
        status: 'active',
        createdAt: Date.now(),
        lastLogin: null,
        preferences: {
          theme: 'light',
          notifications: true,
          language: 'en'
        }
      };

      this.users.set(userId, user);
      await this.saveUser(userId, user);

      logger.info(`Created dashboard user: ${user.email}`);

      return { success: true, user };

    } catch (error) {
      logger.error('Error creating user:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Create session
   * @param {object} user - User object
   * @param {object} sessionData - Session data
   * @returns {object} Session creation result
   */
  async createSession(user, sessionData = {}) {
    try {
      // Check session limit
      const userSessions = Array.from(this.sessions.values())
        .filter(s => s.userId === user.id && Date.now() < s.expiresAt);

      if (userSessions.length >= this.config.maxSessionsPerUser) {
        // Remove oldest session
        const oldestSession = userSessions.sort((a, b) => a.createdAt - b.createdAt)[0];
        this.sessions.delete(oldestSession.id);
        await this.saveSession(oldestSession.id, null);
      }

      const sessionId = this.generateSessionId();
      const token = this.generateJWT(user, sessionId);

      const session = {
        id: sessionId,
        userId: user.id,
        token,
        createdAt: Date.now(),
        lastAccessed: Date.now(),
        expiresAt: Date.now() + (sessionData.rememberMe ? 7 * 24 * 60 * 60 * 1000 : this.config.sessionTimeout),
        data: {
          ipAddress: sessionData.ipAddress,
          userAgent: sessionData.userAgent,
          rememberMe: sessionData.rememberMe || false
        },
        active: true
      };

      this.sessions.set(sessionId, session);
      await this.saveSession(sessionId, session);

      // Update user's last login
      user.lastLogin = Date.now();
      await this.saveUser(user.id, user);

      return { success: true, sessionId, token };

    } catch (error) {
      logger.error('Error creating session:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Update session
   * @param {string} sessionId - Session ID
   * @returns {object} Update result
   */
  async updateSession(sessionId) {
    try {
      const session = this.sessions.get(sessionId);
      
      if (!session || !session.active) {
        return { success: false, error: 'Session not found' };
      }

      // Check if session has expired
      if (Date.now() > session.expiresAt) {
        this.sessions.delete(sessionId);
        await this.saveSession(sessionId, null);
        return { success: false, error: 'Session expired' };
      }

      // Update session
      session.lastAccessed = Date.now();
      session.expiresAt = Date.now() + this.config.sessionTimeout;

      // Generate new token
      const user = this.users.get(session.userId);
      session.token = this.generateJWT(user, sessionId);

      await this.saveSession(sessionId, session);

      return { success: true, token: session.token };

    } catch (error) {
      logger.error('Error updating session:', error);
      return { success: false, error: error.message };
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
   * Verify JWT token
   * @param {string} token - JWT token
   * @returns {object} Verification result
   */
  async verifyToken(token) {
    try {
      const decoded = jwt.verify(token, this.config.jwtSecret);
      
      const session = this.sessions.get(decoded.sessionId);
      
      if (!session || !session.active || Date.now() > session.expiresAt) {
        return { valid: false, error: 'Session expired or invalid' };
      }

      const user = this.users.get(decoded.userId);
      
      if (!user || user.status !== 'active') {
        return { valid: false, error: 'User not found or inactive' };
      }

      return {
        valid: true,
        user,
        sessionId: decoded.sessionId
      };

    } catch (error) {
      logger.error('Error verifying token:', error);
      return { valid: false, error: error.message };
    }
  }

  /**
   * Generate JWT token
   * @param {object} user - User object
   * @param {string} sessionId - Session ID
   * @returns {string} JWT token
   */
  generateJWT(user, sessionId) {
    const payload = {
      userId: user.id,
      sessionId,
      role: user.role,
      username: user.username
    };

    return jwt.sign(payload, this.config.jwtSecret, {
      expiresIn: this.config.jwtExpiration,
      issuer: 'discord-bot-dashboard',
      audience: 'dashboard-users'
    });
  }

  /**
   * Hash password
   * @param {string} password - Plain password
   * @returns {string} Hashed password
   */
  async hashPassword(password) {
    const saltRounds = 12;
    return await bcrypt.hash(password, saltRounds);
  }

  /**
   * Verify password
   * @param {string} password - Plain password
   * @param {string} hashedPassword - Hashed password
   * @returns {boolean} True if password matches
   */
  async verifyPassword(password, hashedPassword) {
    return await bcrypt.compare(password, hashedPassword);
  }

  /**
   * Validate password strength
   * @param {string} password - Password to validate
   * @returns {object} Validation result
   */
  validatePasswordStrength(password) {
    const minLength = this.config.passwordMinLength;
    const hasUpperCase = /[A-Z]/.test(password);
    const hasLowerCase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*(),.?":{}|<>]/.test(password);

    if (password.length < minLength) {
      return { valid: false, error: `Password must be at least ${minLength} characters long` };
    }

    if (!hasUpperCase || !hasLowerCase || !hasNumbers) {
      return { valid: false, error: 'Password must contain uppercase, lowercase, and numbers' };
    }

    if (!hasSpecialChar) {
      return { valid: false, error: 'Password must contain at least one special character' };
    }

    return { valid: true };
  }

  /**
   * Get user by email
   * @param {string} email - User email
   * @returns {object|null} User object
   */
  async getUserByEmail(email) {
    for (const user of this.users.values()) {
      if (user.email === email) {
        return user;
      }
    }
    return null;
  }

  /**
   * Get user by username
   * @param {string} username - Username
   * @returns {object|null} User object
   */
  async getUserByUsername(username) {
    for (const user of this.users.values()) {
      if (user.username === username) {
        return user;
      }
    }
    return null;
  }

  /**
   * Check login attempts
   * @param {string} email - Email address
   * @returns {object} Check result
   */
  async checkLoginAttempts(email) {
    // This would integrate with a proper login attempts tracking system
    // For now, we'll return a basic check
    return {
      allowed: true,
      attempts: 0,
      maxAttempts: this.config.loginAttempts.max
    };
  }

  /**
   * Record login attempt
   * @param {string} email - Email address
   * @param {boolean} success - Login success
   * @param {object} metadata - Attempt metadata
   */
  async recordLoginAttempt(email, success, metadata = {}) {
    // This would integrate with a proper login attempts tracking system
    logger.info(`Login attempt for ${email}: ${success ? 'success' : 'failed'}`);
  }

  /**
   * Generate user ID
   * @returns {string} User ID
   */
  generateUserId() {
    return `user_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
  }

  /**
   * Generate session ID
   * @returns {string} Session ID
   */
  generateSessionId() {
    return `sess_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
  }

  /**
   * Start cleanup interval
   */
  startCleanupInterval() {
    // Clean up expired sessions every hour
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, 60 * 60 * 1000);
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions() {
    try {
      const now = Date.now();
      const expiredSessions = [];

      for (const [sessionId, session] of this.sessions.entries()) {
        if (now > session.expiresAt) {
          expiredSessions.push(sessionId);
        }
      }

      for (const sessionId of expiredSessions) {
        this.sessions.delete(sessionId);
        this.saveSession(sessionId, null);
      }

      if (expiredSessions.length > 0) {
        logger.debug(`Cleaned up ${expiredSessions.length} expired dashboard sessions`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired sessions:', error);
    }
  }

  /**
   * Save user to database
   */
  async saveUser(userId, user) {
    try {
      const jsonStore = getService('jsonStore');
      const users = await jsonStore.read('dashboard_users', {});
      
      if (user) {
        users[userId] = user;
      } else {
        delete users[userId];
      }
      
      await jsonStore.write('dashboard_users', users);
    } catch (error) {
      logger.error('Error saving user:', error);
    }
  }

  /**
   * Save session to database
   */
  async saveSession(sessionId, session) {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('dashboard_sessions', {});
      
      if (session) {
        sessions[sessionId] = session;
      } else {
        delete sessions[sessionId];
      }
      
      await jsonStore.write('dashboard_sessions', sessions);
    } catch (error) {
      logger.error('Error saving session:', error);
    }
  }

  /**
   * Get authentication statistics
   * @returns {object} Authentication statistics
   */
  getStatistics() {
    return {
      totalUsers: this.users.size,
      activeSessions: this.sessions.size,
      activeResetTokens: this.resetTokens.size,
      config: this.config
    };
  }
}

module.exports = { DashboardAuth };
