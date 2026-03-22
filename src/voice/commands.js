/**
 * =============================================================================
 *  Voice Commands
 *  Voice-based commands and auto-actions with role-based rewards
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class VoiceCommands {
  constructor() {
    this.commands = new Map(); // commandId -> command data
    this.autoActions = new Map(); // serverId -> auto-action rules
    this.permissions = new Map(); // userId -> permission data
    this.history = new Map(); // userId -> command history
    this.config = {
      enabled: true,
      maxCommandsPerMinute: 10,
      maxAutoActions: 20,
      commandCooldown: 5000, // 5 seconds
      requireVoice: true,
      logCommands: true,
      autoActionsEnabled: true
    };
  }

  /**
   * Initialize voice commands
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load commands
      await this.loadCommands();
      
      // Load auto actions
      await this.loadAutoActions();
      
      // Load permissions
      await this.loadPermissions();
      
      // Load history
      await this.loadHistory();
      
      // Setup default commands
      this.setupDefaultCommands();
      
      // Setup command intervals
      this.setupCommandIntervals();
      
      logger.info('Voice commands initialized');
    } catch (error) {
      logger.error('Failed to initialize voice commands:', error);
      throw error;
    }
  }

  /**
   * Load configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('voice_commands_config', {
        enabled: true,
        maxCommandsPerMinute: 10,
        maxAutoActions: 20,
        commandCooldown: 5000,
        requireVoice: true,
        logCommands: true,
        autoActionsEnabled: true,
        features: {
          commands: true,
          autoActions: true,
          permissions: true,
          history: true,
          logging: true
        },
        commands: {
          mute: true,
          unmute: true,
          deafen: true,
          undeafen: true,
          move: true,
          kick: true,
          disconnect: true
        },
        autoActions: {
          join: true,
          leave: true,
          move: true,
          mute: true,
          deafen: true,
          afk: true
        },
        permissions: {
          self: true,
          others: true,
          server: true,
          roles: true,
          levels: true
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Voice commands configuration loaded');
    } catch (error) {
      logger.error('Error loading voice commands configuration:', error);
    }
  }

  /**
   * Load commands
   */
  async loadCommands() {
    try {
      const jsonStore = getService('jsonStore');
      const commands = await jsonStore.read('voice_commands', {});
      
      for (const [commandId, commandData] of Object.entries(commands)) {
        this.commands.set(commandId, commandData);
      }
      
      logger.debug(`Loaded ${this.commands.size} voice commands`);
    } catch (error) {
      logger.error('Error loading commands:', error);
    }
  }

  /**
   * Load auto actions
   */
  async loadAutoActions() {
    try {
      const jsonStore = getService('jsonStore');
      const autoActions = await jsonStore.read('voice_auto_actions', {});
      
      for (const [serverId, actionData] of Object.entries(autoActions)) {
        this.autoActions.set(serverId, actionData);
      }
      
      logger.debug(`Loaded auto actions for ${this.autoActions.size} servers`);
    } catch (error) {
      logger.error('Error loading auto actions:', error);
    }
  }

  /**
   * Load permissions
   */
  async loadPermissions() {
    try {
      const jsonStore = getService('jsonStore');
      const permissions = await jsonStore.read('voice_permissions', {});
      
      for (const [userId, permissionData] of Object.entries(permissions)) {
        this.permissions.set(userId, permissionData);
      }
      
      logger.debug(`Loaded voice permissions for ${this.permissions.size} users`);
    } catch (error) {
      logger.error('Error loading permissions:', error);
    }
  }

  /**
   * Load history
   */
  async loadHistory() {
    try {
      const jsonStore = getService('jsonStore');
      const history = await jsonStore.read('voice_command_history', {});
      
      for (const [userId, historyData] of Object.entries(history)) {
        this.history.set(userId, historyData);
      }
      
      logger.debug(`Loaded command history for ${this.history.size} users`);
    } catch (error) {
      logger.error('Error loading history:', error);
    }
  }

  /**
   * Setup default commands
   */
  setupDefaultCommands() {
    // Mute command
    this.addCommand('mute', {
      name: 'Mute',
      description: 'Mute a user in voice',
      type: 'voice_action',
      action: 'mute',
      target: 'user',
      permission: 'moderate',
      cooldown: 5000,
      parameters: {
        user: { required: true, type: 'user', description: 'User to mute' },
        reason: { required: false, type: 'string', description: 'Reason for mute' }
      },
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Unmute command
    this.addCommand('unmute', {
      name: 'Unmute',
      description: 'Unmute a user in voice',
      type: 'voice_action',
      action: 'unmute',
      target: 'user',
      permission: 'moderate',
      cooldown: 5000,
      parameters: {
        user: { required: true, type: 'user', description: 'User to unmute' },
        reason: { required: false, type: 'string', description: 'Reason for unmute' }
      },
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Deafen command
    this.addCommand('deafen', {
      name: 'Deafen',
      description: 'Deafen a user in voice',
      type: 'voice_action',
      action: 'deafen',
      target: 'user',
      permission: 'moderate',
      cooldown: 5000,
      parameters: {
        user: { required: true, type: 'user', description: 'User to deafen' },
        reason: { required: false, type: 'string', description: 'Reason for deafen' }
      },
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Undeafen command
    this.addCommand('undeafen', {
      name: 'Undeafen',
      description: 'Undeafen a user in voice',
      type: 'voice_action',
      action: 'undeafen',
      target: 'user',
      permission: 'moderate',
      cooldown: 5000,
      parameters: {
        user: { required: true, type: 'user', description: 'User to undeafen' },
        reason: { required: false, type: 'string', description: 'Reason for undeafen' }
      },
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Move command
    this.addCommand('move', {
      name: 'Move',
      description: 'Move a user to another voice channel',
      type: 'voice_action',
      action: 'move',
      target: 'user',
      permission: 'moderate',
      cooldown: 5000,
      parameters: {
        user: { required: true, type: 'user', description: 'User to move' },
        channel: { required: true, type: 'channel', description: 'Target channel' },
        reason: { required: false, type: 'string', description: 'Reason for move' }
      },
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Kick command
    this.addCommand('vckick', {
      name: 'Voice Kick',
      description: 'Kick a user from voice channel',
      type: 'voice_action',
      action: 'disconnect',
      target: 'user',
      permission: 'moderate',
      cooldown: 10000,
      parameters: {
        user: { required: true, type: 'user', description: 'User to kick' },
        reason: { required: false, type: 'string', description: 'Reason for kick' }
      },
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Self mute command
    this.addCommand('smute', {
      name: 'Self Mute',
      description: 'Mute yourself in voice',
      type: 'voice_action',
      action: 'mute',
      target: 'self',
      permission: 'self',
      cooldown: 1000,
      parameters: {},
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Self unmute command
    this.addCommand('sunmute', {
      name: 'Self Unmute',
      description: 'Unmute yourself in voice',
      type: 'voice_action',
      action: 'unmute',
      target: 'self',
      permission: 'self',
      cooldown: 1000,
      parameters: {},
      autoAction: false,
      created: Date.now,
      active: true
    });

    // Voice info command
    this.addCommand('vinfo', {
      name: 'Voice Info',
      description: 'Get voice channel information',
      type: 'information',
      action: 'info',
      target: 'channel',
      permission: 'basic',
      cooldown: 5000,
      parameters: {
        channel: { required: false, type: 'channel', description: 'Channel to get info for' }
      },
      autoAction: false,
      created: Date.now,
      active: true
    });

    logger.debug('Setup default voice commands');
  }

  /**
   * Setup command intervals
   */
  setupCommandIntervals() {
    // Process auto actions
    setInterval(() => {
      this.processAutoActions();
    }, 30000); // Every 30 seconds

    // Clean up command history
    setInterval(() => {
      this.cleanupCommandHistory();
    }, 3600000); // Every hour

    // Update permissions
    setInterval(() => {
      this.updatePermissions();
    }, 600000); // Every 10 minutes

    // Save data periodically
    setInterval(() => {
      this.saveCommandData();
    }, 300000); // Every 5 minutes
  }

  /**
   * Add command
   * @param {string} commandId - Command ID
   * @param {object} command - Command data
   */
  addCommand(commandId, command) {
    try {
      const commandData = {
        id: commandId,
        name: command.name,
        description: command.description,
        type: command.type,
        action: command.action,
        target: command.target,
        permission: command.permission,
        cooldown: command.cooldown,
        parameters: command.parameters || {},
        autoAction: command.autoAction || false,
        created: command.created || Date.now,
        active: command.active !== false
      };

      this.commands.set(commandId, commandData);
      logger.info(`Added voice command: ${commandId}`);

    } catch (error) {
      logger.error('Error adding command:', error);
    }
  }

  /**
   * Execute voice command
   * @param {string} commandId - Command ID
   * @param {string} executorId - Executor user ID
   * @param {string} serverId - Server ID
   * @param {object} parameters - Command parameters
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeCommand(commandId, executorId, serverId, parameters = {}, context = {}) {
    try {
      if (!this.config.enabled) {
        return { success: false, error: 'Voice commands disabled' };
      }

      const command = this.commands.get(commandId);
      if (!command || !command.active) {
        return { success: false, error: 'Command not found or inactive' };
      }

      // Check voice requirement
      if (this.config.requireVoice && !context.inVoice) {
        return { success: false, error: 'Must be in voice channel to use voice commands' };
      }

      // Check permissions
      const hasPermission = await this.checkPermission(executorId, command.permission, serverId, context);
      if (!hasPermission) {
        return { success: false, error: 'Insufficient permissions' };
      }

      // Check cooldown
      const cooldownCheck = this.checkCooldown(executorId, commandId, command.cooldown);
      if (!cooldownCheck.allowed) {
        return { success: false, error: `Command on cooldown: ${cooldownCheck.remaining}ms remaining` };
      }

      // Validate parameters
      const validation = this.validateParameters(command, parameters);
      if (!validation.valid) {
        return { success: false, error: validation.error };
      }

      // Execute command action
      const result = await this.executeCommandAction(command, executorId, serverId, parameters, context);

      // Update command history
      await this.updateCommandHistory(executorId, commandId, result);

      // Log command if enabled
      if (this.config.logCommands) {
        await this.logCommand(executorId, commandId, parameters, result);
      }

      return result;

    } catch (error) {
      logger.error('Error executing voice command:', error);
      return { success: false, error: 'Command execution failed' };
    }
  }

  /**
   * Check permission
   * @param {string} userId - User ID
   * @param {string} permission - Permission level
   * @param {string} serverId - Server ID
   * @param {object} context - Command context
   * @returns {boolean} Has permission
   */
  async checkPermission(userId, permission, serverId, context) {
    try {
      // Self permissions always allowed
      if (permission === 'self') {
        return true;
      }

      // Check user permissions
      const userPermissions = this.permissions.get(userId);
      if (userPermissions && userPermissions.permissions.includes(permission)) {
        return true;
      }

      // Check Discord roles
      const hasRole = await this.checkUserRole(userId, permission, serverId);
      if (hasRole) {
        return true;
      }

      // Check level-based permissions
      const hasLevel = await this.checkLevelPermission(userId, permission);
      if (hasLevel) {
        return true;
      }

      return false;

    } catch (error) {
      logger.error('Error checking permission:', error);
      return false;
    }
  }

  /**
   * Check user role
   * @param {string} userId - User ID
   * @param {string} permission - Permission level
   * @param {string} serverId - Server ID
   * @returns {boolean} Has role permission
   */
  async checkUserRole(userId, permission, serverId) {
    try {
      // This would check actual Discord roles
      // For now, simulate with random check based on permission level
      const roleHierarchy = {
        basic: 0.7,
        moderate: 0.3,
        admin: 0.1,
        owner: 0.05
      };

      const threshold = roleHierarchy[permission] || 0.5;
      return Math.random() > threshold;

    } catch (error) {
      logger.error('Error checking user role:', error);
      return false;
    }
  }

  /**
   * Check level permission
   * @param {string} userId - User ID
   * @param {string} permission - Permission level
   * @returns {boolean} Has level permission
   */
  async checkLevelPermission(userId, permission) {
    try {
      const profileManager = getService('profileManager');
      if (!profileManager) return false;

      const profile = await profileManager.getUserProfile(userId);
      if (!profile) return false;

      const level = profile.data.level || 1;
      
      const levelRequirements = {
        basic: 1,
        moderate: 5,
        admin: 10,
        owner: 20
      };

      const requiredLevel = levelRequirements[permission] || 1;
      return level >= requiredLevel;

    } catch (error) {
      logger.error('Error checking level permission:', error);
      return false;
    }
  }

  /**
   * Check cooldown
   * @param {string} userId - User ID
   * @param {string} commandId - Command ID
   * @param {number} cooldown - Cooldown time in ms
   * @returns {object} Cooldown check result
   */
  checkCooldown(userId, commandId, cooldown) {
    try {
      const history = this.history.get(userId);
      if (!history) {
        return { allowed: true, remaining: 0 };
      }

      const lastExecution = history.executions
        .filter(exec => exec.commandId === commandId)
        .sort((a, b) => b.timestamp - a.timestamp)[0];

      if (!lastExecution) {
        return { allowed: true, remaining: 0 };
      }

      const timeSinceLast = Date.now - lastExecution.timestamp;
      
      if (timeSinceLast >= cooldown) {
        return { allowed: true, remaining: 0 };
      }

      return {
        allowed: false,
        remaining: cooldown - timeSinceLast
      };

    } catch (error) {
      logger.error('Error checking cooldown:', error);
      return { allowed: true, remaining: 0 };
    }
  }

  /**
   * Validate parameters
   * @param {object} command - Command data
   * @param {object} parameters - Parameters to validate
   * @returns {object} Validation result
   */
  validateParameters(command, parameters) {
    try {
      for (const [paramName, paramConfig] of Object.entries(command.parameters)) {
        if (paramConfig.required && !parameters[paramName]) {
          return { valid: false, error: `Missing required parameter: ${paramName}` };
        }

        if (parameters[paramName]) {
          // Type validation
          switch (paramConfig.type) {
            case 'user':
              if (typeof parameters[paramName] !== 'string') {
                return { valid: false, error: `Invalid user parameter: ${paramName}` };
              }
              break;
            case 'channel':
              if (typeof parameters[paramName] !== 'string') {
                return { valid: false, error: `Invalid channel parameter: ${paramName}` };
              }
              break;
            case 'string':
              if (typeof parameters[paramName] !== 'string') {
                return { valid: false, error: `Invalid string parameter: ${paramName}` };
              }
              break;
          }
        }
      }

      return { valid: true };

    } catch (error) {
      logger.error('Error validating parameters:', error);
      return { valid: false, error: 'Parameter validation failed' };
    }
  }

  /**
   * Execute command action
   * @param {object} command - Command data
   * @param {string} executorId - Executor user ID
   * @param {string} serverId - Server ID
   * @param {object} parameters - Command parameters
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeCommandAction(command, executorId, serverId, parameters, context) {
    try {
      switch (command.action) {
        case 'mute':
          return await this.executeMute(executorId, parameters.user, parameters.reason, context);
        case 'unmute':
          return await this.executeUnmute(executorId, parameters.user, parameters.reason, context);
        case 'deafen':
          return await this.executeDeafen(executorId, parameters.user, parameters.reason, context);
        case 'undeafen':
          return await this.executeUndeafen(executorId, parameters.user, parameters.reason, context);
        case 'move':
          return await this.executeMove(executorId, parameters.user, parameters.channel, parameters.reason, context);
        case 'disconnect':
          return await this.executeDisconnect(executorId, parameters.user, parameters.reason, context);
        case 'info':
          return await this.executeInfo(executorId, parameters.channel, context);
        default:
          return { success: false, error: 'Unknown action' };
      }

    } catch (error) {
      logger.error('Error executing command action:', error);
      return { success: false, error: 'Action execution failed' };
    }
  }

  /**
   * Execute mute action
   * @param {string} executorId - Executor user ID
   * @param {string} targetId - Target user ID
   * @param {string} reason - Reason for mute
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeMute(executorId, targetId, reason = '', context) {
    try {
      // This would actually mute the user in Discord voice
      // For now, simulate the action
      
      logger.info(`User ${executorId} muted ${targetId} in voice: ${reason || 'No reason'}`);
      
      // Apply role-based reward if applicable
      await this.applyCommandReward(executorId, 'moderation', context);
      
      return { 
        success: true, 
        action: 'muted',
        target: targetId,
        reason,
        timestamp: Date.now
      };

    } catch (error) {
      logger.error('Error executing mute:', error);
      return { success: false, error: 'Failed to mute user' };
    }
  }

  /**
   * Execute unmute action
   * @param {string} executorId - Executor user ID
   * @param {string} targetId - Target user ID
   * @param {string} reason - Reason for unmute
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeUnmute(executorId, targetId, reason = '', context) {
    try {
      // This would actually unmute the user in Discord voice
      logger.info(`User ${executorId} unmuted ${targetId} in voice: ${reason || 'No reason'}`);
      
      return { 
        success: true, 
        action: 'unmuted',
        target: targetId,
        reason,
        timestamp: Date.now
      };

    } catch (error) {
      logger.error('Error executing unmute:', error);
      return { success: false, error: 'Failed to unmute user' };
    }
  }

  /**
   * Execute deafen action
   * @param {string} executorId - Executor user ID
   * @param {string} targetId - Target user ID
   * @param {string} reason - Reason for deafen
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeDeafen(executorId, targetId, reason = '', context) {
    try {
      // This would actually deafen the user in Discord voice
      logger.info(`User ${executorId} deafened ${targetId} in voice: ${reason || 'No reason'}`);
      
      return { 
        success: true, 
        action: 'deafened',
        target: targetId,
        reason,
        timestamp: Date.now
      };

    } catch (error) {
      logger.error('Error executing deafen:', error);
      return { success: false, error: 'Failed to deafen user' };
    }
  }

  /**
   * Execute undeafen action
   * @param {string} executorId - Executor user ID
   * @param {string} targetId - Target user ID
   * @param {string} reason - Reason for undeafen
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeUndeafen(executorId, targetId, reason = '', context) {
    try {
      // This would actually undeafen the user in Discord voice
      logger.info(`User ${executorId} undeafened ${targetId} in voice: ${reason || 'No reason'}`);
      
      return { 
        success: true, 
        action: 'undeafened',
        target: targetId,
        reason,
        timestamp: Date.now
      };

    } catch (error) {
      logger.error('Error executing undeafen:', error);
      return { success: false, error: 'Failed to undeafen user' };
    }
  }

  /**
   * Execute move action
   * @param {string} executorId - Executor user ID
   * @param {string} targetId - Target user ID
   * @param {string} channelId - Target channel ID
   * @param {string} reason - Reason for move
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeMove(executorId, targetId, channelId, reason = '', context) {
    try {
      // This would actually move the user to another voice channel
      logger.info(`User ${executorId} moved ${targetId} to channel ${channelId}: ${reason || 'No reason'}`);
      
      return { 
        success: true, 
        action: 'moved',
        target: targetId,
        channel: channelId,
        reason,
        timestamp: Date.now
      };

    } catch (error) {
      logger.error('Error executing move:', error);
      return { success: false, error: 'Failed to move user' };
    }
  }

  /**
   * Execute disconnect action
   * @param {string} executorId - Executor user ID
   * @param {string} targetId - Target user ID
   * @param {string} reason - Reason for disconnect
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeDisconnect(executorId, targetId, reason = '', context) {
    try {
      // This would actually disconnect the user from voice
      logger.info(`User ${executorId} disconnected ${targetId} from voice: ${reason || 'No reason'}`);
      
      return { 
        success: true, 
        action: 'disconnected',
        target: targetId,
        reason,
        timestamp: Date.now
      };

    } catch (error) {
      logger.error('Error executing disconnect:', error);
      return { success: false, error: 'Failed to disconnect user' };
    }
  }

  /**
   * Execute info action
   * @param {string} executorId - Executor user ID
   * @param {string} channelId - Channel ID
   * @param {object} context - Command context
   * @returns {object} Execution result
   */
  async executeInfo(executorId, channelId, context) {
    try {
      const voiceTracker = getService('voiceTracker');
      if (!voiceTracker) {
        return { success: false, error: 'Voice tracker not available' };
      }

      const targetChannelId = channelId || context.channelId;
      const channelStats = voiceTracker.getChannelStatistics(targetChannelId);
      
      if (!channelStats) {
        return { success: false, error: 'Channel not found' };
      }

      return { 
        success: true, 
        action: 'info',
        channel: targetChannelId,
        statistics: channelStats,
        timestamp: Date.now
      };

    } catch (error) {
      logger.error('Error executing info:', error);
      return { success: false, error: 'Failed to get channel info' };
    }
  }

  /**
   * Apply command reward
   * @param {string} userId - User ID
   * @param {string} actionType - Action type
   * @param {object} context - Command context
   */
  async applyCommandReward(userId, actionType, context) {
    try {
      // Apply XP reward for moderation actions
      if (actionType === 'moderation') {
        const voiceRewards = getService('voiceRewards');
        if (voiceRewards) {
          await voiceRewards.applyRewards(userId, 5, 2); // 5 XP, 2 coins for moderation
        }
      }

    } catch (error) {
      logger.error('Error applying command reward:', error);
    }
  }

  /**
   * Update command history
   * @param {string} userId - User ID
   * @param {string} commandId - Command ID
   * @param {object} result - Execution result
   */
  async updateCommandHistory(userId, commandId, result) {
    try {
      let history = this.history.get(userId);
      
      if (!history) {
        history = {
          userId,
          executions: [],
          statistics: {
            totalCommands: 0,
            successfulCommands: 0,
            failedCommands: 0,
            lastCommand: null
          }
        };
        this.history.set(userId, history);
      }

      const execution = {
        commandId,
        result,
        timestamp: Date.now
      };

      history.executions.push(execution);
      history.statistics.totalCommands++;
      
      if (result.success) {
        history.statistics.successfulCommands++;
      } else {
        history.statistics.failedCommands++;
      }
      
      history.statistics.lastCommand = execution;

      // Keep only last 100 executions
      if (history.executions.length > 100) {
        history.executions = history.executions.slice(-100);
      }

    } catch (error) {
      logger.error('Error updating command history:', error);
    }
  }

  /**
   * Log command
   * @param {string} userId - User ID
   * @param {string} commandId - Command ID
   * @param {object} parameters - Command parameters
   * @param {object} result - Execution result
   */
  async logCommand(userId, commandId, parameters, result) {
    try {
      logger.info(`Voice command executed: ${userId} -> ${commandId}`, {
        parameters,
        result,
        timestamp: Date.now
      });

    } catch (error) {
      logger.error('Error logging command:', error);
    }
  }

  /**
   * Process auto actions
   */
  async processAutoActions() {
    try {
      if (!this.config.autoActionsEnabled) return;

      const voiceTracker = getService('voiceTracker');
      if (!voiceTracker) return;

      for (const [serverId, autoActions] of this.autoActions.entries()) {
        for (const action of autoActions.actions) {
          if (!action.enabled) continue;

          const shouldExecute = await this.evaluateAutoAction(action, serverId);
          
          if (shouldExecute) {
            await this.executeAutoAction(action, serverId);
          }
        }
      }

    } catch (error) {
      logger.error('Error processing auto actions:', error);
    }
  }

  /**
   * Evaluate auto action
   * @param {object} action - Auto action data
   * @param {string} serverId - Server ID
   * @returns {boolean} Should execute
   */
  async evaluateAutoAction(action, serverId) {
    try {
      const voiceTracker = getService('voiceTracker');
      if (!voiceTracker) return false;

      switch (action.trigger) {
        case 'join':
          return await this.evaluateJoinTrigger(action, serverId);
        case 'leave':
          return await this.evaluateLeaveTrigger(action, serverId);
        case 'afk':
          return await this.evaluateAFKTrigger(action, serverId);
        case 'channel_full':
          return await this.evaluateChannelFullTrigger(action, serverId);
        default:
          return false;
      }

    } catch (error) {
      logger.error('Error evaluating auto action:', error);
      return false;
    }
  }

  /**
   * Evaluate join trigger
   * @param {object} action - Auto action data
   * @param {string} serverId - Server ID
   * @returns {boolean} Should execute
   */
  async evaluateJoinTrigger(action, serverId) {
    // This would evaluate actual join conditions
    return Math.random() > 0.8; // 20% chance for simulation
  }

  /**
   * Evaluate leave trigger
   * @param {object} action - Auto action data
   * @param {string} serverId - Server ID
   * @returns {boolean} Should execute
   */
  async evaluateLeaveTrigger(action, serverId) {
    // This would evaluate actual leave conditions
    return Math.random() > 0.9; // 10% chance for simulation
  }

  /**
   * Evaluate AFK trigger
   * @param {object} action - Auto action data
   * @param {string} serverId - Server ID
   * @returns {boolean} Should execute
   */
  async evaluateAFKTrigger(action, serverId) {
    // This would evaluate actual AFK conditions
    return Math.random() > 0.7; // 30% chance for simulation
  }

  /**
   * Evaluate channel full trigger
   * @param {object} action - Auto action data
   * @param {string} serverId - Server ID
   * @returns {boolean} Should execute
   */
  async evaluateChannelFullTrigger(action, serverId) {
    // This would evaluate actual channel full conditions
    return Math.random() > 0.95; // 5% chance for simulation
  }

  /**
   * Execute auto action
   * @param {object} action - Auto action data
   * @param {string} serverId - Server ID
   */
  async executeAutoAction(action, serverId) {
    try {
      // This would execute the actual auto action
      logger.info(`Executing auto action: ${action.type} in server ${serverId}`);

    } catch (error) {
      logger.error('Error executing auto action:', error);
    }
  }

  /**
   * Clean up command history
   */
  async cleanupCommandHistory() {
    try {
      const cutoffTime = Date.now - (7 * 24 * 60 * 60 * 1000); // 7 days
      let cleaned = 0;

      for (const [userId, history] of this.history.entries()) {
        const originalLength = history.executions.length;
        history.executions = history.executions.filter(exec => exec.timestamp > cutoffTime);
        cleaned += originalLength - history.executions.length;

        if (history.executions.length !== originalLength) {
          await this.saveHistory(userId, history);
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} old command history entries`);
      }

    } catch (error) {
      logger.error('Error cleaning up command history:', error);
    }
  }

  /**
   * Update permissions
   */
  async updatePermissions() {
    try {
      // This would update permissions based on role changes, level changes, etc.
      logger.debug('Updating voice command permissions');
    } catch (error) {
      logger.error('Error updating permissions:', error);
    }
  }

  /**
   * Get user command history
   * @param {string} userId - User ID
   * @param {number} limit - Result limit
   * @returns {Array} Command history
   */
  getUserCommandHistory(userId, limit = 50) {
    const history = this.history.get(userId);
    if (!history) return [];

    return history.executions
      .sort((a, b) => b.timestamp - a.timestamp)
      .slice(0, limit);
  }

  /**
   * Get commands
   * @param {string} permission - Permission level (optional)
   * @param {string} type - Command type (optional)
   * @returns {Array} Commands
   */
  getCommands(permission = null, type = null) {
    let commands = Array.from(this.commands.values());
    
    if (permission) {
      commands = commands.filter(c => c.permission === permission);
    }
    
    if (type) {
      commands = commands.filter(c => c.type === type);
    }

    return commands;
  }

  /**
   * Save command data
   */
  async saveCommandData() {
    try {
      // Save history
      for (const [userId, history] of this.history.entries()) {
        await this.saveHistory(userId, history);
      }

      // Save permissions
      for (const [userId, permissions] of this.permissions.entries()) {
        await this.savePermissions(userId, permissions);
      }

      // Save auto actions
      for (const [serverId, autoActions] of this.autoActions.entries()) {
        await this.saveAutoActions(serverId, autoActions);
      }

    } catch (error) {
      logger.error('Error saving command data:', error);
    }
  }

  /**
   * Save history
   */
  async saveHistory(userId, history) {
    try {
      const jsonStore = getService('jsonStore');
      const allHistory = await jsonStore.read('voice_command_history', {});
      
      allHistory[userId] = history;
      await jsonStore.write('voice_command_history', allHistory);
    } catch (error) {
      logger.error('Error saving history:', error);
    }
  }

  /**
   * Save permissions
   */
  async savePermissions(userId, permissions) {
    try {
      const jsonStore = getService('jsonStore');
      const allPermissions = await jsonStore.read('voice_permissions', {});
      
      allPermissions[userId] = permissions;
      await jsonStore.write('voice_permissions', allPermissions);
    } catch (error) {
      logger.error('Error saving permissions:', error);
    }
  }

  /**
   * Save auto actions
   */
  async saveAutoActions(serverId, autoActions) {
    try {
      const jsonStore = getService('jsonStore');
      const allActions = await jsonStore.read('voice_auto_actions', {});
      
      allActions[serverId] = autoActions;
      await jsonStore.write('voice_auto_actions', allActions);
    } catch (error) {
      logger.error('Error saving auto actions:', error);
    }
  }

  /**
   * Get voice commands statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalCommands = Array.from(this.commands.values()).length;
    const totalExecutions = Array.from(this.history.values())
      .reduce((sum, history) => sum + history.statistics.totalCommands, 0);
    const successfulExecutions = Array.from(this.history.values())
      .reduce((sum, history) => sum + history.statistics.successfulCommands, 0);
    const totalAutoActions = Array.from(this.autoActions.values())
      .reduce((sum, actions) => sum + actions.actions.length, 0);

    return {
      totalCommands,
      totalExecutions,
      successfulExecutions,
      totalAutoActions,
      successRate: totalExecutions > 0 ? (successfulExecutions / totalExecutions) * 100 : 0,
      averageCommandsPerUser: this.history.size > 0 ? totalExecutions / this.history.size : 0,
      config: this.config
    };
  }
}

module.exports = { VoiceCommands };
