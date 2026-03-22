/**
 * =============================================================================
 *  Dashboard Server
 *  Express server with Socket.IO for real-time dashboard
 * =============================================================================
 */

"use strict";

const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const path = require('path');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class DashboardServer {
  constructor() {
    this.app = express();
    this.server = null;
    this.io = null;
    this.config = {
      port: 3002,
      host: 'localhost',
      environment: 'development',
      cors: {
        origin: ['http://localhost:3000', 'http://localhost:3002'],
        credentials: true
      }
    };
  }

  /**
   * Initialize dashboard server
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Setup Express app
      this.setupExpress();
      
      // Setup Socket.IO
      this.setupSocketIO();
      
      // Setup routes
      this.setupRoutes();
      
      // Setup middleware
      this.setupMiddleware();
      
      // Setup error handling
      this.setupErrorHandling();
      
      logger.info('Dashboard server initialized');
    } catch (error) {
      logger.error('Failed to initialize dashboard server:', error);
      throw error;
    }
  }

  /**
   * Load server configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('dashboard_server_config', {
        port: 3002,
        host: 'localhost',
        environment: 'development',
        cors: {
          origin: ['http://localhost:3000', 'http://localhost:3002'],
          credentials: true
        },
        ssl: {
          enabled: false,
          keyPath: null,
          certPath: null
        },
        compression: true,
        staticFiles: true,
        maxConnections: 1000,
        keepAliveTimeout: 5000,
        headersTimeout: 6000
      });

      this.config = { ...this.config, ...config };
      logger.debug('Dashboard server configuration loaded');
    } catch (error) {
      logger.error('Error loading dashboard server configuration:', error);
    }
  }

  /**
   * Setup Express app
   */
  setupExpress() {
    // Set view engine
    this.app.set('view engine', 'ejs');
    this.app.set('views', path.join(__dirname, 'views'));

    // Configure JSON parsing
    this.app.use(express.json({ limit: '10mb' }));
    this.app.use(express.urlencoded({ extended: true, limit: '10mb' }));

    // Trust proxy if configured
    if (this.config.trustProxy) {
      this.app.set('trust proxy', this.config.trustProxy);
    }
  }

  /**
   * Setup Socket.IO
   */
  setupSocketIO() {
    // Create HTTP server
    this.server = http.createServer(this.app);

    // Setup Socket.IO with CORS
    this.io = socketIo(this.server, {
      cors: {
        origin: this.config.cors.origin,
        credentials: this.config.cors.credentials
      },
      transports: ['websocket', 'polling'],
      pingTimeout: 60000,
      pingInterval: 25000
    });

    // Setup Socket.IO middleware
    this.io.use(this.socketAuthMiddleware.bind(this));

    // Setup Socket.IO event handlers
    this.setupSocketHandlers();

    logger.debug('Socket.IO server configured');
  }

  /**
   * Setup middleware
   */
  setupMiddleware() {
    // Security middleware
    if (this.config.environment === 'production') {
      const helmet = require('helmet');
      this.app.use(helmet({
        contentSecurityPolicy: {
          directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            scriptSrc: ["'self'"],
            imgSrc: ["'self'", "data:", "https:"],
            connectSrc: ["'self'", "ws:", "wss:"]
          }
        }
      }));
    }

    // CORS middleware
    const cors = require('cors');
    this.app.use(cors(this.config.cors));

    // Compression middleware
    if (this.config.compression) {
      const compression = require('compression');
      this.app.use(compression());
    }

    // Static files middleware
    if (this.config.staticFiles) {
      this.app.use('/static', express.static(path.join(__dirname, 'public')));
      this.app.use('/assets', express.static(path.join(__dirname, 'assets')));
    }

    // Request logging middleware
    this.app.use((req, res, next) => {
      const startTime = Date.now();
      
      res.on('finish', () => {
        const duration = Date.now() - startTime;
        const logLevel = res.statusCode >= 400 ? 'warn' : 'info';
        
        logger[logLevel](`Dashboard Request: ${req.method} ${req.path} - ${res.statusCode} (${duration}ms) - ${req.ip}`);
      });
      
      next();
    });

    // Dashboard authentication middleware
    this.app.use('/dashboard', this.dashboardAuthMiddleware.bind(this));
  }

  /**
   * Setup routes
   */
  setupRoutes() {
    // Dashboard main route
    this.app.get('/dashboard', this.renderDashboard.bind(this));

    // Dashboard API routes
    this.setupAPIRoutes();

    // Authentication routes
    this.setupAuthRoutes();

    // Static routes
    this.app.get('/', (req, res) => {
      res.redirect('/dashboard');
    });

    // Health check
    this.app.get('/health', (req, res) => {
      res.json({
        status: 'healthy',
        service: 'dashboard',
        timestamp: new Date().toISOString(),
        uptime: process.uptime()
      });
    });

    // 404 handler
    this.app.use('*', (req, res) => {
      if (req.path.startsWith('/api/')) {
        return res.status(404).json({
          success: false,
          error: {
            code: 404,
            message: 'API endpoint not found'
          }
        });
      }

      // Render 404 page for dashboard
      res.status(404).render('error', {
        title: 'Page Not Found',
        message: 'The page you are looking for does not exist.',
        user: req.user
      });
    });
  }

  /**
   * Setup API routes
   */
  setupAPIRoutes() {
    const dashboardAPI = getService('dashboardAPI');
    
    // Mount dashboard API routes
    this.app.use('/api/dashboard', dashboardAPI.getRouter());
  }

  /**
   * Setup authentication routes
   */
  setupAuthRoutes() {
    const dashboardAuth = getService('dashboardAuth');
    
    // Login route
    this.app.post('/auth/login', dashboardAuth.handleLogin.bind(dashboardAuth));
    
    // Logout route
    this.app.post('/auth/logout', dashboardAuth.handleLogout.bind(dashboardAuth));
    
    // Register route
    this.app.post('/auth/register', dashboardAuth.handleRegister.bind(dashboardAuth));
    
    // Refresh token route
    this.app.post('/auth/refresh', dashboardAuth.handleRefreshToken.bind(dashboardAuth));
  }

  /**
   * Setup error handling
   */
  setupErrorHandling() {
    // Global error handler
    this.app.use((error, req, res, next) => {
      logger.error('Dashboard server error:', error);
      
      // Don't send error details in production
      const message = this.config.environment === 'production' 
        ? 'Internal server error' 
        : error.message;
      
      if (req.path.startsWith('/api/')) {
        return res.status(500).json({
          success: false,
          error: {
            code: 500,
            message,
            ...(this.config.environment !== 'production' && { stack: error.stack })
          }
        });
      }

      // Render error page for dashboard
      res.status(500).render('error', {
        title: 'Server Error',
        message: 'An unexpected error occurred.',
        user: req.user
      });
    });

    // Handle uncaught exceptions
    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      this.gracefulShutdown('SIGTERM');
    });

    // Handle unhandled rejections
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Rejection at:', promise, 'reason:', reason);
    });

    // Handle process signals
    process.on('SIGTERM', () => this.gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => this.gracefulShutdown('SIGINT'));
  }

  /**
   * Socket.IO authentication middleware
   */
  async socketAuthMiddleware(socket, next) {
    try {
      const token = socket.handshake.auth.token;
      
      if (!token) {
        return next(new Error('Authentication token required'));
      }

      const dashboardAuth = getService('dashboardAuth');
      const authResult = await dashboardAuth.verifyToken(token);
      
      if (!authResult.valid) {
        return next(new Error('Invalid authentication token'));
      }

      socket.user = authResult.user;
      socket.sessionId = authResult.sessionId;
      
      return next();

    } catch (error) {
      logger.error('Socket authentication error:', error);
      return next(new Error('Authentication failed'));
    }
  }

  /**
   * Setup Socket.IO event handlers
   */
  setupSocketHandlers() {
    this.io.on('connection', (socket) => {
      logger.info(`Dashboard user connected: ${socket.user.id}`);

      // Join user's personal room
      socket.join(`user:${socket.user.id}`);

      // Handle dashboard events
      socket.on('subscribe', (data) => {
        this.handleSocketSubscribe(socket, data);
      });

      socket.on('unsubscribe', (data) => {
        this.handleSocketUnsubscribe(socket, data);
      });

      socket.on('widget_update', (data) => {
        this.handleWidgetUpdate(socket, data);
      });

      socket.on('layout_update', (data) => {
        this.handleLayoutUpdate(socket, data);
      });

      socket.on('theme_change', (data) => {
        this.handleThemeChange(socket, data);
      });

      socket.on('notification_read', (data) => {
        this.handleNotificationRead(socket, data);
      });

      // Handle disconnect
      socket.on('disconnect', (reason) => {
        logger.info(`Dashboard user disconnected: ${socket.user.id} (${reason})`);
      });

      // Send initial data
      this.sendInitialData(socket);
    });
  }

  /**
   * Handle socket subscribe event
   */
  handleSocketSubscribe(socket, data) {
    try {
      const { channel } = data;
      
      // Validate channel
      const validChannels = ['widgets', 'notifications', 'analytics', 'premium', 'levels'];
      if (!validChannels.includes(channel)) {
        return socket.emit('error', { message: 'Invalid channel' });
      }

      // Join channel room
      socket.join(`channel:${channel}`);
      socket.emit('subscribed', { channel });

      logger.debug(`User ${socket.user.id} subscribed to ${channel}`);

    } catch (error) {
      logger.error('Error handling socket subscribe:', error);
      socket.emit('error', { message: 'Failed to subscribe' });
    }
  }

  /**
   * Handle socket unsubscribe event
   */
  handleSocketUnsubscribe(socket, data) {
    try {
      const { channel } = data;
      socket.leave(`channel:${channel}`);
      socket.emit('unsubscribed', { channel });

      logger.debug(`User ${socket.user.id} unsubscribed from ${channel}`);

    } catch (error) {
      logger.error('Error handling socket unsubscribe:', error);
    }
  }

  /**
   * Handle widget update event
   */
  async handleWidgetUpdate(socket, data) {
    try {
      const dashboardService = getService('dashboardService');
      const { widgetId, config } = data;

      // Update widget configuration
      const result = await dashboardService.updateWidget(socket.user.id, widgetId, config);
      
      if (result.success) {
        socket.emit('widget_updated', { widgetId, config });
        
        // Broadcast to other user sessions
        socket.to(`user:${socket.user.id}`).emit('widget_updated', { widgetId, config });
      } else {
        socket.emit('error', { message: result.reason || 'Failed to update widget' });
      }

    } catch (error) {
      logger.error('Error handling widget update:', error);
      socket.emit('error', { message: 'Failed to update widget' });
    }
  }

  /**
   * Handle layout update event
   */
  async handleLayoutUpdate(socket, data) {
    try {
      const dashboardService = getService('dashboardService');
      const { layout } = data;

      // Update user layout
      const result = await dashboardService.updateUserLayout(socket.user.id, layout);
      
      if (result.success) {
        socket.emit('layout_updated', { layout });
        
        // Broadcast to other user sessions
        socket.to(`user:${socket.user.id}`).emit('layout_updated', { layout });
      } else {
        socket.emit('error', { message: result.reason || 'Failed to update layout' });
      }

    } catch (error) {
      logger.error('Error handling layout update:', error);
      socket.emit('error', { message: 'Failed to update layout' });
    }
  }

  /**
   * Handle theme change event
   */
  async handleThemeChange(socket, data) {
    try {
      const dashboardService = getService('dashboardService');
      const { theme } = data;

      // Update user theme preference
      const result = await dashboardService.updateUserPreference(socket.user.id, 'theme', theme);
      
      if (result.success) {
        socket.emit('theme_changed', { theme });
        
        // Broadcast to other user sessions
        socket.to(`user:${socket.user.id}`).emit('theme_changed', { theme });
      } else {
        socket.emit('error', { message: result.reason || 'Failed to change theme' });
      }

    } catch (error) {
      logger.error('Error handling theme change:', error);
      socket.emit('error', { message: 'Failed to change theme' });
    }
  }

  /**
   * Handle notification read event
   */
  async handleNotificationRead(socket, data) {
    try {
      const dashboardService = getService('dashboardService');
      const { notificationId } = data;

      // Mark notification as read
      await dashboardService.markNotificationRead(socket.user.id, notificationId);
      
      socket.emit('notification_read', { notificationId });

    } catch (error) {
      logger.error('Error handling notification read:', error);
    }
  }

  /**
   * Send initial data to connected socket
   */
  async sendInitialData(socket) {
    try {
      const dashboardService = getService('dashboardService');
      
      // Get user dashboard data
      const dashboardData = await dashboardService.getUserDashboardData(socket.user.id);
      
      // Send initial data
      socket.emit('initial_data', dashboardData);

      // Send unread notifications
      const notifications = dashboardService.getUserNotifications(socket.user.id);
      const unreadNotifications = notifications.filter(n => !n.read);
      
      if (unreadNotifications.length > 0) {
        socket.emit('notifications', unreadNotifications);
      }

    } catch (error) {
      logger.error('Error sending initial data:', error);
    }
  }

  /**
   * Dashboard authentication middleware
   */
  async dashboardAuthMiddleware(req, res, next) {
    try {
      // Skip auth for login page
      if (req.path === '/dashboard/login') {
        return next();
      }

      // Check for session token
      const token = req.cookies?.dashboard_token || req.headers.authorization?.replace('Bearer ', '');
      
      if (!token) {
        return res.redirect('/dashboard/login');
      }

      const dashboardAuth = getService('dashboardAuth');
      const authResult = await dashboardAuth.verifyToken(token);
      
      if (!authResult.valid) {
        // Clear invalid token
        res.clearCookie('dashboard_token');
        return res.redirect('/dashboard/login');
      }

      // Attach user to request
      req.user = authResult.user;
      req.sessionId = authResult.sessionId;

      next();

    } catch (error) {
      logger.error('Dashboard auth middleware error:', error);
      res.redirect('/dashboard/login');
    }
  }

  /**
   * Render dashboard page
   */
  async renderDashboard(req, res) {
    try {
      const dashboardService = getService('dashboardService');
      
      // Get user dashboard data
      const dashboardData = await dashboardService.getUserDashboardData(req.user.id);
      
      res.render('dashboard', {
        title: 'Dashboard',
        user: req.user,
        dashboard: dashboardData,
        config: this.config
      });

    } catch (error) {
      logger.error('Error rendering dashboard:', error);
      res.status(500).render('error', {
        title: 'Dashboard Error',
        message: 'Failed to load dashboard.',
        user: req.user
      });
    }
  }

  /**
   * Start server
   */
  async start() {
    try {
      const options = {
        host: this.config.host,
        port: this.config.port,
        maxConnections: this.config.maxConnections,
        keepAliveTimeout: this.config.keepAliveTimeout,
        headersTimeout: this.config.headersTimeout
      };

      // SSL configuration
      if (this.config.ssl?.enabled) {
        const fs = require('fs');
        options.key = fs.readFileSync(this.config.ssl.keyPath);
        options.cert = fs.readFileSync(this.config.ssl.certPath);
        
        const https = require('https');
        this.server = https.createServer(options, this.app);
      } else {
        this.server = require('http').createServer(this.app);
      }

      // Start listening
      this.server.listen(options.port, options.host, () => {
        logger.info(`Dashboard server started on ${this.config.ssl?.enabled ? 'https' : 'http'}://${this.config.host}:${this.config.port}`);
        logger.info(`Environment: ${this.config.environment}`);
        logger.info(`Dashboard: http://${this.config.host}:${this.config.port}/dashboard`);
      });

      // Setup Socket.IO on the server
      this.io.attach(this.server);

      // Handle server errors
      this.server.on('error', (error) => {
        if (error.code === 'EADDRINUSE') {
          logger.error(`Port ${this.config.port} is already in use`);
        } else {
          logger.error('Dashboard server error:', error);
        }
      });

    } catch (error) {
      logger.error('Failed to start dashboard server:', error);
      throw error;
    }
  }

  /**
   * Stop server
   */
  async stop() {
    try {
      if (this.io) {
        this.io.close();
      }

      if (this.server) {
        await new Promise((resolve) => {
          this.server.close(resolve);
        });
        
        logger.info('Dashboard server stopped');
      }
    } catch (error) {
      logger.error('Error stopping dashboard server:', error);
    }
  }

  /**
   * Graceful shutdown
   * @param {string} signal - Shutdown signal
   */
  async gracefulShutdown(signal) {
    logger.info(`Received ${signal}, starting graceful shutdown...`);
    
    try {
      // Stop accepting new connections
      if (this.server) {
        this.server.close();
      }

      // Close Socket.IO connections
      if (this.io) {
        this.io.close();
      }

      // Close database connections
      const jsonStore = getService('jsonStore');
      if (jsonStore && typeof jsonStore.close === 'function') {
        await jsonStore.close();
      }

      logger.info('Dashboard server graceful shutdown completed');
      process.exit(0);

    } catch (error) {
      logger.error('Error during graceful shutdown:', error);
      process.exit(1);
    }
  }

  /**
   * Get server instance
   * @returns {object} Server instance
   */
  getServer() {
    return this.server;
  }

  /**
   * Get Socket.IO instance
   * @returns {object} Socket.IO instance
   */
  getSocketIO() {
    return this.io;
  }

  /**
   * Get server configuration
   * @returns {object} Server configuration
   */
  getConfig() {
    return { ...this.config };
  }

  /**
   * Get server statistics
   * @returns {object} Server statistics
   */
  getStatistics() {
    const stats = {
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      connections: this.server?.connections || 0,
      socketConnections: this.io?.sockets?.sockets?.size || 0,
      config: this.config
    };

    if (this.server) {
      stats.address = this.server.address();
    }

    return stats;
  }
}

module.exports = { DashboardServer };
