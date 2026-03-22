import { RateLimiterMemory, RateLimiterRedis } from 'rate-limiter-flexible';
import { cache } from '@/cache/redis';
import { RateLimitError } from './error-handler';
import { logger } from './logger';

export interface RateLimitOptions {
  keyPrefix: string;
  points: number; // Number of requests
  duration: number; // Per X seconds
  blockDuration?: number; // Block for X seconds if limit exceeded
}

export class RateLimiter {
  private static limiters = new Map<string, RateLimiterMemory | RateLimiterRedis>();
  private static redisAvailable = false;

  static async initialize(): Promise<void> {
    try {
      // Test Redis connection
      await cache.healthCheck();
      this.redisAvailable = true;
      logger.info('Rate limiter initialized with Redis backend');
    } catch (error) {
      this.redisAvailable = false;
      logger.warn('Rate limiter falling back to memory backend:', error);
    }
  }

  private static getLimiter(options: RateLimitOptions): RateLimiterMemory | RateLimiterRedis {
    const key = `${options.keyPrefix}:${options.points}:${options.duration}`;
    
    if (!this.limiters.has(key)) {
      const limiter = this.redisAvailable
        ? new RateLimiterRedis({
            storeClient: cache.getClient(),
            keyPrefix: `rl:${key}:`,
            points: options.points,
            duration: options.duration,
            blockDuration: options.blockDuration,
          })
        : new RateLimiterMemory({
            keyPrefix: `rl:${key}:`,
            points: options.points,
            duration: options.duration,
            blockDuration: options.blockDuration,
          });

      this.limiters.set(key, limiter);
    }

    return this.limiters.get(key)!;
  }

  static async consume(key: string, options: RateLimitOptions): Promise<void> {
    const limiter = this.getLimiter(options);
    
    try {
      await limiter.consume(key);
    } catch (rejRes: any) {
      const remainingPoints = rejRes?.remainingPoints || 0;
      const msBeforeNext = rejRes?.msBeforeNext || 0;
      
      throw new RateLimitError(
        `Rate limit exceeded. ${remainingPoints} points remaining. Try again in ${Math.ceil(msBeforeNext / 1000)} seconds.`
      );
    }
  }

  static async check(key: string, options: RateLimitOptions): Promise<{
    remainingPoints: number;
    msBeforeNext: number;
    consumedPoints: number;
  }> {
    const limiter = this.getLimiter(options);
    
    try {
      const res = await limiter.consume(key);
      return {
        remainingPoints: res.remainingPoints,
        msBeforeNext: res.msBeforeNext,
        consumedPoints: res.consumedPoints,
      };
    } catch (rejRes: any) {
      return {
        remainingPoints: rejRes?.remainingPoints || 0,
        msBeforeNext: rejRes?.msBeforeNext || 0,
        consumedPoints: rejRes?.consumedPoints || 0,
      };
    }
  }

  static async penalty(key: string, options: RateLimitOptions, points: number): Promise<void> {
    const limiter = this.getLimiter(options);
    await limiter.penalty(key, points);
  }

  static async block(key: string, options: RateLimitOptions, duration?: number): Promise<void> {
    const limiter = this.getLimiter(options);
    const blockDuration = duration || options.blockDuration || options.duration;
    await limiter.block(key, blockDuration);
  }

  static async getRemainingPoints(key: string, options: RateLimitOptions): Promise<number> {
    const limiter = this.getLimiter(options);
    return await limiter.get(key);
  }

  static async resetKey(key: string, options: RateLimitOptions): Promise<void> {
    const limiter = this.getLimiter(options);
    await limiter.delete(key);
  }

  static clearAll(): void {
    this.limiters.clear();
    logger.info('All rate limiters cleared');
  }
}

// Predefined rate limit configurations
export const RateLimits = {
  // General API limits
  global: {
    keyPrefix: 'global',
    points: 100,
    duration: 60, // 100 requests per minute
    blockDuration: 60,
  },
  
  // Command limits
  command: {
    keyPrefix: 'command',
    points: 10,
    duration: 60, // 10 commands per minute
    blockDuration: 30,
  },
  
  // Moderation actions
  moderation: {
    keyPrefix: 'moderation',
    points: 5,
    duration: 300, // 5 moderation actions per 5 minutes
    blockDuration: 300,
  },
  
  // Ticket creation
  ticketCreate: {
    keyPrefix: 'ticket_create',
    points: 3,
    duration: 3600, // 3 tickets per hour
    blockDuration: 1800,
  },
  
  // Message spam protection
  message: {
    keyPrefix: 'message',
    points: 10,
    duration: 60, // 10 messages per minute
    blockDuration: 60,
  },
  
  // Authentication attempts
  auth: {
    keyPrefix: 'auth',
    points: 5,
    duration: 900, // 5 attempts per 15 minutes
    blockDuration: 1800,
  },
  
  // API endpoints
  api: {
    keyPrefix: 'api',
    points: 60,
    duration: 60, // 60 requests per minute
    blockDuration: 60,
  },
  
  // Verification attempts
  verification: {
    keyPrefix: 'verification',
    points: 3,
    duration: 300, // 3 attempts per 5 minutes
    blockDuration: 600,
  },
};

// Rate limiting middleware/decorator
export function RateLimit(options: RateLimitOptions, keyGenerator?: (...args: any[]) => string) {
  return function (target: any, propertyKey: string, descriptor: PropertyDescriptor) {
    const originalMethod = descriptor.value;

    descriptor.value = async function (...args: any[]) {
      const key = keyGenerator ? keyGenerator.apply(this, args) : `${target.constructor.name}:${propertyKey}`;
      
      try {
        await RateLimiter.consume(key, options);
        return await originalMethod.apply(this, args);
      } catch (error) {
        if (error instanceof RateLimitError) {
          throw error;
        }
        throw error;
      }
    };

    return descriptor;
  };
}

// User-specific rate limiting
export class UserRateLimiter {
  static async consume(userId: string, action: string, options: RateLimitOptions): Promise<void> {
    const key = `user:${userId}:${action}`;
    await RateLimiter.consume(key, options);
  }

  static async check(userId: string, action: string, options: RateLimitOptions) {
    const key = `user:${userId}:${action}`;
    return await RateLimiter.check(key, options);
  }

  static async block(userId: string, action: string, options: RateLimitOptions, duration?: number): Promise<void> {
    const key = `user:${userId}:${action}`;
    await RateLimiter.block(key, options, duration);
  }

  static async getRemainingPoints(userId: string, action: string, options: RateLimitOptions): Promise<number> {
    const key = `user:${userId}:${action}`;
    return await RateLimiter.getRemainingPoints(key, options);
  }
}

// Guild-specific rate limiting
export class GuildRateLimiter {
  static async consume(guildId: string, action: string, options: RateLimitOptions): Promise<void> {
    const key = `guild:${guildId}:${action}`;
    await RateLimiter.consume(key, options);
  }

  static async check(guildId: string, action: string, options: RateLimitOptions) {
    const key = `guild:${guildId}:${action}`;
    return await RateLimiter.check(key, options);
  }

  static async block(guildId: string, action: string, options: RateLimitOptions, duration?: number): Promise<void> {
    const key = `guild:${guildId}:${action}`;
    await RateLimiter.block(key, options, duration);
  }

  static async getRemainingPoints(guildId: string, action: string, options: RateLimitOptions): Promise<number> {
    const key = `guild:${guildId}:${action}`;
    return await RateLimiter.getRemainingPoints(key, options);
  }
}

// Global rate limiting
export class GlobalRateLimiter {
  static async consume(action: string, options: RateLimitOptions): Promise<void> {
    const key = `global:${action}`;
    await RateLimiter.consume(key, options);
  }

  static async check(action: string, options: RateLimitOptions) {
    const key = `global:${action}`;
    return await RateLimiter.check(key, options);
  }

  static async block(action: string, options: RateLimitOptions, duration?: number): Promise<void> {
    const key = `global:${action}`;
    await RateLimiter.block(key, options, duration);
  }

  static async getRemainingPoints(action: string, options: RateLimitOptions): Promise<number> {
    const key = `global:${action}`;
    return await RateLimiter.getRemainingPoints(key, options);
  }
}
