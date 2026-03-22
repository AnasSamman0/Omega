/**
 * =============================================================================
 *  Permission Manager
 *  Advanced permission system with dynamic access control and audit trails
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class PermissionManager {
  constructor() {
    this.permissions = new Map(); // serverId -> permission data
    this.groups = new Map(); // groupId -> permission group
    this.audits = new Map(); // serverId -> audit logs
    this.templates = new Map(); // templateId -> permission template
    this.config = {
      enabled: true,
      autoAudit: true,
      strictMode: false,
      auditRetention: 7776000000, // 90 days
      maxGroupsPerServer: 20,
      maxRulesPerGroup: 50
    };
  }

  /**
   * Initialize permission manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load permissions
      await this.loadPermissions();
      
      // Load groups
      await this.loadGroups();
      
      // Load audits
      await this.loadAudits();
      
      // Load templates
      await this.loadTemplates();
      
      // Setup default templates
      this.setupDefaultTemplates();
      
      // Setup audit intervals
      this.setupAuditIntervals();
      
      logger.info('Permission manager initialized');
    } catch (error) {
      logger.error('Failed to initialize permission manager:', error);
      throw error;
    }
  }

  /**
   * Load permission manager configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('permission_manager_config', {
        enabled: true,
        autoAudit: true,
        strictMode: false,
        auditRetention: 7776000000,
        maxGroupsPerServer: 20,
        maxRulesPerGroup: 50,
        features: {
          groups: true,
          templates: true,
          auditing: true,
          overrides: true,
          inheritance: true
        },
        permissions: {
          basic: ['read_messages', 'send_messages', 'embed_links'],
          moderator: ['manage_messages', 'kick_members', 'mute_members'],
          admin: ['manage_server', 'manage_roles', 'manage_channels'],
          owner: ['all_permissions']
        },
        audit: {
          logChanges: true,
          logAccess: true,
          logViolations: true,
          retentionDays: 90
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Permission manager configuration loaded');
    } catch (error) {
      logger.error('Error loading permission manager configuration:', error);
    }
  }

  /**
   * Load permissions
   */
  async loadPermissions() {
    try {
      const jsonStore = getService('jsonStore');
      const permissions = await jsonStore.read('permission_manager_permissions', {});
      
      for (const [serverId, permissionData] of Object.entries(permissions)) {
        this.permissions.set(serverId, permissionData);
      }
      
      logger.debug(`Loaded permissions for ${this.permissions.size} servers`);
    } catch (error) {
      logger.error('Error loading permissions:', error);
    }
  }

  /**
   * Load groups
   */
  async loadGroups() {
    try {
      const jsonStore = getService('jsonStore');
      const groups = await jsonStore.read('permission_groups', {});
      
      for (const [groupId, groupData] of Object.entries(groups)) {
        this.groups.set(groupId, groupData);
      }
      
      logger.debug(`Loaded ${this.groups.size} permission groups`);
    } catch (error) {
      logger.error('Error loading permission groups:', error);
    }
  }

  /**
   * Load audits
   */
  async loadAudits() {
    try {
      const jsonStore = getService('jsonStore');
      const audits = await jsonStore.read('permission_audits', {});
      
      for (const [serverId, auditData] of Object.entries(audits)) {
        this.audits.set(serverId, auditData);
      }
      
      logger.debug(`Loaded audit logs for ${this.audits.size} servers`);
    } catch (error) {
      logger.error('Error loading audit logs:', error);
    }
  }

  /**
   * Load templates
   */
  async loadTemplates() {
    try {
      const jsonStore = getService('jsonStore');
      const templates = await jsonStore.read('permission_templates', {});
      
      for (const [templateId, templateData] of Object.entries(templates)) {
        this.templates.set(templateId, templateData);
      }
      
      logger.debug(`Loaded ${this.templates.size} permission templates`);
    } catch (error) {
      logger.error('Error loading permission templates:', error);
    }
  }

  /**
   * Setup default templates
   */
  setupDefaultTemplates() {
    // Basic permissions template
    this.addTemplate('basic_permissions', {
      name: 'Basic User Permissions',
      description: 'Standard permissions for regular users',
      category: 'user',
      permissions: [
        'read_messages',
        'send_messages',
        'embed_links',
        'attach_files',
        'add_reactions',
        'use_external_emojis',
        'connect_voice',
        'speak_voice'
      ],
      restrictions: [],
      priority: 1
    });

    // Moderator permissions template
    this.addTemplate('moderator_permissions', {
      name: 'Moderator Permissions',
      description: 'Permissions for server moderators',
      category: 'moderation',
      permissions: [
        'read_messages',
        'send_messages',
        'embed_links',
        'attach_files',
        'add_reactions',
        'use_external_emojis',
        'connect_voice',
        'speak_voice',
        'manage_messages',
        'kick_members',
        'mute_members',
        'deafen_members',
        'move_members',
        'manage_nicknames'
      ],
      restrictions: [],
      priority: 2
    });

    // Admin permissions template
    this.addTemplate('admin_permissions', {
      name: 'Administrator Permissions',
      description: 'Permissions for server administrators',
      category: 'administration',
      permissions: [
        'read_messages',
        'send_messages',
        'embed_links',
        'attach_files',
        'add_reactions',
        'use_external_emojis',
        'connect_voice',
        'speak_voice',
        'manage_messages',
        'kick_members',
        'mute_members',
        'deafen_members',
        'move_members',
        'manage_nicknames',
        'manage_server',
        'manage_roles',
        'manage_channels',
        'manage_webhooks',
        'manage_emojis',
        'view_audit_log'
      ],
      restrictions: [],
      priority: 3
    });

    // Game master permissions template
    this.addTemplate('gamemaster_permissions', {
      name: 'Game Master Permissions',
      description: 'Permissions for game masters and event organizers',
      category: 'games',
      permissions: [
        'read_messages',
        'send_messages',
        'embed_links',
        'attach_files',
        'add_reactions',
        'use_external_emojis',
        'connect_voice',
        'speak_voice',
        'manage_messages',
        'move_members',
        'create_events',
        'manage_events'
      ],
      restrictions: [
        {
          type: 'channel',
          channels: ['games', 'events'],
          action: 'allow'
        }
      ],
      priority: 2
    });

    // VIP permissions template
    this.addTemplate('vip_permissions', {
      name: 'VIP User Permissions',
      description: 'Enhanced permissions for VIP users',
      category: 'premium',
      permissions: [
        'read_messages',
        'send_messages',
        'embed_links',
        'attach_files',
        'add_reactions',
        'use_external_emojis',
        'connect_voice',
        'speak_voice',
        'priority_speaker',
        'stream',
        'use_voice_activity'
      ],
      restrictions: [],
      priority: 1
    });

    logger.debug('Setup default permission templates');
  }

  /**
   * Setup audit intervals
   */
  setupAuditIntervals() {
    // Clean up old audit logs
    setInterval(() => {
      this.cleanupOldAudits();
    }, 86400000); // Every day

    // Generate audit reports
    setInterval(() => {
      this.generateAuditReports();
    }, 604800000); // Every week
  }

  /**
   * Add permission template
   * @param {string} templateId - Template ID
   * @param {object} template - Template data
   */
  addTemplate(templateId, template) {
    try {
      const templateData = {
        id: templateId,
        name: template.name,
        description: template.description,
        category: template.category,
        permissions: template.permissions || [],
        restrictions: template.restrictions || [],
        priority: template.priority || 1,
        created: Date.now,
        active: true
      };

      this.templates.set(templateId, templateData);
      logger.info(`Added permission template: ${templateId}`);

    } catch (error) {
      logger.error('Error adding permission template:', error);
    }
  }

  /**
   * Create permission group
   * @param {string} serverId - Server ID
   * @param {object} group - Group data
   * @returns {object} Creation result
   */
  async createPermissionGroup(serverId, group) {
    try {
      const serverPermissions = this.permissions.get(serverId) || {
        serverId,
        groups: new Map(),
        overrides: new Map(),
        audit: {
          enabled: this.config.autoAudit,
          logs: []
        }
      };

      if (serverPermissions.groups.size >= this.config.maxGroupsPerServer) {
        return { success: false, error: 'Maximum groups reached' };
      }

      const groupId = `${serverId}_${group.name.toLowerCase().replace(/\s+/g, '_')}`;
      
      const permissionGroup = {
        id: groupId,
        name: group.name,
        description: group.description,
        permissions: group.permissions || [],
        restrictions: group.restrictions || [],
        inheritance: group.inheritance || [],
        priority: group.priority || 1,
        members: new Set(),
        roles: new Set(),
        created: Date.now,
        createdBy: group.createdBy,
        active: true
      };

      serverPermissions.groups.set(groupId, permissionGroup);
      this.permissions.set(serverId, serverPermissions);

      // Log creation
      if (this.config.autoAudit) {
        await this.logAuditEvent(serverId, {
          type: 'group_created',
          groupId,
          groupName: group.name,
          userId: group.createdBy,
          timestamp: Date.now
        });
      }

      await this.savePermissions(serverId, serverPermissions);
      logger.info(`Created permission group: ${groupId} for server ${serverId}`);
      return { success: true, groupId };

    } catch (error) {
      logger.error('Error creating permission group:', error);
      return { success: false, error: 'Failed to create permission group' };
    }
  }

  /**
   * Check user permission
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} permission - Permission to check
   * @param {string} context - Context (channel, category, etc.)
   * @returns {object} Permission check result
   */
  async checkPermission(serverId, userId, permission, context = null) {
    try {
      const serverPermissions = this.permissions.get(serverId);
      if (!serverPermissions) {
        return { allowed: false, reason: 'No permission configuration found' };
      }

      // Get user's groups and roles
      const userGroups = this.getUserGroups(serverId, userId);
      const userRoles = this.getUserRoles(serverId, userId);

      // Check direct overrides first
      const overrideResult = this.checkOverride(serverId, userId, permission, context);
      if (overrideResult !== null) {
        return overrideResult;
      }

      // Check group permissions
      for (const groupId of userGroups) {
        const group = serverPermissions.groups.get(groupId);
        if (!group || !group.active) continue;

        const groupResult = this.checkGroupPermission(group, permission, context);
        if (groupResult.allowed) {
          return { allowed: true, source: 'group', groupId: group.id };
        }
      }

      // Check role-based permissions (fallback to Discord roles)
      const roleResult = await this.checkRolePermissions(serverId, userRoles, permission, context);
      if (roleResult.allowed) {
        return roleResult;
      }

      // Default deny
      return { allowed: false, reason: 'Permission not granted' };

    } catch (error) {
      logger.error('Error checking permission:', error);
      return { allowed: false, reason: 'Permission check failed' };
    }
  }

  /**
   * Check group permission
   * @param {object} group - Permission group
   * @param {string} permission - Permission to check
   * @param {string} context - Permission context
   * @returns {object} Permission check result
   */
  checkGroupPermission(group, permission, context) {
    try {
      // Check if permission is directly granted
      if (group.permissions.includes(permission)) {
        // Check restrictions
        const restrictionResult = this.checkRestrictions(group.restrictions, context);
        if (restrictionResult.allowed) {
          return { allowed: true, source: 'group_direct' };
        } else {
          return { allowed: false, reason: restrictionResult.reason };
        }
      }

      // Check inherited permissions
      for (const inheritedGroupId of group.inheritance) {
        const inheritedGroup = this.groups.get(inheritedGroupId);
        if (inheritedGroup) {
          const inheritedResult = this.checkGroupPermission(inheritedGroup, permission, context);
          if (inheritedResult.allowed) {
            return { allowed: true, source: 'group_inheritance', inheritedFrom: inheritedGroupId };
          }
        }
      }

      return { allowed: false };

    } catch (error) {
      logger.error('Error checking group permission:', error);
      return { allowed: false };
    }
  }

  /**
   * Check restrictions
   * @param {Array} restrictions - Restriction rules
   * @param {string} context - Permission context
   * @returns {object} Restriction check result
   */
  checkRestrictions(restrictions, context) {
    try {
      for (const restriction of restrictions) {
        switch (restriction.type) {
          case 'channel':
            if (restriction.channels && restriction.channels.includes(context)) {
              return restriction.action === 'allow' ? 
                { allowed: true } : 
                { allowed: false, reason: 'Channel restricted' };
            }
            break;
          case 'category':
            if (restriction.categories && restriction.categories.includes(context)) {
              return restriction.action === 'allow' ? 
                { allowed: true } : 
                { allowed: false, reason: 'Category restricted' };
            }
            break;
          case 'time':
            const now = new Date();
            const currentTime = now.getHours() * 60 + now.getMinutes();
            if (restriction.startTime && restriction.endTime) {
              if (currentTime >= restriction.startTime && currentTime <= restriction.endTime) {
                return restriction.action === 'allow' ? 
                  { allowed: true } : 
                  { allowed: false, reason: 'Time restricted' };
              }
            }
            break;
        }
      }

      return { allowed: true };

    } catch (error) {
      logger.error('Error checking restrictions:', error);
      return { allowed: false, reason: 'Restriction check failed' };
    }
  }

  /**
   * Check role permissions
   * @param {string} serverId - Server ID
   * @param {Array} userRoles - User's Discord roles
   * @param {string} permission - Permission to check
   * @param {string} context - Permission context
   * @returns {object} Permission check result
   */
  async checkRolePermissions(serverId, userRoles, permission, context) {
    try {
      // This would integrate with Discord's role system
      // For now, we'll simulate with basic role checking
      
      if (userRoles.includes('admin')) {
        return { allowed: true, source: 'role_admin' };
      }

      if (userRoles.includes('moderator') && this.isModeratorPermission(permission)) {
        return { allowed: true, source: 'role_moderator' };
      }

      if (this.isBasicPermission(permission)) {
        return { allowed: true, source: 'role_basic' };
      }

      return { allowed: false };

    } catch (error) {
      logger.error('Error checking role permissions:', error);
      return { allowed: false };
    }
  }

  /**
   * Check override
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} permission - Permission to check
   * @param {string} context - Permission context
   * @returns {object|null} Override result or null
   */
  checkOverride(serverId, userId, permission, context) {
    try {
      const serverPermissions = this.permissions.get(serverId);
      if (!serverPermissions) return null;

      const userOverrides = serverPermissions.overrides.get(userId);
      if (!userOverrides) return null;

      const override = userOverrides.find(o => 
        o.permission === permission && 
        this.matchesContext(o.context, context)
      );

      if (override) {
        return { 
          allowed: override.allowed, 
          source: 'override',
          reason: override.reason 
        };
      }

      return null;

    } catch (error) {
      logger.error('Error checking override:', error);
      return null;
    }
  }

  /**
   * Matches context
   * @param {string} overrideContext - Override context
   * @param {string} currentContext - Current context
   * @returns {boolean} Context matches
   */
  matchesContext(overrideContext, currentContext) {
    if (!overrideContext) return true;
    if (!currentContext) return false;
    return overrideContext === currentContext;
  }

  /**
   * Check if permission is moderator level
   * @param {string} permission - Permission name
   * @returns {boolean} Is moderator permission
   */
  isModeratorPermission(permission) {
    const moderatorPermissions = [
      'manage_messages',
      'kick_members',
      'mute_members',
      'deafen_members',
      'move_members',
      'manage_nicknames'
    ];
    return moderatorPermissions.includes(permission);
  }

  /**
   * Check if permission is basic level
   * @param {string} permission - Permission name
   * @returns {boolean} Is basic permission
   */
  isBasicPermission(permission) {
    const basicPermissions = [
      'read_messages',
      'send_messages',
      'embed_links',
      'attach_files',
      'add_reactions',
      'use_external_emojis',
      'connect_voice',
      'speak_voice'
    ];
    return basicPermissions.includes(permission);
  }

  /**
   * Add user to permission group
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} groupId - Group ID
   * @param {string} addedBy - Who added the user
   * @returns {object} Addition result
   */
  async addUserToGroup(serverId, userId, groupId, addedBy) {
    try {
      const serverPermissions = this.permissions.get(serverId);
      if (!serverPermissions) {
        return { success: false, error: 'Server not found' };
      }

      const group = serverPermissions.groups.get(groupId);
      if (!group) {
        return { success: false, error: 'Group not found' };
      }

      if (group.members.has(userId)) {
        return { success: false, error: 'User already in group' };
      }

      group.members.add(userId);
      
      // Log addition
      if (this.config.autoAudit) {
        await this.logAuditEvent(serverId, {
          type: 'user_added_to_group',
          groupId,
          groupName: group.name,
          userId,
          addedBy,
          timestamp: Date.now
        });
      }

      await this.savePermissions(serverId, serverPermissions);
      logger.info(`Added user ${userId} to group ${groupId} in server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error adding user to group:', error);
      return { success: false, error: 'Failed to add user to group' };
    }
  }

  /**
   * Remove user from permission group
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {string} groupId - Group ID
   * @param {string} removedBy - Who removed the user
   * @returns {object} Removal result
   */
  async removeUserFromGroup(serverId, userId, groupId, removedBy) {
    try {
      const serverPermissions = this.permissions.get(serverId);
      if (!serverPermissions) {
        return { success: false, error: 'Server not found' };
      }

      const group = serverPermissions.groups.get(groupId);
      if (!group) {
        return { success: false, error: 'Group not found' };
      }

      if (!group.members.has(userId)) {
        return { success: false, error: 'User not in group' };
      }

      group.members.delete(userId);
      
      // Log removal
      if (this.config.autoAudit) {
        await this.logAuditEvent(serverId, {
          type: 'user_removed_from_group',
          groupId,
          groupName: group.name,
          userId,
          removedBy,
          timestamp: Date.now
        });
      }

      await this.savePermissions(serverId, serverPermissions);
      logger.info(`Removed user ${userId} from group ${groupId} in server ${serverId}`);
      return { success: true };

    } catch (error) {
      logger.error('Error removing user from group:', error);
      return { success: false, error: 'Failed to remove user from group' };
    }
  }

  /**
   * Create permission override
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @param {object} override - Override data
   * @returns {object} Creation result
   */
  async createPermissionOverride(serverId, userId, override) {
    try {
      const serverPermissions = this.permissions.get(serverId);
      if (!serverPermissions) {
        return { success: false, error: 'Server not found' };
      }

      if (!serverPermissions.overrides.has(userId)) {
        serverPermissions.overrides.set(userId, []);
      }

      const userOverrides = serverPermissions.overrides.get(userId);
      
      const overrideData = {
        id: `override_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        permission: override.permission,
        allowed: override.allowed,
        context: override.context || null,
        reason: override.reason || 'Manual override',
        createdBy: override.createdBy,
        createdAt: Date.now,
        expiresAt: override.duration ? Date.now + override.duration : null
      };

      userOverrides.push(overrideData);
      
      // Log override creation
      if (this.config.autoAudit) {
        await this.logAuditEvent(serverId, {
          type: 'override_created',
          overrideId: overrideData.id,
          userId,
          permission: override.permission,
          allowed: override.allowed,
          createdBy: override.createdBy,
          timestamp: Date.now
        });
      }

      await this.savePermissions(serverId, serverPermissions);
      logger.info(`Created permission override ${overrideData.id} for user ${userId} in server ${serverId}`);
      return { success: true, overrideId: overrideData.id };

    } catch (error) {
      logger.error('Error creating permission override:', error);
      return { success: false, error: 'Failed to create override' };
    }
  }

  /**
   * Get user groups
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @returns {Array} User's group IDs
   */
  getUserGroups(serverId, userId) {
    const serverPermissions = this.permissions.get(serverId);
    if (!serverPermissions) return [];

    const userGroups = [];
    for (const [groupId, group] of serverPermissions.groups.entries()) {
      if (group.members.has(userId) || group.roles.has(userId)) {
        userGroups.push(groupId);
      }
    }

    return userGroups;
  }

  /**
   * Get user roles
   * @param {string} serverId - Server ID
   * @param {string} userId - User ID
   * @returns {Array} User's role IDs
   */
  getUserRoles(serverId, userId) {
    // This would get actual Discord roles
    // For now, return simulated roles
    return ['basic'];
  }

  /**
   * Log audit event
   * @param {string} serverId - Server ID
   * @param {object} event - Audit event
   */
  async logAuditEvent(serverId, event) {
    try {
      const serverAudits = this.audits.get(serverId) || {
        serverId,
        events: []
      };

      serverAudits.events.push({
        ...event,
        id: `audit_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`,
        timestamp: Date.now
      });

      this.audits.set(serverId, serverAudits);
      await this.saveAudits(serverId, serverAudits);

    } catch (error) {
      logger.error('Error logging audit event:', error);
    }
  }

  /**
   * Clean up old audit logs
   */
  async cleanupOldAudits() {
    try {
      const cutoffTime = Date.now() - this.config.auditRetention;
      let cleaned = 0;

      for (const [serverId, audits] of this.audits.entries()) {
        const originalLength = audits.events.length;
        audits.events = audits.events.filter(event => event.timestamp > cutoffTime);
        cleaned += originalLength - audits.events.length;

        if (audits.events.length !== originalLength) {
          await this.saveAudits(serverId, audits);
        }
      }

      if (cleaned > 0) {
        logger.info(`Cleaned up ${cleaned} old audit log entries`);
      }

    } catch (error) {
      logger.error('Error cleaning up old audit logs:', error);
    }
  }

  /**
   * Generate audit reports
   */
  async generateAuditReports() {
    try {
      for (const [serverId, audits] of this.audits.entries()) {
        const report = {
          serverId,
          period: 'weekly',
          generated: Date.now,
          summary: this.generateAuditSummary(audits.events),
          events: audits.events.slice(-100) // Last 100 events
        };

        // This would send the report to server admins
        logger.info(`Generated audit report for server ${serverId}: ${JSON.stringify(report.summary)}`);
      }

    } catch (error) {
      logger.error('Error generating audit reports:', error);
    }
  }

  /**
   * Generate audit summary
   * @param {Array} events - Audit events
   * @returns {object} Audit summary
   */
  generateAuditSummary(events) {
    const summary = {
      totalEvents: events.length,
      eventsByType: {},
      topUsers: {},
      recentActivity: events.slice(-10).map(e => ({
        type: e.type,
        timestamp: e.timestamp,
        userId: e.userId
      }))
    };

    for (const event of events) {
      summary.eventsByType[event.type] = (summary.eventsByType[event.type] || 0) + 1;
      
      if (event.userId) {
        summary.topUsers[event.userId] = (summary.topUsers[event.userId] || 0) + 1;
      }
    }

    return summary;
  }

  /**
   * Get server permissions
   * @param {string} serverId - Server ID
   * @returns {object|null} Server permissions
   */
  getServerPermissions(serverId) {
    return this.permissions.get(serverId) || null;
  }

  /**
   * Get permission templates
   * @param {string} category - Template category (optional)
   * @returns {Array} Permission templates
   */
  getTemplates(category = null) {
    let templates = Array.from(this.templates.values());
    
    if (category) {
      templates = templates.filter(t => t.category === category);
    }

    return templates;
  }

  /**
   * Save permissions
   */
  async savePermissions(serverId, permissions) {
    try {
      const jsonStore = getService('jsonStore');
      const allPermissions = await jsonStore.read('permission_manager_permissions', {});
      
      // Convert Maps to objects for storage
      const permissionsObject = {
        serverId,
        groups: Object.fromEntries(permissions.groups),
        overrides: Object.fromEntries(permissions.overrides),
        audit: permissions.audit
      };
      
      allPermissions[serverId] = permissionsObject;
      await jsonStore.write('permission_manager_permissions', allPermissions);
    } catch (error) {
      logger.error('Error saving permissions:', error);
    }
  }

  /**
   * Save audits
   */
  async saveAudits(serverId, audits) {
    try {
      const jsonStore = getService('jsonStore');
      const allAudits = await jsonStore.read('permission_audits', {});
      
      allAudits[serverId] = audits;
      await jsonStore.write('permission_audits', allAudits);
    } catch (error) {
      logger.error('Error saving audits:', error);
    }
  }

  /**
   * Get permission manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalGroups = Array.from(this.permissions.values())
      .reduce((sum, perms) => sum + perms.groups.size, 0);

    const totalOverrides = Array.from(this.permissions.values())
      .reduce((sum, perms) => sum + perms.overrides.size, 0);

    const totalAuditEvents = Array.from(this.audits.values())
      .reduce((sum, audits) => sum + audits.events.length, 0);

    return {
      totalServers: this.permissions.size,
      totalGroups,
      totalOverrides,
      totalAuditEvents,
      totalTemplates: this.templates.size,
      activeGroups: Array.from(this.permissions.values())
        .reduce((sum, perms) => sum + Array.from(perms.groups.values()).filter(g => g.active).length, 0),
      config: this.config
    };
  }
}

module.exports = { PermissionManager };
