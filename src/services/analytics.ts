import { logger } from '@/utils/logger';
import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { Utils } from '@/utils';

export interface AnalyticsEvent {
  type: string;
  guildId?: string;
  userId?: string;
  data?: Record<string, any>;
  timestamp: number;
}

export interface AnalyticsMetrics {
  totalGuilds: number;
  totalUsers: number;
  totalCommands: number;
  totalMessages: number;
  totalInfractions: number;
  totalTickets: number;
  uptime: number;
  memoryUsage: NodeJS.MemoryUsage;
  errorRate: number;
  responseTime: number;
}

export class AnalyticsService {
  private static instance: AnalyticsService;
  private events: AnalyticsEvent[] = [];
  private batchSize = 100;
  private flushInterval = 60000; // 1 minute
  private flushTimer?: NodeJS.Timeout;

  private constructor() {
    this.startBatchProcessing();
  }

  public static getInstance(): AnalyticsService {
    if (!AnalyticsService.instance) {
      AnalyticsService.instance = new AnalyticsService();
    }
    return AnalyticsService.instance;
  }

  public async trackEvent(event: Omit<AnalyticsEvent, 'timestamp'>): Promise<void> {
    const fullEvent: AnalyticsEvent = {
      ...event,
      timestamp: Date.now(),
    };

    this.events.push(fullEvent);

    // Flush immediately if batch is full
    if (this.events.length >= this.batchSize) {
      await this.flushEvents();
    }
  }

  public async trackCommand(command: string, userId: string, guildId: string, duration: number): Promise<void> {
    await this.trackEvent({
      type: 'command_executed',
      guildId,
      userId,
      data: {
        command,
        duration,
      },
    });
  }

  public async trackError(error: Error, context?: Record<string, any>): Promise<void> {
    await this.trackEvent({
      type: 'error_occurred',
      data: {
        message: error.message,
        stack: error.stack,
        context,
      },
    });
  }

  public async trackInteraction(type: string, userId: string, guildId: string): Promise<void> {
    await this.trackEvent({
      type: 'interaction',
      guildId,
      userId,
      data: {
        interactionType: type,
      },
    });
  }

  public async trackModeration(action: string, moderatorId: string, targetId: string, guildId: string): Promise<void> {
    await this.trackEvent({
      type: 'moderation_action',
      guildId,
      userId: moderatorId,
      data: {
        action,
        targetId,
      },
    });
  }

  public async trackTicket(action: string, userId: string, guildId: string, ticketId?: string): Promise<void> {
    await this.trackEvent({
      type: 'ticket_action',
      guildId,
      userId,
      data: {
        action,
        ticketId,
      },
    });
  }

  public async getMetrics(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): Promise<AnalyticsMetrics> {
    try {
      const now = Date.now();
      const ranges = {
        hour: 60 * 60 * 1000,
        day: 24 * 60 * 60 * 1000,
        week: 7 * 24 * 60 * 60 * 1000,
        month: 30 * 24 * 60 * 60 * 1000,
      };

      const startTime = now - ranges[timeRange];

      // Get cached metrics first
      const cacheKey = `analytics:metrics:${timeRange}`;
      const cached = await cache.get(cacheKey);
      
      if (cached) {
        return cached;
      }

      // Calculate metrics from database
      const [
        totalGuilds,
        totalUsers,
        totalCommands,
        totalMessages,
        totalInfractions,
        totalTickets,
      ] = await Promise.all([
        this.countGuilds(),
        this.countUsers(),
        this.countCommands(startTime),
        this.countMessages(startTime),
        this.countInfractions(startTime),
        this.countTickets(startTime),
      ]);

      const metrics: AnalyticsMetrics = {
        totalGuilds,
        totalUsers,
        totalCommands,
        totalMessages,
        totalInfractions,
        totalTickets,
        uptime: process.uptime() * 1000,
        memoryUsage: process.memoryUsage(),
        errorRate: await this.getErrorRate(startTime),
        responseTime: await this.getAverageResponseTime(startTime),
      };

      // Cache metrics for 5 minutes
      await cache.set(cacheKey, metrics, 300);

      return metrics;
    } catch (error) {
      logger.error('Failed to get analytics metrics:', error);
      throw error;
    }
  }

  public async getGuildMetrics(guildId: string, timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): Promise<any> {
    try {
      const cacheKey = `analytics:guild:${guildId}:${timeRange}`;
      const cached = await cache.get(cacheKey);
      
      if (cached) {
        return cached;
      }

      const now = Date.now();
      const ranges = {
        hour: 60 * 60 * 1000,
        day: 24 * 60 * 60 * 1000,
        week: 7 * 24 * 60 * 60 * 1000,
        month: 30 * 24 * 60 * 60 * 1000,
      };

      const startTime = now - ranges[timeRange];

      const [
        userCount,
        messageCount,
        commandCount,
        infractionCount,
        ticketCount,
      ] = await Promise.all([
        this.countGuildUsers(guildId),
        this.countGuildMessages(guildId, startTime),
        this.countGuildCommands(guildId, startTime),
        this.countGuildInfractions(guildId, startTime),
        this.countGuildTickets(guildId, startTime),
      ]);

      const metrics = {
        userCount,
        messageCount,
        commandCount,
        infractionCount,
        ticketCount,
        topCommands: await this.getTopGuildCommands(guildId, startTime),
        topUsers: await this.getTopGuildUsers(guildId, startTime),
      };

      await cache.set(cacheKey, metrics, 300);
      return metrics;
    } catch (error) {
      logger.error('Failed to get guild analytics:', error);
      throw error;
    }
  }

  public async getCommandStats(timeRange: 'hour' | 'day' | 'week' | 'month' = 'day'): Promise<any> {
    try {
      const cacheKey = `analytics:commands:${timeRange}`;
      const cached = await cache.get(cacheKey);
      
      if (cached) {
        return cached;
      }

      const now = Date.now();
      const ranges = {
        hour: 60 * 60 * 1000,
        day: 24 * 60 * 60 * 1000,
        week: 7 * 24 * 60 * 60 * 1000,
        month: 30 * 24 * 60 * 60 * 1000,
      };

      const startTime = now - ranges[timeRange];

      const stats = {
        totalCommands: await this.countCommands(startTime),
        topCommands: await this.getTopCommands(startTime),
        commandUsage: await this.getCommandUsage(startTime),
        averageResponseTime: await this.getAverageResponseTime(startTime),
      };

      await cache.set(cacheKey, stats, 300);
      return stats;
    } catch (error) {
      logger.error('Failed to get command stats:', error);
      throw error;
    }
  }

  private async flushEvents(): Promise<void> {
    if (this.events.length === 0) return;

    const eventsToFlush = [...this.events];
    this.events = [];

    try {
      // Store events in database
      await database.getClient().botStats.createMany({
        data: eventsToFlush.map(event => ({
          guildId: event.guildId || null,
          metric: event.type,
          value: 1,
          timestamp: new Date(event.timestamp),
        })),
      });

      logger.debug(`Flushed ${eventsToFlush.length} analytics events`);
    } catch (error) {
      logger.error('Failed to flush analytics events:', error);
      // Re-add events to the queue for retry
      this.events.unshift(...eventsToFlush);
    }
  }

  private startBatchProcessing(): void {
    this.flushTimer = setInterval(() => {
      this.flushEvents();
    }, this.flushInterval);
  }

  public stop(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = undefined;
    }
    this.flushEvents();
  }

  // Helper methods for counting data
  private async countGuilds(): Promise<number> {
    const cacheKey = 'analytics:count:guilds';
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().guild.count();
    await cache.set(cacheKey, count, 300); // 5 minutes
    return count;
  }

  private async countUsers(): Promise<number> {
    const cacheKey = 'analytics:count:users';
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().guildUser.count();
    await cache.set(cacheKey, count, 300);
    return count;
  }

  private async countCommands(startTime: number): Promise<number> {
    const cacheKey = `analytics:count:commands:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().botStats.count({
      where: {
        metric: 'command_executed',
        timestamp: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async countMessages(startTime: number): Promise<number> {
    const cacheKey = `analytics:count:messages:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().auditLog.count({
      where: {
        action: 'message_create',
        timestamp: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async countInfractions(startTime: number): Promise<number> {
    const cacheKey = `analytics:count:infractions:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().infraction.count({
      where: {
        createdAt: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async countTickets(startTime: number): Promise<number> {
    const cacheKey = `analytics:count:tickets:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().ticket.count({
      where: {
        createdAt: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async getErrorRate(startTime: number): Promise<number> {
    const cacheKey = `analytics:error_rate:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const [errors, total] = await Promise.all([
      database.getClient().botStats.count({
        where: {
          metric: 'error_occurred',
          timestamp: {
            gte: new Date(startTime),
          },
        },
      }),
      database.getClient().botStats.count({
        where: {
          timestamp: {
            gte: new Date(startTime),
          },
        },
      }),
    ]);

    const rate = total > 0 ? (errors / total) * 100 : 0;
    await cache.set(cacheKey, rate, 60);
    return rate;
  }

  private async getAverageResponseTime(startTime: number): Promise<number> {
    const cacheKey = `analytics:response_time:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    // This would need to be implemented with actual response time tracking
    // For now, return a placeholder
    const avgTime = 150; // milliseconds
    await cache.set(cacheKey, avgTime, 60);
    return avgTime;
  }

  private async countGuildUsers(guildId: string): Promise<number> {
    const cacheKey = `analytics:guild:${guildId}:users`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().guildUser.count({
      where: { guildId },
    });
    await cache.set(cacheKey, count, 300);
    return count;
  }

  private async countGuildMessages(guildId: string, startTime: number): Promise<number> {
    const cacheKey = `analytics:guild:${guildId}:messages:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().auditLog.count({
      where: {
        guildId,
        action: 'message_create',
        timestamp: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async countGuildCommands(guildId: string, startTime: number): Promise<number> {
    const cacheKey = `analytics:guild:${guildId}:commands:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().botStats.count({
      where: {
        guildId,
        metric: 'command_executed',
        timestamp: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async countGuildInfractions(guildId: string, startTime: number): Promise<number> {
    const cacheKey = `analytics:guild:${guildId}:infractions:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().infraction.count({
      where: {
        guildId,
        createdAt: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async countGuildTickets(guildId: string, startTime: number): Promise<number> {
    const cacheKey = `analytics:guild:${guildId}:tickets:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    const count = await database.getClient().ticket.count({
      where: {
        guildId,
        createdAt: {
          gte: new Date(startTime),
        },
      },
    });
    await cache.set(cacheKey, count, 60);
    return count;
  }

  private async getTopCommands(startTime: number): Promise<any[]> {
    const cacheKey = `analytics:top_commands:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    // This would need to be implemented with actual command tracking
    const topCommands = [
      { command: 'help', count: 150 },
      { command: 'ping', count: 120 },
      { command: 'warn', count: 80 },
    ];
    await cache.set(cacheKey, topCommands, 300);
    return topCommands;
  }

  private async getTopGuildCommands(guildId: string, startTime: number): Promise<any[]> {
    const cacheKey = `analytics:top_commands:${guildId}:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    // Placeholder implementation
    const topCommands = [
      { command: 'help', count: 50 },
      { command: 'ping', count: 40 },
    ];
    await cache.set(cacheKey, topCommands, 300);
    return topCommands;
  }

  private async getTopGuildUsers(guildId: string, startTime: number): Promise<any[]> {
    const cacheKey = `analytics:top_users:${guildId}:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    // Placeholder implementation
    const topUsers = [
      { userId: '123456789', count: 100 },
      { userId: '987654321', count: 80 },
    ];
    await cache.set(cacheKey, topUsers, 300);
    return topUsers;
  }

  private async getCommandUsage(startTime: number): Promise<any> {
    const cacheKey = `analytics:command_usage:${startTime}`;
    const cached = await cache.get(cacheKey);
    if (cached !== null) return cached;

    // Placeholder implementation
    const usage = {
      'help': 150,
      'ping': 120,
      'warn': 80,
      'kick': 40,
      'ban': 20,
    };
    await cache.set(cacheKey, usage, 300);
    return usage;
  }
}

export const analytics = AnalyticsService.getInstance();
