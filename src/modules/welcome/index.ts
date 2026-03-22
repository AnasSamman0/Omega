import { logger } from '@/utils/logger';
import { ServiceContainer } from '@/core/services';

export interface IWelcomeModule {
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  isHealthy(): Promise<boolean>;
}

export class WelcomeModule implements IWelcomeModule {
  private services: ServiceContainer;
  private initialized = false;

  constructor(services: ServiceContainer) {
    this.services = services;
  }

  public async initialize(): Promise<void> {
    try {
      logger.info('Initializing Welcome Module...');
      this.initialized = true;
      logger.info('Welcome Module initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize Welcome Module:', error);
      throw error;
    }
  }

  public async shutdown(): Promise<void> {
    try {
      logger.info('Shutting down Welcome Module...');
      this.initialized = false;
      logger.info('Welcome Module shutdown completed');
    } catch (error) {
      logger.error('Failed to shutdown Welcome Module:', error);
    }
  }

  public async isHealthy(): Promise<boolean> {
    return this.initialized;
  }
}
