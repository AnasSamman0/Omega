/**
 * =============================================================================
 *  New Bot Entry Point
 *  Modern Discord bot with dependency injection and service architecture
 * =============================================================================
 */

"use strict";

require('dotenv').config();

const { bot } = require('./core/bot');
const { logger } = require('./shared/logger');
const { ERROR_MESSAGES } = require('./shared/constants');

/**
 * Main application entry point
 */
async function main() {
  try {
    // Validate environment variables
    const token = process.env.BOT_TOKEN;
    if (!token) {
      throw new Error('BOT_TOKEN environment variable is required');
    }

    // Initialize bot
    await bot.initialize(token, {
      intents: undefined, // Use default intents
      partials: undefined, // Use default partials
      clientOptions: {
        // Additional client options can be added here
      }
    });

    logger.info('Bot started successfully');

  } catch (error) {
    logger.error('Failed to start bot:', error);
    
    // Exit with error code
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Promise Rejection:', { reason, promise });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', error);
  bot.shutdown();
});

// Start the application
if (require.main === module) {
  main();
}

module.exports = { main };
