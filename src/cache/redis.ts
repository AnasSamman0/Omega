import Redis from 'ioredis';
import { logger, DiscordLogger } from '@/utils/logger';
import { config } from '@/config';

export class CacheService {
  private static instance: CacheService;
  private client: Redis;
  private isConnected = false;

  private constructor() {
    this.client = new Redis(config.database.redisUrl, {
      retryDelayOnFailover: 100,
      maxRetriesPerRequest: 3,
      lazyConnect: true,
      keyPrefix: 'discord-bot:',
    });

    this.setupEventHandlers();
  }

  public static getInstance(): CacheService {
    if (!CacheService.instance) {
      CacheService.instance = new CacheService();
    }
    return CacheService.instance;
  }

  private setupEventHandlers(): void {
    this.client.on('connect', () => {
      logger.info('Redis connected');
      this.isConnected = true;
    });

    this.client.on('error', (error) => {
      logger.error('Redis connection error', error);
      this.isConnected = false;
    });

    this.client.on('close', () => {
      logger.warn('Redis connection closed');
      this.isConnected = false;
    });

    this.client.on('reconnecting', () => {
      logger.info('Redis reconnecting...');
    });
  }

  public async connect(): Promise<void> {
    try {
      await this.client.connect();
    } catch (error) {
      logger.error('Failed to connect to Redis', error);
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await this.client.disconnect();
      this.isConnected = false;
      logger.info('Redis disconnected');
    } catch (error) {
      logger.error('Failed to disconnect from Redis', error);
      throw error;
    }
  }

  public getClient(): Redis {
    if (!this.isConnected) {
      throw new Error('Redis not connected');
    }
    return this.client;
  }

  public async healthCheck(): Promise<boolean> {
    try {
      const result = await this.client.ping();
      return result === 'PONG';
    } catch (error) {
      logger.error('Redis health check failed', error);
      return false;
    }
  }

  // Cache operations with logging
  public async get<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.get(key);
      DiscordLogger.cache('get', key, !!value);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error(`Cache get failed for key: ${key}`, error);
      return null;
    }
  }

  public async set(key: string, value: any, ttl?: number): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      if (ttl) {
        await this.client.setex(key, ttl, serialized);
      } else {
        await this.client.set(key, serialized);
      }
      DiscordLogger.cache('set', key);
    } catch (error) {
      logger.error(`Cache set failed for key: ${key}`, error);
    }
  }

  public async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
      DiscordLogger.cache('del', key);
    } catch (error) {
      logger.error(`Cache delete failed for key: ${key}`, error);
    }
  }

  public async exists(key: string): Promise<boolean> {
    try {
      const result = await this.client.exists(key);
      DiscordLogger.cache('exists', key, result === 1);
      return result === 1;
    } catch (error) {
      logger.error(`Cache exists check failed for key: ${key}`, error);
      return false;
    }
  }

  public async increment(key: string, amount = 1): Promise<number> {
    try {
      const result = await this.client.incrby(key, amount);
      DiscordLogger.cache('increment', key);
      return result;
    } catch (error) {
      logger.error(`Cache increment failed for key: ${key}`, error);
      return 0;
    }
  }

  public async expire(key: string, ttl: number): Promise<void> {
    try {
      await this.client.expire(key, ttl);
      DiscordLogger.cache('expire', key);
    } catch (error) {
      logger.error(`Cache expire failed for key: ${key}`, error);
    }
  }

  // Hash operations for complex data
  public async hget<T>(key: string, field: string): Promise<T | null> {
    try {
      const value = await this.client.hget(key, field);
      DiscordLogger.cache('hget', `${key}:${field}`, !!value);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error(`Cache hget failed for key: ${key}, field: ${field}`, error);
      return null;
    }
  }

  public async hset(key: string, field: string, value: any): Promise<void> {
    try {
      const serialized = JSON.stringify(value);
      await this.client.hset(key, field, serialized);
      DiscordLogger.cache('hset', `${key}:${field}`);
    } catch (error) {
      logger.error(`Cache hset failed for key: ${key}, field: ${field}`, error);
    }
  }

  public async hdel(key: string, field: string): Promise<void> {
    try {
      await this.client.hdel(key, field);
      DiscordLogger.cache('hdel', `${key}:${field}`);
    } catch (error) {
      logger.error(`Cache hdel failed for key: ${key}, field: ${field}`, error);
    }
  }

  // List operations
  public async lpush(key: string, ...values: any[]): Promise<number> {
    try {
      const serialized = values.map(v => JSON.stringify(v));
      const result = await this.client.lpush(key, ...serialized);
      DiscordLogger.cache('lpush', key);
      return result;
    } catch (error) {
      logger.error(`Cache lpush failed for key: ${key}`, error);
      return 0;
    }
  }

  public async rpop<T>(key: string): Promise<T | null> {
    try {
      const value = await this.client.rpop(key);
      DiscordLogger.cache('rpop', key, !!value);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      logger.error(`Cache rpop failed for key: ${key}`, error);
      return null;
    }
  }

  // Set operations for unique collections
  public async sadd(key: string, ...values: any[]): Promise<number> {
    try {
      const serialized = values.map(v => JSON.stringify(v));
      const result = await this.client.sadd(key, ...serialized);
      DiscordLogger.cache('sadd', key);
      return result;
    } catch (error) {
      logger.error(`Cache sadd failed for key: ${key}`, error);
      return 0;
    }
  }

  public async srem(key: string, ...values: any[]): Promise<number> {
    try {
      const serialized = values.map(v => JSON.stringify(v));
      const result = await this.client.srem(key, ...serialized);
      DiscordLogger.cache('srem', key);
      return result;
    } catch (error) {
      logger.error(`Cache srem failed for key: ${key}`, error);
      return 0;
    }
  }

  public async smembers<T>(key: string): Promise<T[]> {
    try {
      const values = await this.client.smembers(key);
      DiscordLogger.cache('smembers', key, values.length > 0);
      return values.map(v => JSON.parse(v));
    } catch (error) {
      logger.error(`Cache smembers failed for key: ${key}`, error);
      return [];
    }
  }

  // Utility methods
  public async clear(pattern?: string): Promise<void> {
    try {
      if (pattern) {
        const keys = await this.client.keys(pattern);
        if (keys.length > 0) {
          await this.client.del(...keys);
          logger.info(`Cleared ${keys.length} cache keys matching pattern: ${pattern}`);
        }
      } else {
        await this.client.flushdb();
        logger.info('Cleared all cache keys');
      }
    } catch (error) {
      logger.error('Cache clear failed', error);
    }
  }

  public async getTtl(key: string): Promise<number> {
    try {
      return await this.client.ttl(key);
    } catch (error) {
      logger.error(`Cache TTL check failed for key: ${key}`, error);
      return -1;
    }
  }

  // Guild-specific cache helpers
  public async getGuildConfig(guildId: string): Promise<any> {
    return this.get(`guild:${guildId}:config`);
  }

  public async setGuildConfig(guildId: string, config: any, ttl = 3600): Promise<void> {
    return this.set(`guild:${guildId}:config`, config, ttl);
  }

  public async getUserLevel(guildId: string, userId: string): Promise<any> {
    return this.get(`guild:${guildId}:user:${userId}:level`);
  }

  public async setUserLevel(guildId: string, userId: string, level: any, ttl = 1800): Promise<void> {
    return this.set(`guild:${guildId}:user:${userId}:level`, level, ttl);
  }

  public async getCooldown(key: string): Promise<number> {
    const ttl = await this.getTtl(key);
    return ttl > 0 ? ttl : 0;
  }

  public async setCooldown(key: string, ttl: number): Promise<void> {
    await this.set(key, true, ttl);
  }
}

// Export singleton instance
export const cache = CacheService.getInstance();
