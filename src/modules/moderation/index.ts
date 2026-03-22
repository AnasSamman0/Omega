import { logger, DiscordLogger } from '@/utils/logger';
import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { ServiceContainer } from '@/core/services';
import { ModerationService } from './services';
import { ModerationCommands } from './commands';
import { ModerationEvents } from './events';

export interface IModerationModule {
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  isHealthy(): Promise<boolean>;
}

export class ModerationModule implements IModerationModule {
  private services: ServiceContainer;
  private moderationService: ModerationService;
  private commands: ModerationCommands;
  private events: ModerationEvents;
  private initialized = false;

  constructor(services: ServiceContainer) {
    this.services = services;
    this.moderationService = new ModerationService(services);
    this.commands = new ModerationCommands(services);
    this.events = new ModerationEvents(services);
  }

  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Moderation Module...');

      // Initialize services
      await this.moderationService.initialize();

      // Register commands
      await this.commands.registerCommands();

      // Register event handlers
      await this.events.registerEvents();

      this.initialized = true;
      logger.info('Moderation Module initialized successfully');

    } catch (error) {
      logger.error('Failed to initialize Moderation Module:', error);
      throw error;
    }
  }

  public async shutdown(): Promise<void> {
    try {
      logger.info('Shutting down Moderation Module...');

      // Shutdown services
      await this.moderationService.shutdown();

      this.initialized = false;
      logger.info('Moderation Module shutdown completed');

    } catch (error) {
      logger.error('Failed to shutdown Moderation Module:', error);
    }
  }

  public async isHealthy(): Promise<boolean> {
    try {
      return this.initialized && await this.moderationService.isHealthy();
    } catch (error) {
      logger.error('Moderation Module health check failed:', error);
      return false;
    }
  }

  public getService(): ModerationService {
    return this.moderationService;
  }
}

// Export for easy access
export { ModerationService, ModerationCommands, ModerationEvents };
