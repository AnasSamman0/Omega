import { Bot } from '@/core/bot';
import { logger } from '@/utils/logger';
import { config } from '@/config';

/**
 * Main application entry point
 */
async function main(): Promise<void> {
  try {
    logger.info('Starting Enterprise Discord Bot...');
    logger.info(`Environment: ${config.app.env}`);
    logger.info(`Node.js version: ${process.version}`);

    // Create and start bot
    const bot = Bot.getInstance();
    await bot.start();

  } catch (error) {
    logger.error('Failed to start application:', error);
    process.exit(1);
  }
}

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
  logger.error('Unhandled Promise Rejection:', { reason, promise });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught Exception:', error);
  Bot.getInstance().shutdown();
});

// Handle process termination
process.on('SIGINT', () => {
  logger.info('Received SIGINT, shutting down gracefully...');
  Bot.getInstance().shutdown();
});

process.on('SIGTERM', () => {
  logger.info('Received SIGTERM, shutting down gracefully...');
  Bot.getInstance().shutdown();
});

// Start the application
if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}

export { main };
