import { logger } from '@/utils/logger';
import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { config } from '@/config';

export interface IService {
  initialize(): Promise<void>;
  shutdown(): Promise<void>;
  isHealthy(): Promise<boolean>;
}

export class ServiceContainer {
  private services = new Map<string, IService>();
  private initialized = false;

  public async initialize(): Promise<void> {
    if (this.initialized) {
      logger.warn('ServiceContainer already initialized');
      return;
    }

    try {
      // Register core services
      this.registerService('database', new DatabaseService());
      this.registerService('cache', new CacheService());
      this.registerService('config', new ConfigService());
      this.registerService('logger', new LoggerService());

      // Initialize all services
      for (const [name, service] of this.services) {
        try {
          await service.initialize();
          logger.info(`Service ${name} initialized successfully`);
        } catch (error) {
          logger.error(`Failed to initialize service ${name}:`, error);
          throw error;
        }
      }

      this.initialized = true;
      logger.info('All services initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize ServiceContainer:', error);
      throw error;
    }
  }

  public registerService(name: string, service: IService): void {
    if (this.services.has(name)) {
      logger.warn(`Service ${name} already registered, overwriting`);
    }
    this.services.set(name, service);
  }

  public getService<T extends IService>(name: string): T {
    const service = this.services.get(name);
    if (!service) {
      throw new Error(`Service ${name} not found`);
    }
    return service as T;
  }

  public async shutdown(): Promise<void> {
    if (!this.initialized) {
      return;
    }

    logger.info('Shutting down services...');

    // Shutdown in reverse order
    const serviceNames = Array.from(this.services.keys()).reverse();
    
    for (const name of serviceNames) {
      const service = this.services.get(name);
      if (service) {
        try {
          await service.shutdown();
          logger.info(`Service ${name} shutdown successfully`);
        } catch (error) {
          logger.error(`Failed to shutdown service ${name}:`, error);
        }
      }
    }

    this.initialized = false;
    logger.info('All services shutdown completed');
  }

  public async healthCheck(): Promise<Record<string, boolean>> {
    const results: Record<string, boolean> = {};

    for (const [name, service] of this.services) {
      try {
        results[name] = await service.isHealthy();
      } catch (error) {
        logger.error(`Health check failed for service ${name}:`, error);
        results[name] = false;
      }
    }

    return results;
  }

  public isInitialized(): boolean {
    return this.initialized;
  }
}

// Database Service
class DatabaseService implements IService {
  public async initialize(): Promise<void> {
    await database.connect();
  }

  public async shutdown(): Promise<void> {
    await database.disconnect();
  }

  public async isHealthy(): Promise<boolean> {
    return await database.healthCheck();
  }
}

// Cache Service
class CacheService implements IService {
  public async initialize(): Promise<void> {
    await cache.connect();
  }

  public async shutdown(): Promise<void> {
    await cache.disconnect();
  }

  public async isHealthy(): Promise<boolean> {
    return await cache.healthCheck();
  }
}

// Configuration Service
class ConfigService implements IService {
  private configValidated = false;

  public async initialize(): Promise<void> {
    // Validate configuration
    this.validateConfig();
    this.configValidated = true;
  }

  public async shutdown(): Promise<void> {
    // Nothing to cleanup
  }

  public async isHealthy(): Promise<boolean> {
    return this.configValidated;
  }

  private validateConfig(): void {
    const requiredEnvVars = [
      'BOT_TOKEN',
      'DATABASE_URL',
      'JWT_SECRET',
    ];

    const missing = requiredEnvVars.filter(key => !process.env[key]);
    
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    // Validate Discord token format
    const token = process.env.BOT_TOKEN!;
    if (!token.startsWith('MT') || token.length < 50) {
      throw new Error('Invalid Discord token format');
    }

    // Validate database URL
    const dbUrl = process.env.DATABASE_URL!;
    if (!dbUrl.startsWith('postgresql://')) {
      throw new Error('Database URL must be a PostgreSQL connection string');
    }

    // Validate JWT secret
    const jwtSecret = process.env.JWT_SECRET!;
    if (jwtSecret.length < 32) {
      throw new Error('JWT secret must be at least 32 characters');
    }
  }
}

// Logger Service
class LoggerService implements IService {
  public async initialize(): Promise<void> {
    // Logger is already initialized in the logger module
    logger.info('Logger service initialized');
  }

  public async shutdown(): Promise<void> {
    // Flush any pending logs
    logger.info('Logger service shutdown');
  }

  public async isHealthy(): Promise<boolean> {
    return true; // Logger is always healthy if we can call this method
  }
}
