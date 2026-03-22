/**
 * =============================================================================
 *  Role Manager
 *  Dynamic role management, automation, and intelligent role assignment
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class RoleManager {
  constructor() {
    this.roles = new Map(); // serverId -> roles data
    this.templates = new Map(); // templateId -> role template
    this.automations = new Map(); // serverId -> automation rules
    this.assignments = new Map(); // userId -> role assignments
    this.config = {
      enabled: true,
      autoAssignment: true,
      dynamicRoles: true,
      roleCleanup: true,
      maxRolesPerUser: 20,
      cleanupInterval: 86400000 // 24 hours
    };
  }

  /**
   * Initialize role manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load roles
      await this.loadRoles();
      
      // Load templates
      await this.loadTemplates();
      
      // Load automations
      await this.loadAutomations();
      
      // Load assignments
      await this.loadAssignments();
      
      // Setup default templates
      this.setupDefaultTemplates();
      
      // Setup automation intervals
      this.setupAutomationIntervals();
      
      logger.info('Role manager initialized');
    } catch (error) {
      logger.error('Failed to initialize role manager:', error);
      throw error;
    }
  }

  /**
   * Load role manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('role_manager_config', {
        enabled: true,
        autoAssignment: true,
        dynamicRoles: true,
        roleCleanup: true,
        maxRolesPerUser: 20,
        cleanupInterval: 86400000,
        features: {
          templates: true,
          automation: true,
          dynamic: true,
          cleanup: true,
          analytics: true
        },
        automation: {
          levelBased: true,
          activityBased: true,
          timeBased: true,
          achievementBased: true,
          customBased: true
        },
        limits: {
          maxRolesPerServer: 50,
          maxDynamicRoles: 10,
          maxAutomationRules: 20,
          assignmentCooldown: 300000 // 5 minutes
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Role manager configuration loaded');
    } catch (error) {
      logger.error('Error loading role manager configuration:', error);
    }
  }

  /**
   * Load roles
   */
  async loadRoles() {
    try {
      const jsonStore = getService('jsonStore');
      const roles = await jsonStore.read('role_manager_roles', {});
      
      for (const [serverId, roleData] of Object.entries(roles)) {
        this.roles.set(serverId, roleData);
      }
      
      logger.debug(`Loaded roles for ${this.roles.size} servers`);
    } catch (error) {
      logger.error('Error loading roles:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('role_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} role templates`);
    } catch (error) {
      logger.error('Error loading role templates:', error);
    }
  }

  /**
   * Load automations
   */
  async loadAutomations() {
    try {
      const jsonStore = getService('jsonStore');
      const automations = await jsonStore.read('role_automations', {});
      
      for (const [serverId, automationData] of Object.entries(automations)) {
        this.automations.set(serverId, automationData);
      }
      
      logger.debug(`Loaded automations for ${this.automations.size} servers`);
    } catch (error) {
      logger.error('Error loading role automations:', error);
    }
  }

  /**
   * Load assignments
   */
  async loadAssignments() {
    try {
      const jsonStore = getService('jsonStore');
      const assignments = await jsonStore.read('role_assignments', {});
      
      for (const [userId, assignmentData] of Object.entries(assignments)) {
        this.assignments.set(userId, assignmentData);
      }
      
      logger.debug(`Loaded assignments for ${this.assignments.size} users`);
    } catch (error) {
      logger.error('Error loading role assignments:', error);
    }
  }

  /**
   * Setup default templates
   */
  setupDefaultTemplates() {
    // Level-based roles
    this.addTemplate('level_roles', {
      name: 'Level Progression Roles',
      description: 'Roles assigned based on user level',
      type: 'progression',
      category: 'levels',
      roles: [
        { name: 'Beginner', level: 1, color: '#95a5a6', permissions: ['basic'] },
        { name: 'Intermediate', level: 10, color: '#3498db', permissions: ['basic', 'intermediate'] },
        { name: 'Advanced', level: 25, color: '#9b59b6', permissions: ['basic', 'intermediate', 'advanced'] },
        { name: 'Expert', level: 50, color: '#e74c3c', permissions: ['basic', 'intermediate', 'advanced', 'expert'] },
        { name: 'Master', level: 100, color: '#f39c12', permissions: ['all'] }
      ],
      autoAssign: true,
      autoRemove: true
    });

    // Activity-based roles
    this.addTemplate('activity_roles', {
      name: 'Activity Recognition Roles',
      description: 'Roles based on user activity',
      type: 'activity',
      category: 'engagement',
      roles: [
        { name: 'Active', messages: 100, color: '#2ecc71', duration: 604800000 }, // 7 days
        { name: 'Dedicated', messages: 1000, color: '#27ae60', duration: 1209600000 }, // 14 days
        { name: 'Legendary', messages: 10000, color: '#16a085', duration: 2592000000 } // 30 days
      ],
      autoAssign: true,
      autoRemove: true
    });

    // Achievement-based roles
    this.addTemplate('achievement_roles', {
      name: 'Achievement Recognition Roles',
      description: 'Roles for specific achievements',
      type: 'achievement',
      category: 'recognition',
      roles: [
        { name: 'Game Master', achievement: 'game_master_100', color: '#e67e22', permanent: true },
        { name: 'Social Butterfly', achievement: 'social_butterfly', color: '#f1c40f', permanent: true },
        { name: 'Quest Master', achievement: 'quest_master', color: '#8e44ad', permanent: true },
        { name: 'Perfectionist', achievement: 'perfect_score_10', color: '#c0392b', permanent: true }
      ],
      autoAssign: true,
      autoRemove: false
    });

    // Time-based roles
    this.addTemplate('time_roles', {
      name: 'Time-based Recognition Roles',
      description: 'Roles based on server membership duration',
      type: 'time',
      category: 'loyalty',
      roles: [
        { name: 'Newcomer', days: 0, color: '#bdc3c7', duration: 604800000 }, // 7 days
        { name: 'Regular', days: 30, color: '#95a5a6', duration: 2592000000 }, // 30 days
        { name: 'Veteran', days: 180, color: '#7f8c8d', duration: 7776000000 }, // 90 days
        { name: 'OG', days: 365, color: '#34495e', permanent: true }
      ],
      autoAssign: true,
      autoRemove: true
    });

    // Custom roles template
    this.addTemplate('custom_roles', {
      name: 'Custom Server Roles',
      description: 'Custom roles for server-specific purposes',
      type: 'custom',
      category: 'server',
      roles: [],
      autoAssign: false,
      autoRemove: false
    });

    logger.debug('Setup default role templates');
  }

  /**
   * Setup automation intervals
   */
  setupAutomationIntervals() {
    // Process role automations
    setInterval(() => {
      this.processRoleAutomations();
    }, 300000); // Every 5 minutes

    // Clean up expired roles
    setInterval(() => {
      this.cleanupExpiredRoles();
    }, this.config.cleanupInterval);

    // Update role statistics
    setInterval(() => {
      this.updateRoleStatistics();
    }, 3600000); // Every hour
  }

  /**
   * Add role template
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
        category: template.category,
        roles: template.roles || [],
        autoAssign: template.autoAssign || false,
        autoRemove: template.autoRemove || false,
        created: Date.now,
        active: true
      };

      this.templates.set(templateId, templateData);
      logger.info(`Added role template: ${templateId}`);

    } catch (error) {
      logger.error('Error adding role template:', error);
    }
  }

  /**
   * Create role from template
   * @param {string} serverId - Server ID
   * @param {string} templateId - Template ID
   * @param {object} overrides - Role overrides
   * @returns {object} Creation result
   */
  async createRoleFromTemplate(serverId, templateId, overrides = {}) {
    try {
      const template = this.templates.get(templateId);
      if (!template) {
        return { success: false, error: 'Template not found' };
      }

      const serverRoles = this.roles.get(serverId) || {
        serverId,
        roles: new Map(),
        automations: [],
        statistics: {
          totalRoles: 0,
          totalAssignments: 0,
          activeAutomations: 0
        }
      };

      // Create roles from template
      for (const roleTemplate of template.roles) {
        const role = {
          id: `${serverId}_${templateId}_${roleTemplate.name.toLowerCase().replace(/\s+/g, '_')}`,
          name: roleTemplate.name,
          templateId,
          type: template.type,
          category: template.category,
          color: roleTemplate.color || '#99aab5',
          position: 0,
          permissions: roleTemplate.permissions || [],
          requirements: {
            level: roleTemplate.level,
            messages: roleTemplate.messages,
            achievement: roleTemplate.achievement,
            days: roleTemplate.days
          },
          duration: roleTemplate.duration || 0,
          permanent: roleTemplate.permanent || false,
          autoAssign: template.autoAssign,
          autoRemove: template.autoRemove,
          created: Date.now,
          active: true,
          assignments: 0,
          lastAssigned: null,
          ...overrides
        };

        serverRoles.roles.set(role.id, role);
      }

      // Update statistics
      serverRoles.statistics.totalRoles += template.roles.length;

      this.roles.set(serverId, serverRoles);
      await this.saveRoles(serverId, serverRoles);

      logger.info(`Created ${template.roles.length} roles from template ${templateId} for server ${serverId}`);
      return { success: true, rolesCreated: template.roles.length };

    } catch (error) {
      logger.error('Error creating role from template:', error);
      return { success: false, error: 'Failed to create role' };
    }
  }

  /**
   * Add automation rule
   * @param {string} serverId - Server ID
   * @param {object} rule - Automation rule
   * @returns {object} Addition result
   */
  async addAutomationRule(serverId, rule) {
    try {
      const serverRoles = this.roles.get(serverId) || {
        serverId,
        roles: new Map(),
        automations: [],
        statistics: { totalRoles: 0, totalAssignments: 0, activeAutomations: 0 }
      };

      const automationRule = {
        id: `auto_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        name: rule.name,
        description: rule.description,
        trigger: rule.trigger, // level, activity, achievement, time, custom
        conditions: rule.conditions || [],
        actions: rule.actions || [], // assign_role, remove_role, send_message
        enabled: rule.enabled !== false,
        priority: rule.priority || 1,
        cooldown: rule.cooldown || 0,
        created: Date.now,
        lastTriggered: null,
        triggerCount: 0
      };

      serverRoles.automations.push(automationRule);
      serverRoles.statistics.activeAutomations = serverRoles.automations.filter(a => a.enabled).length;

      this.roles.set(serverId, serverRoles);
      await this.saveRoles(serverId, serverRoles);

      logger.info(`Added automation rule: ${automationRule.id} for server ${serverId}`);
      return { success: true, ruleId: automationRule.id };

    } catch (error) {
      logger.error('Error adding automation rule:', error);
      return { success: false, error: 'Failed to add automation rule' };
    }
  }

  /**
   * Process role automations
   */
  async processRoleAutomations() {
    try {
      for (const [serverId, serverRoles] of this.roles.entries()) {
        for (const automation of serverRoles.automations) {
          if (!automation.enabled) continue;

          // Check cooldown
          if (automation.cooldown > 0 && automation.lastTriggered) {
            if (Date.now - automation.lastTriggered < automation.cooldown) {
              continue;
            }
          }

          // Check trigger conditions
          const shouldTrigger = await this.evaluateAutomationTrigger(serverId, automation);
          
          if (shouldTrigger) {
            await this.executeAutomationActions(serverId, automation);
            automation.lastTriggered = Date.now;
            automation.triggerCount++;
          }
        }
      }

    } catch (error) {
      logger.error('Error processing role automations:', error);
    }
  }

  /**
   * Evaluate automation trigger
   * @param {string} serverId - Server ID
   * @param {object} automation - Automation rule
   * @returns {boolean} Should trigger
   */
  async evaluateAutomationTrigger(serverId, automation) {
    try {
      switch (automation.trigger) {
        case 'level':
          return await this.evaluateLevelTrigger(serverId, automation);
        case 'activity':
          return await this.evaluateActivityTrigger(serverId, automation);
        case 'achievement':
          return await this.evaluateAchievementTrigger(serverId, automation);
        case 'time':
          return await this.evaluateTimeTrigger(serverId, automation);
        case 'custom':
          return await this.evaluateCustomTrigger(serverId, automation);
        default:
          return false;
      }

    } catch (error) {
      logger.error('Error evaluating automation trigger:', error);
      return false;
    }
  }

  /**
   * Evaluate level trigger
   * @param {string} serverId - Server ID
   * @param {object} automation - Automation rule
   * @returns {boolean} Should trigger
   */
  async evaluateLevelTrigger(serverId, automation) {
    try {
      // This would check user levels from the leveling system
      // For now, we'll simulate with random data
      const userLevel = Math.floor(Math.random() * 100) + 1;
      const requiredLevel = automation.conditions.find(c => c.type === 'level')?.value || 10;
      
      return userLevel >= requiredLevel;

    } catch (error) {
      logger.error('Error evaluating level trigger:', error);
      return false;
    }
  }

  /**
   * Evaluate activity trigger
   * @param {string} serverId - Server ID
   * @param {object} automation - Automation rule
   * @returns {boolean} Should trigger
   */
  async evaluateActivityTrigger(serverId, automation) {
    try {
      const activityManager = getService('activityTracker');
      const messageCount = automation.conditions.find(c => c.type === 'messages')?.value || 100;
      
      // This would check actual user activity
      const userMessages = Math.floor(Math.random() * 1000);
      
      return userMessages >= messageCount;

    } catch (error) {
      logger.error('Error evaluating activity trigger:', error);
      return false;
    }
  }

  /**
   * Evaluate achievement trigger
   * @param {string} serverId - Server ID
   * @param {object} automation - Automation rule
   * @returns {boolean} Should trigger
   */
  async evaluateAchievementTrigger(serverId, automation) {
    try {
      const achievementManager = getService('achievementManager');
      const requiredAchievement = automation.conditions.find(c => c.type === 'achievement')?.value;
      
      if (!requiredAchievement) return false;
      
      // This would check if user has the achievement
      return Math.random() > 0.7; // 30% chance for simulation

    } catch (error) {
      logger.error('Error evaluating achievement trigger:', error);
      return false;
    }
  }

  /**
   * Evaluate time trigger
   * @param {string} serverId - Server ID
   * @param {object} automation - Automation rule
   * @returns {boolean} Should trigger
   */
  async evaluateTimeTrigger(serverId, automation) {
    try {
      const daysCondition = automation.conditions.find(c => c.type === 'days');
      if (!daysCondition) return false;
      
      const requiredDays = daysCondition.value;
      const userJoinDate = Date.now - (Math.random() * 365 * 24 * 60 * 60 * 1000); // Random join date
      const daysSinceJoin = Math.floor((Date.now - userJoinDate) / (24 * 60 * 60 * 1000));
      
      return daysSinceJoin >= requiredDays;

    } catch (error) {
      logger.error('Error evaluating time trigger:', error);
      return false;
    }
  }

  /**
   * Evaluate custom trigger
   * @param {string} serverId - Server ID
   * @param {object} automation - Automation rule
   * @returns {boolean} Should trigger
   */
  async evaluateCustomTrigger(serverId, automation) {
    try {
      // Custom triggers would be evaluated based on server-specific conditions
      // This is a placeholder for custom logic
      return Math.random() > 0.8; // 20% chance for simulation

    } catch (error) {
      logger.error('Error evaluating custom trigger:', error);
      return false;
    }
  }

  /**
   * Execute automation actions
   * @param {string} serverId - Server ID
   * @param {object} automation - Automation rule
   */
  async executeAutomationActions(serverId, automation) {
    try {
      for (const action of automation.actions) {
        switch (action.type) {
          case 'assign_role':
            await this.assignRole(serverId, action.userId, action.roleId);
            break;
          case 'remove_role':
            await this.removeRole(serverId, action.userId, action.roleId);
            break;
          case 'send_message':
            // This would send a message to a channel
            break;
          case 'log':
            logger.info(`Automation triggered: ${automation.name} - ${action.message}`);
            break;
        }
      }

    } catch (error) {
      logger.error('Error executing automation actions:', error);
    }
  }

  /**
   * Assign role to user
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} roleId - Role ID
   * @returns {object} Assignment result
   */
  async assignRole(serverId, userId, roleId) {
    try {
      const serverRoles = this.roles.get(serverId);
      if (!serverRoles) {
        return { success: false, error: 'Server not found' };
      }

      const role = serverRoles.roles.get(roleId);
      if (!role) {
        return { success: false, error: 'Role not found' };
      }

      // Check if user already has role
      const userAssignments = this.assignments.get(userId) || {
        userId,
        roles: new Map(),
        serverRoles: new Map()
      };

      if (userAssignments.roles.has(roleId)) {
        return { success: false, error: 'User already has role' };
      }

      // Check role limits
      if (userAssignments.roles.size >= this.config.maxRolesPerUser) {
        return { success: false, error: 'Maximum roles reached' };
      }

      // Check cooldown
      const lastAssignment = userAssignments.roles.get(roleId)?.assignedAt;
      if (lastAssignment && Date.now - lastAssignment < 300000) { // 5 minutes
        return { success: false, error: 'Assignment cooldown' };
      }

      // Assign role
      const assignment = {
        roleId,
        serverId,
        assignedAt: Date.now,
        expiresAt: role.duration > 0 ? Date.now + role.duration : null,
        source: 'automation',
        active: true
      };

      userAssignments.roles.set(roleId, assignment);
      userAssignments.serverRoles.set(serverId, userAssignments.serverRoles.get(serverId) || new Set()).add(roleId);

      // Update role statistics
      role.assignments++;
      role.lastAssigned = Date.now;

      // Update assignments
      this.assignments.set(userId, userAssignments);
      await this.saveAssignments(userId, userAssignments);

      logger.info(`Assigned role ${roleId} to user ${userId} in server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error assigning role:', error);
      return { success: false, error: 'Failed to assign role' };
    }
  }

  /**
   * Remove role from user
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} roleId - Role ID
   * @returns {object} Removal result
   */
  async removeRole(serverId, userId, roleId) {
    try {
      const userAssignments = this.assignments.get(userId);
      if (!userAssignments || !userAssignments.roles.has(roleId)) {
        return { success: false, error: 'Role assignment not found' };
      }

      const serverRoles = this.roles.get(serverId);
      if (serverRoles) {
        const role = serverRoles.roles.get(roleId);
        if (role) {
          role.assignments = Math.max(0, role.assignments - 1);
        }
      }

      // Remove role assignment
      userAssignments.roles.delete(roleId);
      
      const serverRoleSet = userAssignments.serverRoles.get(serverId);
      if (serverRoleSet) {
        serverRoleSet.delete(roleId);
        if (serverRoleSet.size === 0) {
          userAssignments.serverRoles.delete(serverId);
        }
      }

      // Update assignments
      if (userAssignments.roles.size === 0) {
        this.assignments.delete(userId);
      } else {
        await this.saveAssignments(userId, userAssignments);
      }

      logger.info(`Removed role ${roleId} from user ${userId} in server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error removing role:', error);
      return { success: false, error: 'Failed to remove role' };
    }
  }

  /**
   * Clean up expired roles
   */
  async cleanupExpiredRoles() {
    try {
      if (!this.config.roleCleanup) return;

      const now = Date.now;
      let cleaned = 0;

      for (const [userId, assignments] of this.assignments.entries()) {
        const expiredRoles = [];

        for (const [roleId, assignment] of assignments.roles.entries()) {
          if (assignment.expiresAt && assignment.expiresAt < now) {
            expiredRoles.push(roleId);
          }
        }

        for (const roleId of expiredRoles) {
          await this.removeRole(assignment.serverId, userId, roleId);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} expired role assignments`);
      }

    } catch (error) {
      logger.error('Error cleaning up expired roles:', error);
    }
  }

  /**
   * Update role statistics
   */
  async updateRoleStatistics() {
    try {
      for (const [serverId, serverRoles] of this.roles.entries()) {
        let totalAssignments = 0;

        for (const role of serverRoles.roles.values()) {
          totalAssignments += role.assignments;
        }

        serverRoles.statistics.totalAssignments = totalAssignments;
        await this.saveRoles(serverId, serverRoles);
      }

    } catch (error) {
      logger.error('Error updating role statistics:', error);
    }
  }

  /**
   * Get user roles
   * @param {string} userId - User ID
   * @param {string} serverId - Server ID (optional)
   * @returns {Array} User roles
   */
  getUserRoles(userId, serverId = null) {
    const assignments = this.assignments.get(userId);
    if (!assignments) return [];

    const roles = [];
    for (const [roleId, assignment] of assignments.roles.entries()) {
      if (serverId && assignment.serverId !== serverId) continue;
      
      const serverRoles = this.roles.get(assignment.serverId);
      if (serverRoles) {
        const role = serverRoles.roles.get(roleId);
        if (role) {
          roles.push({ ...role, assignment });
        }
      }
    }

    return roles;
  }

  /**
   * Get server roles
   * @param {string} serverId - Server ID
   * @returns {Array} Server roles
   */
  getServerRoles(serverId) {
    const serverRoles = this.roles.get(serverId);
    if (!serverRoles) return [];

    return Array.from(serverRoles.roles.values());
  }

  /**
   * Get role templates
   * @param {string} category - Template category (optional)
   * @returns {Array} Role templates
   */
  getTemplates(category = null) {
    let templates = Array.from(this.templates.values());
    
    if (category) {
      templates = templates.filter(t => t.category === category);
    }

    return templates;
  }

  /**
   * Save roles
   */
  async saveRoles(serverId, serverRoles) {
    try {
      const jsonStore = getService('jsonStore');
      const allRoles = await jsonStore.read('role_manager_roles', {});
      
      // Convert Map to object for storage
      const rolesObject = {
        serverId,
        roles: Object.fromEntries(serverRoles.roles),
        automations: serverRoles.automations,
        statistics: serverRoles.statistics
      };
      
      allRoles[serverId] = rolesObject;
      await jsonStore.write('role_manager_roles', allRoles);
    } catch (error) {
      logger.error('Error saving roles:', error);
    }
  }

  /**
   * Save assignments
   */
  async saveAssignments(userId, assignments) {
    try {
      const jsonStore = getService('jsonStore');
      const allAssignments = await jsonStore.read('role_assignments', {});
      
      // Convert Maps to objects for storage
      const assignmentsObject = {
        userId,
        roles: Object.fromEntries(assignments.roles),
        serverRoles: Object.fromEntries(assignments.serverRoles)
      };
      
      allAssignments[userId] = assignmentsObject;
      await jsonStore.write('role_assignments', allAssignments);
    } catch (error) {
      logger.error('Error saving assignments:', error);
    }
  }

  /**
   * Get role manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalRoles = Array.from(this.roles.values())
      .reduce((sum, serverRoles) => sum + serverRoles.roles.size, 0);

    const totalAssignments = Array.from(this.assignments.values())
      .reduce((sum, assignments) => sum + assignments.roles.size, 0);

    const totalAutomations = Array.from(this.roles.values())
      .reduce((sum, serverRoles) => sum + serverRoles.automations.length, 0);

    return {
      totalServers: this.roles.size,
      totalRoles,
      totalAssignments,
      totalAutomations,
      totalTemplates: this.templates.size,
      activeAutomations: Array.from(this.roles.values())
        .reduce((sum, serverRoles) => sum + serverRoles.automations.filter(a => a.enabled).length, 0),
      config: this.config
    };
  }
}

module.exports = { RoleManager };
