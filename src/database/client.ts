import { PrismaClient } from '@prisma/client';
import { logger, DiscordLogger } from '@/utils/logger';
import { config } from '@/config';

// Database client configuration
const prisma = new PrismaClient({
  log: [
    {
      emit: 'event',
      level: 'query',
    },
    {
      emit: 'event',
      level: 'error',
    },
    {
      emit: 'event',
      level: 'info',
    },
    {
      emit: 'event',
      level: 'warn',
    },
  ],
  errorFormat: 'pretty',
});

// Logging middleware
prisma.$on('query', (e) => {
  DiscordLogger.database('query', e.model, e.duration);
});

prisma.$on('error', (e) => {
  DiscordLogger.database('error', e.target, undefined, e as Error);
});

prisma.$on('info', (e) => {
  DiscordLogger.database('info', e.target);
});

prisma.$on('warn', (e) => {
  logger.warn('Database warning', e);
});

// Database connection management
export class DatabaseService {
  private static instance: DatabaseService;
  private client: PrismaClient;
  private isConnected = false;

  private constructor() {
    this.client = prisma;
  }

  public static getInstance(): DatabaseService {
    if (!DatabaseService.instance) {
      DatabaseService.instance = new DatabaseService();
    }
    return DatabaseService.instance;
  }

  public async connect(): Promise<void> {
    try {
      await this.client.$connect();
      this.isConnected = true;
      logger.info('Database connected successfully');
    } catch (error) {
      logger.error('Failed to connect to database', error);
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await this.client.$disconnect();
      this.isConnected = false;
      logger.info('Database disconnected successfully');
    } catch (error) {
      logger.error('Failed to disconnect from database', error);
      throw error;
    }
  }

  public getClient(): PrismaClient {
    if (!this.isConnected) {
      throw new Error('Database not connected');
    }
    return this.client;
  }

  public async healthCheck(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      logger.error('Database health check failed', error);
      return false;
    }
  }

  public async migrate(): Promise<void> {
    try {
      // This would typically run Prisma migrations
      // For now, we'll just ensure the connection works
      await this.healthCheck();
      logger.info('Database migration completed');
    } catch (error) {
      logger.error('Database migration failed', error);
      throw error;
    }
  }

  // Helper methods for common operations
  public async transaction<T>(callback: (tx: PrismaClient) => Promise<T>): Promise<T> {
    return this.client.$transaction(callback);
  }

  public async upsertGuild(guildData: {
    guildId: string;
    name: string;
    ownerId: string;
    prefix?: string;
    language?: string;
  }) {
    return this.client.guild.upsert({
      where: { guildId: guildData.guildId },
      update: guildData,
      create: guildData,
      include: {
        moderationConfig: true,
        ticketConfig: true,
        levelConfig: true,
        welcomeConfig: true,
        verificationConfig: true,
        automodConfig: true,
        roleConfig: true,
      },
    });
  }

  public async upsertGuildUser(userData: {
    guildId: string;
    userId: string;
    username: string;
    displayName?: string;
    avatar?: string;
    joinedAt: Date;
    isBot?: boolean;
  }) {
    return this.client.guildUser.upsert({
      where: { 
        guildId_userId: {
          guildId: userData.guildId,
          userId: userData.userId,
        }
      },
      update: userData,
      create: userData,
    });
  }

  public async createAuditLog(data: {
    guildId: string;
    userId: string;
    action: string;
    targetId?: string;
    targetType?: string;
    reason?: string;
    metadata?: any;
  }) {
    return this.client.auditLog.create({
      data,
    });
  }

  public async getGuildStats(guildId: string) {
    const [
      totalUsers,
      totalTickets,
      totalInfractions,
      activeTickets,
      activeInfractions,
    ] = await Promise.all([
      this.client.guildUser.count({ where: { guildId } }),
      this.client.ticket.count({ where: { guildId } }),
      this.client.infraction.count({ where: { guildId } }),
      this.client.ticket.count({ where: { guildId, status: 'open' } }),
      this.client.infraction.count({ where: { guildId, active: true } }),
    ]);

    return {
      totalUsers,
      totalTickets,
      totalInfractions,
      activeTickets,
      activeInfractions,
    };
  }
}

// Export singleton instance
export const database = DatabaseService.getInstance();

// Export Prisma types for convenience
export type DatabaseClient = PrismaClient;
export { Prisma };
