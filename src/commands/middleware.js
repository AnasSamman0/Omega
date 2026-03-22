/**
 * =============================================================================
 *  Command Middleware Service
 *  Command middleware processing and execution chain
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed } = require('../shared/utils');

class CommandMiddlewareService {
  constructor() {
    this.globalMiddleware = new Set(); // Global middleware functions
    this.categoryMiddleware = new Map(); // category -> Set of middleware
    this.commandMiddleware = new Map(); // commandName -> Set of middleware
    this.middlewareStats = new Map(); // middlewareName -> usage statistics
    this.config = {
      enabled: true,
      timeoutMs: 30000, // 30 seconds
      maxMiddlewareChain: 10,
      trackStats: true,
      errorHandling: true,
      continueOnError: false
    };
  }

  /**
   * Initialize middleware service
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Register default middleware
      this.registerDefaultMiddleware();
      
      logger.info('Command middleware service initialized');
    } catch (error) {
      logger.error('Failed to initialize command middleware service:', error);
      throw error;
    }
  }

  /**
   * Load middleware configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('middleware_config', {
        enabled: true,
        timeoutMs: 30000,
        maxMiddlewareChain: 10,
        trackStats: true,
        errorHandling: true,
        continueOnError: false,
        disabledMiddleware: [],
        executionOrder: ['global', 'category', 'command']
      });

      this.config = { ...this.config, ...config };
      logger.debug('Middleware configuration loaded');
    } catch (error) {
      logger.error('Error loading middleware configuration:', error);
    }
  }

  /**
   * Register default middleware
   */
  registerDefaultMiddleware() {
    // Logging middleware
    this.registerGlobalMiddleware('logging', async (context, next) => {
      const { commandName, user, guild } = context;
      logger.info(`Command executed: ${commandName} by ${user.tag}${guild ? ` in ${guild.name}` : ' in DM'}`);
      await next();
    });

    // Rate limiting middleware
    this.registerGlobalMiddleware('rateLimit', async (context, next) => {
      const rateLimitService = getService('rateLimitService');
      const key = `command:${context.user?.id || context.author?.id}`;
      
      const allowed = await rateLimitService.checkLimit(key, 10, 60000); // 10 commands per minute
      
      if (!allowed) {
        return {
          continue: false,
          result: {
            success: false,
            reason: 'rate_limit',
            message: 'You are executing commands too quickly. Please slow down.'
          }
        };
      }
      
      await next();
    });

    // Premium check middleware
    this.registerGlobalMiddleware('premiumCheck', async (context, next) => {
      const commandService = getService('commandService');
      const command = commandService.getCommand(context.commandName);
      
      if (command?.premium) {
        const premiumService = getService('premiumService');
        const userId = context.user?.id || context.author?.id;
        const guildId = context.guild?.id;
        
        const isPremium = premiumService.isUserPremium(userId) || premiumService.isGuildPremium(guildId);
        
        if (!isPremium) {
          return {
            continue: false,
            result: {
              success: false,
              reason: 'premium_required',
              message: 'This command requires a premium subscription.'
            }
          };
        }
      }
      
      await next();
    });

    // Maintenance mode middleware
    this.registerGlobalMiddleware('maintenance', async (context, next) => {
      // This would check if the bot is in maintenance mode
      // For now, we'll just pass through
      await next();
    });

    logger.debug('Registered default middleware');
  }

  /**
   * Register global middleware
   * @param {string} name - Middleware name
   * @param {function} middleware - Middleware function
   */
  registerGlobalMiddleware(name, middleware) {
    try {
      if (typeof middleware !== 'function') {
        throw new Error('Middleware must be a function');
      }

      this.globalMiddleware.add({ name, middleware });
      logger.debug(`Registered global middleware: ${name}`);
    } catch (error) {
      logger.error('Error registering global middleware:', error);
    }
  }

  /**
   * Register category middleware
   * @param {string} category - Command category
   * @param {string} name - Middleware name
   * @param {function} middleware - Middleware function
   */
  registerCategoryMiddleware(category, name, middleware) {
    try {
      if (typeof middleware !== 'function') {
        throw new Error('Middleware must be a function');
      }

      if (!this.categoryMiddleware.has(category)) {
        this.categoryMiddleware.set(category, new Set());
      }

      this.categoryMiddleware.get(category).add({ name, middleware });
      logger.debug(`Registered category middleware: ${name} for ${category}`);
    } catch (error) {
      logger.error('Error registering category middleware:', error);
    }
  }

  /**
   * Register command middleware
   * @param {string} commandName - Command name
   * @param {string} name - Middleware name
   * @param {function} middleware - Middleware function
   */
  registerCommandMiddleware(commandName, name, middleware) {
    try {
      if (typeof middleware !== 'function') {
        throw new Error('Middleware must be a function');
      }

      if (!this.commandMiddleware.has(commandName)) {
        this.commandMiddleware.set(commandName, new Set());
      }

      this.commandMiddleware.get(commandName).add({ name, middleware });
      logger.debug(`Registered command middleware: ${name} for ${commandName}`);
    } catch (error) {
      logger.error('Error registering command middleware:', error);
    }
  }

  /**
   * Apply middleware to command execution
   * @param {object} command - Command data
   * @param {object} context - Command context
   * @returns {object} Middleware result
   */
  async applyMiddleware(command, context) {
    try {
      if (!this.config.enabled) {
        return { continue: true };
      }

      // Build middleware chain
      const middlewareChain = this.buildMiddlewareChain(command, context);
      
      if (middlewareChain.length === 0) {
        return { continue: true };
      }

      // Check chain length limit
      if (middlewareChain.length > this.config.maxMiddlewareChain) {
        logger.warn(`Middleware chain too long for command ${command.name}: ${middlewareChain.length}`);
        return { continue: true };
      }

      // Execute middleware chain
      const result = await this.executeMiddlewareChain(middlewareChain, context);

      return result;

    } catch (error) {
      logger.error('Error applying middleware:', error);
      
      if (this.config.errorHandling) {
        return {
          continue: this.config.continueOnError,
          result: {
            success: false,
            reason: 'middleware_error',
            error: error.message
          }
        };
      }

      throw error;
    }
  }

  /**
   * Build middleware execution chain
   * @param {object} command - Command data
   * @param {object} context - Command context
   * @returns {Array} Middleware chain
   */
  buildMiddlewareChain(command, context) {
    const chain = [];

    // Add global middleware
    for (const middleware of this.globalMiddleware) {
      if (!this.config.disabledMiddleware.includes(middleware.name)) {
        chain.push(middleware);
      }
    }

    // Add category middleware
    const categoryMiddleware = this.categoryMiddleware.get(command.category);
    if (categoryMiddleware) {
      for (const middleware of categoryMiddleware) {
        if (!this.config.disabledMiddleware.includes(middleware.name)) {
          chain.push(middleware);
        }
      }
    }

    // Add command-specific middleware
    const commandSpecificMiddleware = this.commandMiddleware.get(command.name);
    if (commandSpecificMiddleware) {
      for (const middleware of commandSpecificMiddleware) {
        if (!this.config.disabledMiddleware.includes(middleware.name)) {
          chain.push(middleware);
        }
      }
    }

    // Add command's own middleware
    if (command.middleware && Array.isArray(command.middleware)) {
      for (const middleware of command.middleware) {
        if (typeof middleware === 'function') {
          chain.push({ name: 'command_specific', middleware });
        }
      }
    }

    return chain;
  }

  /**
   * Execute middleware chain
   * @param {Array} chain - Middleware chain
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeMiddlewareChain(chain, context) {
    try {
      let index = 0;

      const next = async () => {
        if (index >= chain.length) {
          return { continue: true };
        }

        const middleware = chain[index++];
        
        // Update stats
        if (this.config.trackStats) {
          this.updateMiddlewareStats(middleware.name);
        }

        // Execute middleware with timeout
        const result = await this.executeMiddlewareWithTimeout(
          middleware.middleware,
          context,
          next
        );

        return result;
      };

      return await next();

    } catch (error) {
      logger.error('Error executing middleware chain:', error);
      
      if (this.config.errorHandling) {
        return {
          continue: this.config.continueOnError,
          result: {
            success: false,
            reason: 'middleware_chain_error',
            error: error.message
          }
        };
      }

      throw error;
    }
  }

  /**
   * Execute middleware with timeout
   * @param {function} middleware - Middleware function
   * @param {object} context - Command context
   * @param {function} next - Next function
   * @returns {object} Middleware result
   */
  async executeMiddlewareWithTimeout(middleware, context, next) {
    try {
      // Create timeout promise
      const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => reject(new Error('Middleware timeout')), this.config.timeoutMs);
      });

      // Execute middleware
      const middlewarePromise = middleware(context, next);

      // Race between middleware and timeout
      const result = await Promise.race([middlewarePromise, timeoutPromise]);

      return result || { continue: true };

    } catch (error) {
      logger.error('Error executing middleware:', error);
      
      if (this.config.errorHandling) {
        return {
          continue: this.config.continueOnError,
          result: {
            success: false,
            reason: 'middleware_execution_error',
            error: error.message
          }
        };
      }

      throw error;
    }
  }

  /**
   * Update middleware statistics
   * @param {string} middlewareName - Middleware name
   */
  updateMiddlewareStats(middlewareName) {
    try {
      if (!this.middlewareStats.has(middlewareName)) {
        this.middlewareStats.set(middlewareName, {
          executions: 0,
          errors: 0,
          lastExecuted: null
        });
      }

      const stats = this.middlewareStats.get(middlewareName);
      stats.executions++;
      stats.lastExecuted = Date.now();

    } catch (error) {
      logger.error('Error updating middleware stats:', error);
    }
  }

  /**
   * Update middleware error statistics
   * @param {string} middlewareName - Middleware name
   */
  updateMiddlewareErrorStats(middlewareName) {
    try {
      const stats = this.middlewareStats.get(middlewareName);
      if (stats) {
        stats.errors++;
      }
    } catch (error) {
      logger.error('Error updating middleware error stats:', error);
    }
  }

  /**
   * Remove global middleware
   * @param {string} name - Middleware name
   */
  removeGlobalMiddleware(name) {
    try {
      const toRemove = Array.from(this.globalMiddleware).filter(m => m.name === name);
      
      for (const middleware of toRemove) {
        this.globalMiddleware.delete(middleware);
      }
      
      logger.debug(`Removed global middleware: ${name}`);
    } catch (error) {
      logger.error('Error removing global middleware:', error);
    }
  }

  /**
   * Remove category middleware
   * @param {string} category - Command category
   * @param {string} name - Middleware name
   */
  removeCategoryMiddleware(category, name) {
    try {
      const categoryMiddleware = this.categoryMiddleware.get(category);
      if (categoryMiddleware) {
        const toRemove = Array.from(categoryMiddleware).filter(m => m.name === name);
        
        for (const middleware of toRemove) {
          categoryMiddleware.delete(middleware);
        }
      }
      
      logger.debug(`Removed category middleware: ${name} from ${category}`);
    } catch (error) {
      logger.error('Error removing category middleware:', error);
    }
  }

  /**
   * Remove command middleware
   * @param {string} commandName - Command name
   * @param {string} name - Middleware name
   */
  removeCommandMiddleware(commandName, name) {
    try {
      const commandMiddleware = this.commandMiddleware.get(commandName);
      if (commandMiddleware) {
        const toRemove = Array.from(commandMiddleware).filter(m => m.name === name);
        
        for (const middleware of toRemove) {
          commandMiddleware.delete(middleware);
        }
      }
      
      logger.debug(`Removed command middleware: ${name} from ${commandName}`);
    } catch (error) {
      logger.error('Error removing command middleware:', error);
    }
  }

  /**
   * Get middleware statistics
   * @returns {object} Middleware statistics
   */
  getMiddlewareStatistics() {
    const totalExecutions = Array.from(this.middlewareStats.values())
      .reduce((sum, stats) => sum + stats.executions, 0);

    const totalErrors = Array.from(this.middlewareStats.values())
      .reduce((sum, stats) => sum + stats.errors, 0);

    const mostUsed = Array.from(this.middlewareStats.entries())
      .sort((a, b) => b[1].executions - a[1].executions)
      .slice(0, 10)
      .map(([name, stats]) => ({ name, executions: stats.executions, errors: stats.errors }));

    return {
      globalMiddleware: this.globalMiddleware.size,
      categoryMiddleware: Array.from(this.categoryMiddleware.values())
        .reduce((sum, set) => sum + set.size, 0),
      commandMiddleware: Array.from(this.commandMiddleware.values())
        .reduce((sum, set) => sum + set.size, 0),
      totalExecutions,
      totalErrors,
      mostUsed
    };
  }

  /**
   * Create middleware statistics embed
   * @returns {EmbedBuilder} Discord embed
   */
  createMiddlewareStatsEmbed() {
    const stats = this.getMiddlewareStatistics();
    
    const fields = [
      {
        name: '📊 Middleware Overview',
        value: `**Global:** ${stats.globalMiddleware}\n**Category:** ${stats.categoryMiddleware}\n**Command:** ${stats.commandMiddleware}`,
        inline: true
      },
      {
        name: '📈 Execution Stats',
        value: `**Total Executions:** ${stats.totalExecutions}\n**Total Errors:** ${stats.totalErrors}\n**Success Rate:** ${stats.totalExecutions > 0 ? Math.round(((stats.totalExecutions - stats.totalErrors) / stats.totalExecutions) * 100) : 0}%`,
        inline: true
      }
    ];

    if (stats.mostUsed.length > 0) {
      const topMiddleware = stats.mostUsed
        .slice(0, 5)
        .map(m => `• ${m.name}: ${m.executions} executions`)
        .join('\n');
      
      fields.push({
        name: '🏆 Most Used Middleware',
        value: topMiddleware,
        inline: false
      });
    }

    return buildEmbed({
      type: 'info',
      title: '📊 Middleware Statistics',
      fields,
      timestamp: true
    });
  }

  /**
   * Get middleware service statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    return {
      globalMiddleware: this.globalMiddleware.size,
      categoryMiddleware: this.categoryMiddleware.size,
      commandMiddleware: this.commandMiddleware.size,
      middlewareStats: this.middlewareStats.size,
      config: this.config
    };
  }
}

module.exports = { CommandMiddlewareService };
