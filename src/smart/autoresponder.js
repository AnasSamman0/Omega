/**
 * =============================================================================
 *  Auto Responder
 *  Context-aware auto-responses using keyword patterns and rule-based logic
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class AutoResponder {
  constructor() {
    this.responses = new Map(); // responseId -> response data
    this.triggers = new Map(); // keyword -> response IDs
    this.context = new Map(); // channelId -> context data
    this.learning = new Map(); // pattern -> usage statistics
    this.config = {
      enabled: true,
      cooldown: 5000, // 5 seconds
      maxResponses: 5,
      learningEnabled: true,
      contextWindow: 300000 // 5 minutes
    };
  }

  async initialize() {
    await this.loadConfiguration();
    await this.loadResponses();
    await this.loadLearning();
    this.setupDefaultResponses();
    this.setupIntervals();
    logger.info('Auto responder initialized');
  }

  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('autoresponder_config', {
        enabled: true,
        cooldown: 5000,
        maxResponses: 5,
        learningEnabled: true,
        contextWindow: 300000
      });
      this.config = { ...this.config, ...config };
    } catch (error) {
      logger.error('Error loading config:', error);
    }
  }

  async loadResponses() {
    try {
      const jsonStore = getService('jsonStore');
      const responses = await jsonStore.read('autoresponder_responses', {});
      for (const [responseId, responseData] of Object.entries(responses)) {
        this.responses.set(responseId, responseData);
      }
    } catch (error) {
      logger.error('Error loading responses:', error);
    }
  }

  async loadLearning() {
    try {
      const jsonStore = getService('jsonStore');
      const learning = await jsonStore.read('autoresponder_learning', {});
      for (const [pattern, learningData] of Object.entries(learning)) {
        this.learning.set(pattern, learningData);
      }
    } catch (error) {
      logger.error('Error loading learning:', error);
    }
  }

  setupDefaultResponses() {
    // Greeting responses
    this.addResponse('greeting_hello', {
      name: 'Hello Greeting',
      triggers: ['hello', 'hi', 'hey', 'greetings'],
      responses: [
        'Hello there! 👋',
        'Hi! How can I help you today?',
        'Hey! Welcome to the server!',
        'Greetings! Nice to see you!'
      ],
      type: 'greeting',
      priority: 1,
      cooldown: 10000
    });

    this.addResponse('greeting_goodbye', {
      name: 'Goodbye Response',
      triggers: ['bye', 'goodbye', 'see ya', 'cya'],
      responses: [
        'Goodbye! See you later! 👋',
        'Take care! Come back soon!',
        'Bye! Have a great day!',
        'See you around! 🌟'
      ],
      type: 'greeting',
      priority: 1,
      cooldown: 10000
    });

    // Help responses
    this.addResponse('help_commands', {
      name: 'Help Commands',
      triggers: ['help', 'commands', 'how to'],
      responses: [
        'I can help you! Try `/help` to see all available commands.',
        'Need assistance? Use `/help` to see what I can do!',
        'Check out `/help` for a list of all commands!',
        'For help, type `/help` to see available options!'
      ],
      type: 'help',
      priority: 2,
      cooldown: 30000
    });

    // Game responses
    this.addResponse('game_start', {
      name: 'Game Start',
      triggers: ['play game', 'start game', 'game'],
      responses: [
        'Ready to play! 🎮 Try `/games` to see available mini-games!',
        'Let the games begin! Use `/games` to start playing!',
        'Game time! Check `/games` for fun activities!',
        'Want to play? Use `/games` to see what\'s available!'
      ],
      type: 'game',
      priority: 2,
      cooldown: 15000
    });

    // Economy responses
    this.addResponse('economy_balance', {
      name: 'Balance Check',
      triggers: ['balance', 'coins', 'money'],
      responses: [
        'Check your balance with `/balance`! 💰',
        'Want to see your coins? Use `/balance`!',
        'Your balance awaits! Type `/balance` to check!',
        'See your coin balance with `/balance`!'
      ],
      type: 'economy',
      priority: 2,
      cooldown: 10000
    });

    // Question responses
    this.addResponse('question_what', {
      name: 'What Questions',
      triggers: ['what is', 'what are', 'what do'],
      responses: [
        'That\'s a great question! Let me think about it...',
        'Interesting question! Here\'s what I think...',
        'Let me help you with that question!',
        'Good question! Here\'s my response...'
      ],
      type: 'question',
      priority: 1,
      cooldown: 20000
    });

    // Thanks responses
    this.addResponse('thanks_response', {
      name: 'Thanks Response',
      triggers: ['thanks', 'thank you', 'ty', 'thx'],
      responses: [
        'You\'re welcome! 😊',
        'Happy to help! 🌟',
        'Anytime! Let me know if you need anything else!',
        'My pleasure! Glad I could assist!'
      ],
      type: 'thanks',
      priority: 1,
      cooldown: 5000
    });

    // Fun responses
    this.addResponse('fun_fact', {
      name: 'Fun Fact',
      triggers: ['fun fact', 'did you know', 'interesting'],
      responses: [
        'Here\'s a fun fact: Did you know that octopuses have three hearts? 🐙',
        'Fun fact! Honey never spoils - archaeologists have found 3000-year-old honey that\'s still edible! 🍯',
        'Interesting fact! A group of flamingos is called a "flamboyance"! 🦩',
        'Did you know? Bananas are berries, but strawberries aren\'t! 🍌🍓'
      ],
      type: 'fun',
      priority: 1,
      cooldown: 60000
    });

    logger.debug('Setup default auto-responses');
  }

  addResponse(responseId, response) {
    try {
      const responseData = {
        id: responseId,
        name: response.name,
        triggers: response.triggers,
        responses: response.responses,
        type: response.type,
        priority: response.priority || 1,
        cooldown: response.cooldown || this.config.cooldown,
        usage: 0,
        lastUsed: null,
        created: Date.now,
        active: true
      };

      this.responses.set(responseId, responseData);

      // Map triggers to response
      for (const trigger of response.triggers) {
        if (!this.triggers.has(trigger)) {
          this.triggers.set(trigger, []);
        }
        this.triggers.get(trigger).push(responseId);
      }

    } catch (error) {
      logger.error('Error adding response:', error);
    }
  }

  async processMessage(message) {
    try {
      if (!this.config.enabled) return null;

      const channelId = message.channel.id;
      const userId = message.author.id;

      // Check cooldown
      if (this.isOnCooldown(channelId, userId)) {
        return null;
      }

      // Find matching responses
      const matches = this.findMatchingResponses(message.content);
      
      if (matches.length === 0) {
        return null;
      }

      // Select best response
      const selectedResponse = this.selectBestResponse(matches);
      
      if (!selectedResponse) {
        return null;
      }

      // Generate contextual response
      const responseText = this.generateResponse(selectedResponse, message);

      // Update statistics
      await this.updateResponseStats(selectedResponse.id);
      
      // Set cooldown
      this.setCooldown(channelId, userId);

      // Update context
      this.updateContext(channelId, message, selectedResponse);

      return {
        responseId: selectedResponse.id,
        text: responseText,
        type: selectedResponse.type,
        confidence: this.calculateConfidence(selectedResponse, message)
      };

    } catch (error) {
      logger.error('Error processing message:', error);
      return null;
    }
  }

  findMatchingResponses(content) {
    try {
      const matches = [];
      const normalizedContent = content.toLowerCase();

      for (const [trigger, responseIds] of this.triggers.entries()) {
        if (normalizedContent.includes(trigger.toLowerCase())) {
          for (const responseId of responseIds) {
            const response = this.responses.get(responseId);
            if (response && response.active) {
              matches.push({
                response,
                matchType: 'keyword',
                confidence: this.calculateKeywordConfidence(trigger, normalizedContent)
              });
            }
          }
        }
      }

      // Sort by priority and confidence
      matches.sort((a, b) => {
        if (a.response.priority !== b.response.priority) {
          return b.response.priority - a.response.priority;
        }
        return b.confidence - a.confidence;
      });

      return matches.slice(0, this.config.maxResponses);

    } catch (error) {
      logger.error('Error finding matches:', error);
      return [];
    }
  }

  calculateKeywordConfidence(trigger, content) {
    try {
      const triggerLength = trigger.length;
      const contentLength = content.length;
      const wordCount = content.split(' ').length;
      
      // Base confidence on trigger length relative to content
      let confidence = Math.min(triggerLength / contentLength * 10, 1.0);
      
      // Boost confidence for exact matches
      if (content.includes(trigger)) {
        confidence += 0.2;
      }
      
      // Boost confidence for shorter content (more likely to be a direct command)
      if (wordCount <= 5) {
        confidence += 0.1;
      }
      
      return Math.min(confidence, 1.0);

    } catch (error) {
      logger.error('Error calculating confidence:', error);
      return 0.5;
    }
  }

  selectBestResponse(matches) {
    try {
      if (matches.length === 0) return null;
      
      // Select the highest priority, highest confidence match
      return matches[0].response;

    } catch (error) {
      logger.error('Error selecting best response:', error);
      return null;
    }
  }

  generateResponse(response, message) {
    try {
      const responses = response.responses;
      const randomIndex = Math.floor(Math.random() * responses.length);
      let responseText = responses[randomIndex];

      // Add contextual elements
      responseText = this.addContextualElements(responseText, message, response);

      return responseText;

    } catch (error) {
      logger.error('Error generating response:', error);
      return 'I\'m here to help! 🌟';
    }
  }

  addContextualElements(responseText, message, response) {
    try {
      // Add user mention for personalization
      if (response.type === 'greeting' || response.type === 'thanks') {
        responseText = `${message.author.username}, ${responseText}`;
      }

      // Add emojis based on type
      const emojiMap = {
        greeting: '👋',
        help: '💡',
        game: '🎮',
        economy: '💰',
        fun: '✨',
        question: '🤔'
      };

      const emoji = emojiMap[response.type];
      if (emoji && !responseText.includes(emoji)) {
        responseText += ` ${emoji}`;
      }

      return responseText;

    } catch (error) {
      logger.error('Error adding contextual elements:', error);
      return responseText;
    }
  }

  calculateConfidence(response, message) {
    try {
      let confidence = 0.5; // Base confidence

      // Boost confidence based on message length
      const messageLength = message.content.length;
      if (messageLength < 50) {
        confidence += 0.2; // Short messages are more likely commands
      } else if (messageLength > 200) {
        confidence -= 0.1; // Long messages are less likely simple triggers
      }

      // Boost confidence based on response usage
      const usage = response.usage || 0;
      if (usage > 10) {
        confidence += 0.1; // Frequently used responses are more reliable
      }

      return Math.min(confidence, 1.0);

    } catch (error) {
      logger.error('Error calculating confidence:', error);
      return 0.5;
    }
  }

  async updateResponseStats(responseId) {
    try {
      const response = this.responses.get(responseId);
      if (!response) return;

      response.usage = (response.usage || 0) + 1;
      response.lastUsed = Date.now;

      // Update learning data
      if (this.config.learningEnabled) {
        await this.updateLearning(responseId);
      }

    } catch (error) {
      logger.error('Error updating response stats:', error);
    }
  }

  async updateLearning(responseId) {
    try {
      const learning = this.learning.get(responseId) || {
        responseId,
        usage: 0,
        successRate: 0,
        lastUpdated: Date.now
      };

      learning.usage++;
      learning.lastUpdated = Date.now;

      this.learning.set(responseId, learning);

      // Save learning data periodically
      if (learning.usage % 10 === 0) {
        await this.saveLearning();
      }

    } catch (error) {
      logger.error('Error updating learning:', error);
    }
  }

  isOnCooldown(channelId, userId) {
    try {
      const cooldownKey = `${channelId}:${userId}`;
      const lastUsed = this.context.get(cooldownKey);
      
      if (!lastUsed) return false;
      
      return Date.now() - lastUsed < this.config.cooldown;

    } catch (error) {
      logger.error('Error checking cooldown:', error);
      return false;
    }
  }

  setCooldown(channelId, userId) {
    try {
      const cooldownKey = `${channelId}:${userId}`;
      this.context.set(cooldownKey, Date.now);
    } catch (error) {
      logger.error('Error setting cooldown:', error);
    }
  }

  updateContext(channelId, message, response) {
    try {
      if (!this.context.has(channelId)) {
        this.context.set(channelId, {
          messages: [],
          lastActivity: Date.now
        });
      }

      const channelContext = this.context.get(channelId);
      channelContext.messages.push({
        userId: message.author.id,
        content: message.content,
        responseId: response.id,
        timestamp: Date.now
      });

      channelContext.lastActivity = Date.now;

      // Limit context size
      if (channelContext.messages.length > 50) {
        channelContext.messages = channelContext.messages.slice(-50);
      }

    } catch (error) {
      logger.error('Error updating context:', error);
    }
  }

  setupIntervals() {
    // Clean up old context
    setInterval(() => {
      this.cleanupOldContext();
    }, 60000); // Every minute

    // Save learning data
    setInterval(() => {
      this.saveLearning();
    }, 300000); // Every 5 minutes
  }

  cleanupOldContext() {
    try {
      const cutoffTime = Date.now() - this.config.contextWindow;
      let cleaned = 0;

      for (const [channelId, context] of this.context.entries()) {
        if (context.lastActivity < cutoffTime) {
          this.context.delete(channelId);
          cleaned++;
        } else {
          // Clean old messages
          context.messages = context.messages.filter(msg => msg.timestamp > cutoffTime);
        }
      }

      if (cleaned > 0) {
        logger.debug(`Cleaned up ${cleaned} old context records`);
      }

    } catch (error) {
      logger.error('Error cleaning up context:', error);
    }
  }

  async saveLearning() {
    try {
      const jsonStore = getService('jsonStore');
      const learningData = {};
      
      for (const [responseId, learning] of this.learning.entries()) {
        learningData[responseId] = learning;
      }
      
      await jsonStore.write('autoresponder_learning', learningData);

    } catch (error) {
      logger.error('Error saving learning:', error);
    }
  }

  getChannelContext(channelId) {
    return this.context.get(channelId) || { messages: [], lastActivity: null };
  }

  getResponseStatistics() {
    const stats = {
      totalResponses: this.responses.size,
      totalUsage: 0,
      mostUsed: null,
      leastUsed: null
    };

    let mostUsed = null;
    let leastUsed = null;

    for (const response of this.responses.values()) {
      stats.totalUsage += response.usage || 0;
      
      if (!mostUsed || response.usage > mostUsed.usage) {
        mostUsed = response;
      }
      
      if (!leastUsed || response.usage < leastUsed.usage) {
        leastUsed = response;
      }
    }

    stats.mostUsed = mostUsed;
    stats.leastUsed = leastUsed;

    return stats;
  }

  getStatistics() {
    return {
      totalResponses: this.responses.size,
      totalTriggers: this.triggers.size,
      activeContext: this.context.size,
      learningData: this.learning.size,
      responseStats: this.getResponseStatistics(),
      config: this.config
    };
  }
}

module.exports = { AutoResponder };
