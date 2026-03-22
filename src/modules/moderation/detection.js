/**
 * =============================================================================
 *  Content Detection Service
 *  Analyzes messages for inappropriate content using multiple detection methods
 * =============================================================================
 */

"use strict";

const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { MODERATION } = require('../../shared/constants');

class DetectionService {
  constructor() {
    this.detectionMethods = new Map();
    this.confidenceThreshold = 0.7;
    this.cache = getService('cache');
    this.customWords = new Set();
    this.patterns = new Map();
  }

  /**
   * Initialize detection service
   */
  async initialize() {
    try {
      // Register detection methods
      this.registerDetectionMethod('offensive_words', this.detectOffensiveWords.bind(this));
      this.registerDetectionMethod('spam_patterns', this.detectSpamPatterns.bind(this));
      this.registerDetectionMethod('invite_links', this.detectInviteLinks.bind(this));
      this.registerDetectionMethod('mass_mentions', this.detectMassMentions.bind(this));
      this.registerDetectionMethod('caps_spam', this.detectCapsSpam.bind(this));

      // Load custom words and patterns
      await this.loadCustomWords();
      await this.loadPatterns();

      logger.info('Detection service initialized');
    } catch (error) {
      logger.error('Failed to initialize detection service:', error);
      throw error;
    }
  }

  /**
   * Register a detection method
   * @param {string} name - Method name
   * @param {Function} method - Detection method function
   */
  registerDetectionMethod(name, method) {
    this.detectionMethods.set(name, method);
    logger.debug(`Registered detection method: ${name}`);
  }

  /**
   * Analyze message for inappropriate content
   * @param {Message} message - Discord message
   * @returns {object} Detection result
   */
  async analyzeMessage(message) {
    try {
      const content = message.content.toLowerCase();
      const cacheKey = `detection_${message.id}`;

      // Check cache first
      const cached = this.cache.get(cacheKey);
      if (cached) {
        return cached;
      }

      const results = [];

      // Run all detection methods
      for (const [name, method] of this.detectionMethods) {
        try {
          const result = await method(message, content);
          if (result.detected) {
            results.push({
              method: name,
              ...result
            });
          }
        } catch (error) {
          logger.error(`Error in detection method ${name}:`, error);
        }
      }

      // Calculate overall confidence
      const overallResult = this.calculateOverallResult(results);

      // Cache result
      this.cache.set(cacheKey, overallResult, 300000); // 5 minutes

      logger.debug(`Detection analysis for message ${message.id}: ${overallResult.detected ? 'DETECTED' : 'CLEAN'}`);

      return overallResult;

    } catch (error) {
      logger.error('Error analyzing message:', error);
      return { detected: false, confidence: 0, type: 'error' };
    }
  }

  /**
   * Calculate overall detection result
   * @param {Array} results - Array of detection results
   * @returns {object} Overall result
   */
  calculateOverallResult(results) {
    if (results.length === 0) {
      return { detected: false, confidence: 0, type: 'none' };
    }

    // Find the highest confidence result
    const highestConfidence = results.reduce((prev, current) => 
      current.confidence > prev.confidence ? current : prev
    );

    // Calculate average confidence
    const avgConfidence = results.reduce((sum, result) => sum + result.confidence, 0) / results.length;

    return {
      detected: avgConfidence >= this.confidenceThreshold,
      confidence: avgConfidence,
      type: highestConfidence.type,
      methods: results.map(r => r.method),
      details: highestConfidence
    };
  }

  /**
   * Detect offensive words
   * @param {Message} message - Discord message
   * @param {string} content - Message content (lowercase)
   * @returns {object} Detection result
   */
  detectOffensiveWords(message, content) {
    const offensiveWords = this.getOffensiveWords();
    const foundWords = [];

    // Check for exact matches
    for (const word of offensiveWords) {
      if (content.includes(word)) {
        foundWords.push(word);
      }
    }

    // Check for obfuscated words
    const obfuscatedWords = this.detectObfuscatedWords(content, offensiveWords);
    foundWords.push(...obfuscatedWords);

    if (foundWords.length > 0) {
      return {
        detected: true,
        confidence: Math.min(0.9, 0.5 + (foundWords.length * 0.1)),
        type: 'offensive_language',
        reason: `Offensive words detected: ${foundWords.join(', ')}`,
        words: foundWords
      };
    }

    return { detected: false, confidence: 0 };
  }

  /**
   * Detect obfuscated offensive words
   * @param {string} content - Message content
   * @param {Set} offensiveWords - Set of offensive words
   * @returns {Array} Array of detected words
   */
  detectObfuscatedWords(content, offensiveWords) {
    const found = [];
    
    // Remove common obfuscation patterns
    const normalized = content
      .replace(/[^a-zA-Z0-9\s]/g, '') // Remove special characters
      .replace(/\s+/g, '') // Remove spaces
      .toLowerCase();

    for (const word of offensiveWords) {
      if (normalized.includes(word.replace(/[^a-zA-Z0-9]/g, ''))) {
        found.push(word);
      }
    }

    return found;
  }

  /**
   * Detect spam patterns
   * @param {Message} message - Discord message
   * @param {string} content - Message content
   * @returns {object} Detection result
   */
  detectSpamPatterns(message, content) {
    const patterns = this.patterns.get('spam') || [];
    
    for (const pattern of patterns) {
      if (pattern.regex.test(content)) {
        return {
          detected: true,
          confidence: pattern.confidence || 0.7,
          type: 'spam',
          reason: pattern.reason || 'Spam pattern detected',
          pattern: pattern.name
        };
      }
    }

    return { detected: false, confidence: 0 };
  }

  /**
   * Detect invite links
   * @param {Message} message - Discord message
   * @param {string} content - Message content
   * @returns {object} Detection result
   */
  detectInviteLinks(message, content) {
    const inviteRegex = /discord\.gg\/[a-zA-Z0-9]+/gi;
    const invites = content.match(inviteRegex);

    if (invites && invites.length > 0) {
      return {
        detected: true,
        confidence: 0.8,
        type: 'invite_link',
        reason: `Discord invite links detected: ${invites.join(', ')}`,
        invites
      };
    }

    return { detected: false, confidence: 0 };
  }

  /**
   * Detect mass mentions
   * @param {Message} message - Discord message
   * @param {string} content - Message content
   * @returns {object} Detection result
   */
  detectMassMentions(message, content) {
    const userMentions = message.mentions.users.size - (message.mentions.has(message.author) ? 1 : 0);
    const roleMentions = message.mentions.roles.size;
    const everyoneMention = content.includes('@everyone') || content.includes('@here');

    let confidence = 0;
    let reason = '';

    if (userMentions >= 5) {
      confidence += 0.3;
      reason += `Mass user mentions (${userMentions}), `;
    }

    if (roleMentions >= 3) {
      confidence += 0.3;
      reason += `Mass role mentions (${roleMentions}), `;
    }

    if (everyoneMention) {
      confidence += 0.2;
      reason += 'Everyone/here mention, ';
    }

    if (confidence > 0) {
      return {
        detected: confidence >= 0.5,
        confidence,
        type: 'mass_mentions',
        reason: reason.slice(0, -2), // Remove trailing comma and space
        userMentions,
        roleMentions,
        everyoneMention
      };
    }

    return { detected: false, confidence: 0 };
  }

  /**
   * Detect excessive caps
   * @param {Message} message - Discord message
   * @param {string} content - Message content
   * @returns {object} Detection result
   */
  detectCapsSpam(message, content) {
    if (content.length < 10) {
      return { detected: false, confidence: 0 };
    }

    const uppercaseCount = (content.match(/[A-Z]/g) || []).length;
    const totalChars = content.replace(/\s/g, '').length;
    const capsRatio = uppercaseCount / totalChars;

    if (capsRatio > 0.7 && uppercaseCount > 5) {
      return {
        detected: true,
        confidence: Math.min(0.8, capsRatio),
        type: 'caps_spam',
        reason: `Excessive capital letters (${Math.round(capsRatio * 100)}%)`,
        capsRatio
      };
    }

    return { detected: false, confidence: 0 };
  }

  /**
   * Get offensive words list
   * @returns {Set} Set of offensive words
   */
  getOffensiveWords() {
    // Combine default words with custom words
    const defaultWords = new Set([
      // Add default offensive words here
      // This would typically be loaded from a secure source
    ]);

    return new Set([...defaultWords, ...this.customWords]);
  }

  /**
   * Load custom words
   */
  async loadCustomWords() {
    try {
      const jsonStore = getService('jsonStore');
      const customWordsData = await jsonStore.read('custom_offensive_words', { words: [] });
      
      this.customWords = new Set(customWordsData.words.map(word => word.toLowerCase()));
      logger.debug(`Loaded ${this.customWords.size} custom offensive words`);
    } catch (error) {
      logger.error('Error loading custom words:', error);
    }
  }

  /**
   * Load detection patterns
   */
  async loadPatterns() {
    try {
      const jsonStore = getService('jsonStore');
      const patternsData = await jsonStore.read('detection_patterns', { patterns: {} });
      
      this.patterns = new Map(Object.entries(patternsData.patterns));
      logger.debug(`Loaded ${this.patterns.size} detection pattern categories`);
    } catch (error) {
      logger.error('Error loading detection patterns:', error);
    }
  }

  /**
   * Add custom offensive word
   * @param {string} word - Word to add
   */
  async addCustomWord(word) {
    try {
      const normalizedWord = word.toLowerCase();
      this.customWords.add(normalizedWord);

      // Save to database
      const jsonStore = getService('jsonStore');
      const customWordsData = await jsonStore.read('custom_offensive_words', { words: [] });
      customWordsData.words.push(normalizedWord);
      await jsonStore.write('custom_offensive_words', customWordsData);

      logger.info(`Added custom offensive word: ${word}`);
    } catch (error) {
      logger.error('Error adding custom word:', error);
    }
  }

  /**
   * Remove custom offensive word
   * @param {string} word - Word to remove
   */
  async removeCustomWord(word) {
    try {
      const normalizedWord = word.toLowerCase();
      this.customWords.delete(normalizedWord);

      // Save to database
      const jsonStore = getService('jsonStore');
      const customWordsData = await jsonStore.read('custom_offensive_words', { words: [] });
      customWordsData.words = customWordsData.words.filter(w => w !== normalizedWord);
      await jsonStore.write('custom_offensive_words', customWordsData);

      logger.info(`Removed custom offensive word: ${word}`);
    } catch (error) {
      logger.error('Error removing custom word:', error);
    }
  }

  /**
   * Set confidence threshold
   * @param {number} threshold - Confidence threshold (0-1)
   */
  setConfidenceThreshold(threshold) {
    this.confidenceThreshold = Math.max(0, Math.min(1, threshold));
    logger.info(`Detection confidence threshold set to: ${this.confidenceThreshold}`);
  }

  /**
   * Get detection statistics
   * @returns {object} Statistics
   */
  getStatistics() {
    return {
      detectionMethods: this.detectionMethods.size,
      customWords: this.customWords.size,
      patterns: this.patterns.size,
      confidenceThreshold: this.confidenceThreshold
    };
  }
}

module.exports = { DetectionService };
