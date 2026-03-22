/**
 * =============================================================================
 *  OAuth Providers
 *  OAuth authentication providers and token management
 * =============================================================================
 */

"use strict";

const crypto = require('crypto');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class OAuthProviders {
  constructor() {
    this.providers = new Map(); // providerId -> provider configuration
    this.tokens = new Map(); // tokenId -> token data
    this.sessions = new Map(); // sessionId -> session data
    this.config = {
      enabled: true,
      tokenExpiration: 3600000, // 1 hour
      refreshTokenExpiration: 2592000000, // 30 days
      sessionTimeout: 1800000, // 30 minutes
      maxSessions: 5,
      encryptionEnabled: true,
      stateExpiration: 600000 // 10 minutes
    };
  }

  /**
   * Initialize OAuth providers
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load providers
      await this.loadProviders();
      
      // Load tokens
      await this.loadTokens();
      
      // Load sessions
      await this.loadSessions();
      
      // Register default providers
      this.registerDefaultProviders();
      
      // Start cleanup intervals
      this.startCleanupIntervals();
      
      logger.info('OAuth providers initialized');
    } catch (error) {
      logger.error('Failed to initialize OAuth providers:', error);
      throw error;
    }
  }

  /**
   * Load OAuth configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('oauth_providers_config', {
        enabled: true,
        tokenExpiration: 3600000,
        refreshTokenExpiration: 2592000000,
        sessionTimeout: 1800000,
        maxSessions: 5,
        encryptionEnabled: true,
        stateExpiration: 600000,
        providers: {
          discord: true,
          google: true,
          github: true,
          twitter: true,
          facebook: true,
          spotify: true
        },
        security: {
          encryption: true,
          stateVerification: true,
          tokenValidation: true,
          sessionManagement: true
        },
        features: {
          tokenRefresh: true,
          sessionManagement: true,
          multiProvider: true,
          tokenRevocation: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('OAuth providers configuration loaded');
    } catch (error) {
      logger.error('Error loading OAuth providers configuration:', error);
    }
  }

  /**
   * Load providers
   */
  async loadProviders() {
    try {
      const jsonStore = getService('jsonStore');
      const providers = await jsonStore.read('oauth_providers', {});
      
      for (const [providerId, providerData] of Object.entries(providers)) {
        this.providers.set(providerId, providerData);
      }
      
      logger.debug(`Loaded ${this.providers.size} OAuth providers`);
    } catch (error) {
      logger.error('Error loading OAuth providers:', error);
    }
  }

  /**
   * Load tokens
   */
  async loadTokens() {
    try {
      const jsonStore = getService('jsonStore');
      const tokens = await jsonStore.read('oauth_tokens', {});
      
      for (const [tokenId, tokenData] of Object.entries(tokens)) {
        this.tokens.set(tokenId, tokenData);
      }
      
      logger.debug(`Loaded ${this.tokens.size} OAuth tokens`);
    } catch (error) {
      logger.error('Error loading OAuth tokens:', error);
    }
  }

  /**
   * Load sessions
   */
  async loadSessions() {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('oauth_sessions', {});
      
      for (const [sessionId, sessionData] of Object.entries(sessions)) {
        // Only load non-expired sessions
        if (Date.now() < sessionData.expiresAt) {
          this.sessions.set(sessionId, sessionData);
        }
      }
      
      logger.debug(`Loaded ${this.sessions.size} OAuth sessions`);
    } catch (error) {
      logger.error('Error loading OAuth sessions:', error);
    }
  }

  /**
   * Register default providers
   */
  registerDefaultProviders() {
    // Discord OAuth provider
    this.registerProvider('discord', {
      name: 'Discord',
      displayName: 'Discord',
      description: 'Discord OAuth2 provider',
      version: '2.0',
      authorizationUrl: 'https://discord.com/api/oauth2/authorize',
      tokenUrl: 'https://discord.com/api/oauth2/token',
      userInfoUrl: 'https://discord.com/api/users/@me',
      scopes: ['identify', 'email', 'guilds', 'guilds.join'],
      clientId: null,
      clientSecret: null,
      redirectUri: null,
      enabled: true,
      features: {
        userInfo: true,
        guildInfo: true,
        botPermissions: true
      }
    });

    // Google OAuth provider
    this.registerProvider('google', {
      name: 'Google',
      displayName: 'Google',
      description: 'Google OAuth2 provider',
      version: '2.0',
      authorizationUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
      tokenUrl: 'https://oauth2.googleapis.com/token',
      userInfoUrl: 'https://www.googleapis.com/oauth2/v2/userinfo',
      scopes: ['openid', 'profile', 'email'],
      clientId: null,
      clientSecret: null,
      redirectUri: null,
      enabled: true,
      features: {
        userInfo: true,
        gmailAccess: false,
        driveAccess: false
      }
    });

    // GitHub OAuth provider
    this.registerProvider('github', {
      name: 'GitHub',
      displayName: 'GitHub',
      description: 'GitHub OAuth2 provider',
      version: '2.0',
      authorizationUrl: 'https://github.com/login/oauth/authorize',
      tokenUrl: 'https://github.com/login/oauth/access_token',
      userInfoUrl: 'https://api.github.com/user',
      scopes: ['user', 'user:email'],
      clientId: null,
      clientSecret: null,
      redirectUri: null,
      enabled: true,
      features: {
        userInfo: true,
        repositoryAccess: false,
        organizationAccess: false
      }
    });

    // Twitter OAuth provider
    this.registerProvider('twitter', {
      name: 'Twitter',
      displayName: 'Twitter',
      description: 'Twitter OAuth2 provider',
      version: '2.0',
      authorizationUrl: 'https://twitter.com/i/oauth2/authorize',
      tokenUrl: 'https://api.twitter.com/2/oauth2/token',
      userInfoUrl: 'https://api.twitter.com/2/users/me',
      scopes: ['users.read', 'tweet.read'],
      clientId: null,
      clientSecret: null,
      redirectUri: null,
      enabled: false,
      features: {
        userInfo: true,
        tweetAccess: false
      }
    });

    // Facebook OAuth provider
    this.registerProvider('facebook', {
      name: 'Facebook',
      displayName: 'Facebook',
      description: 'Facebook OAuth2 provider',
      version: '2.12',
      authorizationUrl: 'https://www.facebook.com/v18.0/dialog/oauth',
      tokenUrl: 'https://graph.facebook.com/v18.0/oauth/access_token',
      userInfoUrl: 'https://graph.facebook.com/v18.0/me',
      scopes: ['email', 'public_profile'],
      clientId: null,
      clientSecret: null,
      redirectUri: null,
      enabled: false,
      features: {
        userInfo: true,
        friendAccess: false
      }
    });

    // Spotify OAuth provider
    this.registerProvider('spotify', {
      name: 'Spotify',
      displayName: 'Spotify',
      description: 'Spotify OAuth2 provider',
      version: '1.0',
      authorizationUrl: 'https://accounts.spotify.com/authorize',
      tokenUrl: 'https://accounts.spotify.com/api/token',
      userInfoUrl: 'https://api.spotify.com/v1/me',
      scopes: ['user-read-private', 'user-read-email'],
      clientId: null,
      clientSecret: null,
      redirectUri: null,
      enabled: false,
      features: {
        userInfo: true,
        playlistAccess: false,
        libraryAccess: false
      }
    });

    logger.debug('Registered default OAuth providers');
  }

  /**
   * Register OAuth provider
   * @param {string} providerId - Provider ID
   * @param {object} config - Provider configuration
   */
  registerProvider(providerId, config) {
    try {
      const provider = {
        id: providerId,
        name: config.name,
        displayName: config.displayName,
        description: config.description,
        version: config.version,
        authorizationUrl: config.authorizationUrl,
        tokenUrl: config.tokenUrl,
        userInfoUrl: config.userInfoUrl,
        scopes: config.scopes || [],
        clientId: config.clientId,
        clientSecret: config.clientSecret,
        redirectUri: config.redirectUri,
        enabled: config.enabled !== false,
        features: config.features || {},
        created: Date.now()
      };

      this.providers.set(providerId, provider);
      logger.info(`Registered OAuth provider: ${providerId}`);

    } catch (error) {
      logger.error('Error registering OAuth provider:', error);
    }
  }

  /**
   * Get authorization URL
   * @param {string} providerId - Provider ID
   * @param {object} options - Authorization options
   * @returns {object} Authorization URL result
   */
  getAuthorizationUrl(providerId, options = {}) {
    try {
      const provider = this.providers.get(providerId);
      
      if (!provider || !provider.enabled) {
        return { success: false, error: 'OAuth provider not available' };
      }

      if (!provider.clientId || !provider.redirectUri) {
        return { success: false, error: 'Provider not properly configured' };
      }

      // Generate state
      const state = this.generateState();
      
      // Store state
      this.storeState(state, {
        providerId,
        scopes: options.scopes || provider.scopes,
        timestamp: Date.now()
      });

      // Build authorization URL
      const params = new URLSearchParams({
        client_id: provider.clientId,
        redirect_uri: provider.redirectUri,
        response_type: 'code',
        scope: (options.scopes || provider.scopes).join(' '),
        state,
        access_type: 'offline',
        prompt: 'consent'
      });

      const authUrl = `${provider.authorizationUrl}?${params.toString()}`;

      return {
        success: true,
        url: authUrl,
        state,
        provider: {
          id: provider.id,
          name: provider.name,
          displayName: provider.displayName
        }
      };

    } catch (error) {
      logger.error('Error getting authorization URL:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Exchange authorization code for tokens
   * @param {string} providerId - Provider ID
   * @param {string} code - Authorization code
   * @param {string} state - OAuth state
   * @returns {object} Token exchange result
   */
  async exchangeCodeForTokens(providerId, code, state) {
    try {
      const provider = this.providers.get(providerId);
      
      if (!provider || !provider.enabled) {
        return { success: false, error: 'OAuth provider not available' };
      }

      // Verify state
      const stateData = this.getState(state);
      if (!stateData || stateData.providerId !== providerId) {
        return { success: false, error: 'Invalid state parameter' });
      }

      // Exchange code for tokens
      const tokenResult = await this.performTokenExchange(provider, code);
      
      if (!tokenResult.success) {
        return tokenResult;
      }

      // Store tokens
      const tokenId = this.generateTokenId();
      const tokenData = {
        id: tokenId,
        providerId,
        accessToken: tokenResult.accessToken,
        refreshToken: tokenResult.refreshToken,
        tokenType: tokenResult.tokenType,
        scope: tokenResult.scope,
        expiresIn: tokenResult.expiresIn,
        createdAt: Date.now(),
        expiresAt: Date.now() + (tokenResult.expiresIn * 1000),
        refreshTokenExpiresAt: Date.now() + this.config.refreshTokenExpiration,
        userId: null, // Will be set after getting user info
        userInfo: null
      };

      this.tokens.set(tokenId, tokenData);
      await this.saveToken(tokenId, tokenData);

      // Get user info
      const userInfo = await this.getUserInfo(providerId, tokenData.accessToken);
      if (userInfo.success) {
        tokenData.userInfo = userInfo.data;
        tokenData.userId = userInfo.data.id;
        await this.saveToken(tokenId, tokenData);
      }

      // Create session
      const sessionId = this.generateSessionId();
      const sessionData = {
        id: sessionId,
        providerId,
        tokenId,
        userId: tokenData.userId,
        createdAt: Date.now(),
        expiresAt: Date.now() + this.config.sessionTimeout,
        lastActivity: Date.now()
      };

      this.sessions.set(sessionId, sessionData);
      await this.saveSession(sessionId, sessionData);

      // Clean up state
      this.deleteState(state);

      logger.info(`OAuth exchange successful for provider ${providerId}`);
      return {
        success: true,
        sessionId,
        tokenId,
        userInfo: tokenData.userInfo
      };

    } catch (error) {
      logger.error('Error exchanging code for tokens:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Perform token exchange
   * @param {object} provider - Provider configuration
   * @param {string} code - Authorization code
   * @returns {object} Token exchange result
   */
  async performTokenExchange(provider, code) {
    try {
      // This would perform the actual token exchange
      // In a real implementation, this would make a request to the provider's token endpoint
      
      // Simulate token exchange
      await new Promise(resolve => setTimeout(resolve, 100));

      return {
        success: true,
        accessToken: this.generateAccessToken(),
        refreshToken: this.generateRefreshToken(),
        tokenType: 'Bearer',
        scope: provider.scopes.join(' '),
        expiresIn: 3600
      };

    } catch (error) {
      logger.error('Error performing token exchange:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get user info from provider
   * @param {string} providerId - Provider ID
   * @param {string} accessToken - Access token
   * @returns {object} User info result
   */
  async getUserInfo(providerId, accessToken) {
    try {
      const provider = this.providers.get(providerId);
      
      if (!provider || !provider.enabled) {
        return { success: false, error: 'OAuth provider not available' };
      }

      // This would fetch user info from the provider
      // In a real implementation, this would make a request to the provider's user info endpoint
      
      // Simulate user info fetch
      await new Promise(resolve => setTimeout(resolve, 50));

      const userInfo = {
        id: this.generateUserId(),
        username: 'testuser',
        email: 'test@example.com',
        avatar: null,
        provider: providerId
      };

      return { success: true, data: userInfo };

    } catch (error) {
      logger.error('Error getting user info:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Refresh access token
   * @param {string} tokenId - Token ID
   * @returns {object} Refresh result
   */
  async refreshAccessToken(tokenId) {
    try {
      const tokenData = this.tokens.get(tokenId);
      
      if (!tokenData) {
        return { success: false, error: 'Token not found' };
      }

      // Check if refresh token is expired
      if (Date.now() > tokenData.refreshTokenExpiresAt) {
        return { success: false, error: 'Refresh token expired' };
      }

      const provider = this.providers.get(tokenData.providerId);
      
      if (!provider || !provider.enabled) {
        return { success: false, error: 'OAuth provider not available' };
      }

      // Perform token refresh
      const refreshResult = await this.performTokenRefresh(provider, tokenData.refreshToken);
      
      if (!refreshResult.success) {
        return refreshResult;
      }

      // Update token data
      tokenData.accessToken = refreshResult.accessToken;
      tokenData.expiresAt = Date.now() + (refreshResult.expiresIn * 1000);
      tokenData.refreshToken = refreshResult.refreshToken || tokenData.refreshToken;
      tokenData.lastRefreshed = Date.now();

      await this.saveToken(tokenId, tokenData);

      logger.info(`Access token refreshed for provider ${provider.id}`);
      return { success: true };

    } catch (error) {
      logger.error('Error refreshing access token:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Perform token refresh
   * @param {object} provider - Provider configuration
   * @param {string} refreshToken - Refresh token
   * @returns {object} Refresh result
   */
  async performTokenRefresh(provider, refreshToken) {
    try {
      // This would perform the actual token refresh
      // In a real implementation, this would make a request to the provider's token endpoint
      
      // Simulate token refresh
      await new Promise(resolve => setTimeout(resolve, 100));

      return {
        success: true,
        accessToken: this.generateAccessToken(),
        refreshToken: this.generateRefreshToken(),
        expiresIn: 3600
      };

    } catch (error) {
      logger.error('Error performing token refresh:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Revoke token
   * @param {string} tokenId - Token ID
   * @returns {object} Revoke result
   */
  async revokeToken(tokenId) {
    try {
      const tokenData = this.tokens.get(tokenId);
      
      if (!tokenData) {
        return { success: false, error: 'Token not found' };
      }

      const provider = this.providers.get(tokenData.providerId);
      
      if (!provider || !provider.enabled) {
        return { success: false, error: 'OAuth provider not available' };
      }

      // This would revoke the token with the provider
      // In a real implementation, this would make a request to the provider's revoke endpoint
      
      // Remove token from storage
      this.tokens.delete(tokenId);
      await this.saveToken(tokenId, null);

      // Remove associated sessions
      const sessionsToRemove = Array.from(this.sessions.values())
        .filter(session => session.tokenId === tokenId);
      
      for (const session of sessionsToRemove) {
        this.sessions.delete(session.id);
        await this.saveSession(session.id, null);
      }

      logger.info(`Token revoked for provider ${provider.id}`);
      return { success: true };

    } catch (error) {
      logger.error('Error revoking token:', error);
      return { success: false, error: error.message };
    }
  }

  /**
   * Get session
   * @param {string} sessionId - Session ID
   * @returns {object|null} Session data
   */
  getSession(sessionId) {
    const session = this.sessions.get(sessionId);
    
    if (!session || Date.now() > session.expiresAt) {
      return null;
    }

    // Update last activity
    session.lastActivity = Date.now();
    return session;
  }

  /**
   * Get user sessions
   * @param {string} userId - User ID
   * @returns {Array} Array of sessions
   */
  getUserSessions(userId) {
    return Array.from(this.sessions.values())
      .filter(session => session.userId === userId && Date.now() < session.expiresAt);
  }

  /**
   * Store state
   * @param {string} state - State string
   * @param {object} data - State data
   */
  storeState(state, data) {
    // In a real implementation, this would store state in a database or cache
    // For now, we'll use a simple in-memory store
    const stateData = {
      ...data,
      storedAt: Date.now(),
      expiresAt: Date.now() + this.config.stateExpiration
    };

    // Store state (simplified - in production, use proper storage)
    this.stateStore = this.stateStore || new Map();
    this.stateStore.set(state, stateData);
  }

  /**
   * Get state
   * @param {string} state - State string
   * @returns {object|null} State data
   */
  getState(state) {
    const stateData = this.stateStore?.get(state);
    
    if (!stateData || Date.now() > stateData.expiresAt) {
      return null;
    }

    return stateData;
  }

  /**
   * Delete state
   * @param {string} state - State string
   */
  deleteState(state) {
    if (this.stateStore) {
      this.stateStore.delete(state);
    }
  }

  /**
   * Generate random state
   * @returns {string} Random state
   */
  generateState() {
    return crypto.randomBytes(32).toString('hex');
  }

  /**
   * Generate token ID
   * @returns {string} Token ID
   */
  generateTokenId() {
    return `token_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate session ID
   * @returns {string} Session ID
   */
  generateSessionId() {
    return `session_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Generate access token
   * @returns {string} Access token
   */
  generateAccessToken() {
    return crypto.randomBytes(32).toString('base64');
  }

  /**
   * Generate refresh token
   * @returns {string} Refresh token
   */
  generateRefreshToken() {
    return crypto.randomBytes(32).toString('base64');
  }

  /**
   * Generate user ID
   * @returns {string} User ID
   */
  generateUserId() {
    return Math.random().toString(36).substring(2, 15);
  }

  /**
   * Start cleanup intervals
   */
  startCleanupIntervals() {
    // Clean up expired tokens every hour
    setInterval(() => {
      this.cleanupExpiredTokens();
    }, 60 * 60 * 1000);

    // Clean up expired sessions every 5 minutes
    setInterval(() => {
      this.cleanupExpiredSessions();
    }, 5 * 60 * 1000);

    // Clean up expired states every minute
    setInterval(() => {
      this.cleanupExpiredStates();
    }, 60 * 1000);
  }

  /**
   * Clean up expired tokens
   */
  cleanupExpiredTokens() {
    try {
      const now = Date.now();
      const expiredTokens = [];

      for (const [tokenId, tokenData] of this.tokens.entries()) {
        if (now > tokenData.expiresAt) {
          expiredTokens.push(tokenId);
        }
      }

      for (const tokenId of expiredTokens) {
        this.tokens.delete(tokenId);
        this.saveToken(tokenId, null);
      }

      if (expiredTokens.length > 0) {
        logger.debug(`Cleaned up ${expiredTokens.length} expired OAuth tokens`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired tokens:', error);
    }
  }

  /**
   * Clean up expired sessions
   */
  cleanupExpiredSessions() {
    try {
      const now = Date.now();
      const expiredSessions = [];

      for (const [sessionId, sessionData] of this.sessions.entries()) {
        if (now > sessionData.expiresAt) {
          expiredSessions.push(sessionId);
        }
      }

      for (const sessionId of expiredSessions) {
        this.sessions.delete(sessionId);
        this.saveSession(sessionId, null);
      }

      if (expiredSessions.length > 0) {
        logger.debug(`Cleaned up ${expiredSessions.length} expired OAuth sessions`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired sessions:', error);
    }
  }

  /**
   * Clean up expired states
   */
  cleanupExpiredStates() {
    try {
      const now = Date.now();
      const expiredStates = [];

      if (this.stateStore) {
        for (const [state, stateData] of this.stateStore.entries()) {
          if (now > stateData.expiresAt) {
            expiredStates.push(state);
          }
        }

        for (const state of expiredStates) {
          this.stateStore.delete(state);
        }
      }

      if (expiredStates.length > 0) {
        logger.debug(`Cleaned up ${expiredStates.length} expired OAuth states`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired states:', error);
    }
  }

  /**
   * Save token to database
   */
  async saveToken(tokenId, tokenData) {
    try {
      const jsonStore = getService('jsonStore');
      const tokens = await jsonStore.read('oauth_tokens', {});
      
      if (tokenData) {
        tokens[tokenId] = tokenData;
      } else {
        delete tokens[tokenId];
      }
      
      await jsonStore.write('oauth_tokens', tokens);
    } catch (error) {
      logger.error('Error saving OAuth token:', error);
    }
  }

  /**
   * Save session to database
   */
  async saveSession(sessionId, sessionData) {
    try {
      const jsonStore = getService('jsonStore');
      const sessions = await jsonStore.read('oauth_sessions', {});
      
      if (sessionData) {
        sessions[sessionId] = sessionData;
      } else {
        delete sessions[sessionId];
      }
      
      await jsonStore.write('oauth_sessions', sessions);
    } catch (error) {
      logger.error('Error saving OAuth session:', error);
    }
  }

  /**
   * Get OAuth provider
   * @param {string} providerId - Provider ID
   * @returns {object|null} Provider configuration
   */
  getProvider(providerId) {
    return this.providers.get(providerId) || null;
  }

  /**
   * Get all providers
   * @param {object} filters - Provider filters
   * @returns {Array} Array of providers
   */
  getAllProviders(filters = {}) {
    let providers = Array.from(this.providers.values());

    // Apply filters
    if (filters.enabled !== undefined) {
      providers = providers.filter(p => p.enabled === filters.enabled);
    }

    return providers;
  }

  /**
   * Get OAuth providers statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      totalProviders: this.providers.size,
      enabledProviders: Array.from(this.providers.values()).filter(p => p.enabled).length,
      totalTokens: this.tokens.size,
      activeTokens: Array.from(this.tokens.values()).filter(t => Date.now() < t.expiresAt).length,
      totalSessions: this.sessions.size,
      activeSessions: Array.from(this.sessions.values()).filter(s => Date.now() < s.expiresAt).length,
      config: this.config
    };
  }
}

module.exports = { OAuthProviders };
