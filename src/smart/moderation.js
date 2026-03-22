/**
 * =============================================================================
 *  Smart Moderation
 *  Intelligent spam detection, anti-raid, and pattern-based moderation
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class SmartModeration {
  constructor() {
    this.patterns = new Map(); // patternId -> pattern data
    this.violations = new Map(); // userId -> violation data
    this.raidDetection = new Map(); // serverId -> raid data
    this.spamFilters = new Map(); // filterId -> filter data
    this.config = {
      enabled: true,
      autoAction: true,
      strictMode: false,
      violationThreshold: 3,
      raidThreshold: 5,
      spamThreshold: 10,
      timeWindow: 60000 // 1 minute
    };
  }

  async initialize() {
    await this.loadConfiguration();
    await this.loadPatterns();
    await this.loadViolations();
    await this.setupDefaultPatterns();
    this.setupIntervals();
    logger.info('Smart moderation initialized');
  }

  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('smart_moderation_config', {
        enabled: true,
        autoAction: true,
        strictMode: false,
        violationThreshold: 3,
        raidThreshold: 5,
        spamThreshold: 10,
        timeWindow: 60000
      });
      this.config = { ...this.config, ...config };
    } catch (error) {
      logger.error('Error loading config:', error);
    }
  }

  async loadPatterns() {
    try {
      const jsonStore = getService('jsonStore');
      const patterns = await jsonStore.read('moderation_patterns', {});
      for (const [patternId, patternData] of Object.entries(patterns)) {
        this.patterns.set(patternId, patternData);
      }
    } catch (error) {
      logger.error('Error loading patterns:', error);
    }
  }

  async loadViolations() {
    try {
      const jsonStore = getService('jsonStore');
      const violations = await jsonStore.read('moderation_violations', {});
      for (const [userId, violationData] of Object.entries(violations)) {
        this.violations.set(userId, violationData);
      }
    } catch (error) {
      logger.error('Error loading violations:', error);
    }
  }

  setupDefaultPatterns() {
    // Spam patterns
    this.addPattern('spam_caps', {
      name: 'Excessive Caps',
      type: 'spam',
      pattern: /^[A-Z\s]{20,}$/,
      severity: 'low',
      action: 'warn',
      points: 1
    });

    this.addPattern('spam_repeat', {
      name: 'Repeated Messages',
      type: 'spam',
      pattern: /^(.+)\1{2,}$/,
      severity: 'medium',
      action: 'mute',
      points: 2
    });

    // Inappropriate content patterns
    this.addPattern('inappropriate_words', {
      name: 'Inappropriate Language',
      type: 'content',
      pattern: /\b(bad|word|list)\b/gi,
      severity: 'high',
      action: 'kick',
      points: 3
    });

    // Raid patterns
    this.addPattern('raid_join_spam', {
      name: 'Mass Join Raid',
      type: 'raid',
      pattern: 'join_rate',
      threshold: 10,
      timeWindow: 30000,
      severity: 'critical',
      action: 'lockdown',
      points: 5
    });

    logger.debug('Setup default moderation patterns');
  }

  addPattern(patternId, pattern) {
    try {
      const patternData = {
        id: patternId,
        name: pattern.name,
        type: pattern.type,
        pattern: pattern.pattern,
        threshold: pattern.threshold,
        timeWindow: pattern.timeWindow,
        severity: pattern.severity,
        action: pattern.action,
        points: pattern.points || 1,
        created: Date.now,
        active: true
      };
      this.patterns.set(patternId, patternData);
    } catch (error) {
      logger.error('Error adding pattern:', error);
    }
  }

  async analyzeMessage(message) {
    try {
      const violations = [];
      
      for (const [patternId, pattern] of this.patterns.entries()) {
        if (!pattern.active) continue;
        
        const result = this.checkPattern(message, pattern);
        if (result.detected) {
          violations.push({
            patternId,
            pattern,
            result,
            timestamp: Date.now
          });
        }
      }

      if (violations.length > 0) {
        await this.handleViolations(message.author.id, violations);
        return { detected: true, violations };
      }

      return { detected: false };
    } catch (error) {
      logger.error('Error analyzing message:', error);
      return { detected: false };
    }
  }

  checkPattern(message, pattern) {
    try {
      switch (pattern.type) {
        case 'spam':
          return this.checkSpamPattern(message, pattern);
        case 'content':
          return this.checkContentPattern(message, pattern);
        case 'raid':
          return this.checkRaidPattern(message, pattern);
        default:
          return { detected: false };
      }
    } catch (error) {
      logger.error('Error checking pattern:', error);
      return { detected: false };
    }
  }

  checkSpamPattern(message, pattern) {
    const content = message.content;
    const detected = pattern.pattern.test(content);
    
    return { detected, matched: content };
  }

  checkContentPattern(message, pattern) {
    const content = message.content;
    const matches = content.match(pattern.pattern);
    const detected = matches && matches.length > 0;
    
    return { detected, matched: matches };
  }

  checkRaidPattern(message, pattern) {
    // This would check join rates, message patterns, etc.
    return { detected: false };
  }

  async handleViolations(userId, violations) {
    try {
      const userViolations = this.violations.get(userId) || {
        userId,
        violations: [],
        points: 0,
        lastViolation: null
      };

      let totalPoints = userViolations.points;

      for (const violation of violations) {
        userViolations.violations.push(violation);
        totalPoints += violation.pattern.points;
      }

      userViolations.points = totalPoints;
      userViolations.lastViolation = Date.now;

      this.violations.set(userId, userViolations);

      if (totalPoints >= this.config.violationThreshold) {
        await this.takeAction(userId, violations);
      }

    } catch (error) {
      logger.error('Error handling violations:', error);
    }
  }

  async takeAction(userId, violations) {
    try {
      if (!this.config.autoAction) return;

      const highestSeverity = violations.reduce((highest, v) => {
        const severityOrder = { low: 1, medium: 2, high: 3, critical: 4 };
        return severityOrder[v.pattern.severity] > severityOrder[highest.pattern.severity] ? v : highest;
      }, violations[0]);

      logger.info(`Taking action ${highestSeverity.pattern.action} against user ${userId}`);
      
      // This would execute the actual moderation action
      // (kick, ban, mute, etc.) based on the action type

    } catch (error) {
      logger.error('Error taking action:', error);
    }
  }

  setupIntervals() {
    setInterval(() => {
      this.cleanupOldViolations();
    }, 3600000); // Every hour
  }

  cleanupOldViolations() {
    try {
      const cutoffTime = Date.now() - (24 * 60 * 60 * 1000); // 24 hours
      let cleaned = 0;

      for (const [userId, violations] of this.violations.entries()) {
        violations.violations = violations.violations.filter(v => v.timestamp > cutoffTime);
        
        if (violations.violations.length === 0) {
          this.violations.delete(userId);
          cleaned++;
        }
      }

      if (cleaned > 0) {
        logger.debug(`Cleaned up ${cleaned} old violation records`);
      }
    } catch (error) {
      logger.error('Error cleaning up violations:', error);
    }
  }

  getStatistics() {
    return {
      totalPatterns: this.patterns.size,
      totalViolations: this.violations.size,
      activePatterns: Array.from(this.patterns.values()).filter(p => p.active).length,
      config: this.config
    };
  }
}

module.exports = { SmartModeration };
