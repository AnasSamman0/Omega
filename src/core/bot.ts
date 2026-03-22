import {
  Client,
  GatewayIntentBits,
  Partials,
  Events,
  ActivityType,
  PresenceUpdateStatus,
} from 'discord.js';
import { logger, DiscordLogger } from '@/utils/logger';
import { config } from '@/config';
import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { ServiceContainer } from './services';
import { EventHandler } from './events';
import { CommandHandler } from './commands';
import { InteractionHandler } from './interactions';

export class Bot {
  private static instance: Bot;
  private client: Client;
  private services: ServiceContainer;
  private eventHandler: EventHandler;
  private commandHandler: CommandHandler;
  private interactionHandler: InteractionHandler;
  private isReady = false;
  private startTime = Date.now();

  private constructor() {
    this.client = new Client({
      intents: this.getIntents(),
      partials: this.getPartials(),
      presence: {
        status: PresenceUpdateStatus.Online,
        activities: [{
          name: 'Enterprise Discord Bot',
          type: ActivityType.Playing,
        }],
      },
    });

    this.services = new ServiceContainer();
    this.eventHandler = new EventHandler(this.client, this.services);
    this.commandHandler = new CommandHandler(this.client, this.services);
    this.interactionHandler = new InteractionHandler(this.client, this.services);

    this.setupEventHandlers();
  }

  public static getInstance(): Bot {
    if (!Bot.instance) {
      Bot.instance = new Bot();
    }
    return Bot.instance;
  }

  private getIntents(): GatewayIntentBits[] {
    return [
      GatewayIntentBits.Guilds,
      GatewayIntentBits.GuildMessages,
      GatewayIntentBits.MessageContent,
      GatewayIntentBits.GuildMembers,
      GatewayIntentBits.GuildVoiceStates,
      GatewayIntentBits.GuildPresences,
      GatewayIntentBits.GuildInvites,
      GatewayIntentBits.GuildBans,
      GatewayIntentBits.GuildMessageReactions,
      GatewayIntentBits.DirectMessages,
      GatewayIntentBits.GuildModeration,
    ];
  }

  private getPartials(): Partials[] {
    return [
      Partials.Channel,
      Partials.Message,
      Partials.GuildMember,
      Partials.User,
      Partials.Reaction,
    ];
  }

  private setupEventHandlers(): void {
    // Client ready event
    this.client.once(Events.ClientReady, async (readyClient) => {
      await this.handleReady(readyClient);
    });

    // Error handling
    this.client.on(Events.Error, (error) => {
      DiscordLogger.apiError(error, { source: 'client_error' });
    });

    // Shard error handling
    this.client.on(Events.ShardError, (error) => {
      DiscordLogger.apiError(error, { source: 'shard_error' });
    });

    // Process error handling
    process.on('unhandledRejection', (reason, promise) => {
      logger.error('Unhandled Promise Rejection:', { reason, promise });
    });

    process.on('uncaughtException', (error) => {
      logger.error('Uncaught Exception:', error);
      this.shutdown();
    });

    process.on('SIGINT', () => {
      logger.info('Received SIGINT, shutting down gracefully...');
      this.shutdown();
    });

    process.on('SIGTERM', () => {
      logger.info('Received SIGTERM, shutting down gracefully...');
      this.shutdown();
    });
  }

  private async handleReady(client: Client): Promise<void> {
    try {
      logger.info(`Bot logged in as ${client.user?.tag}`);
      logger.info(`Ready in ${client.guilds.cache.size} guilds`);

      // Initialize services
      await this.services.initialize();

      // Register event handlers
      await this.eventHandler.registerAll();

      // Register commands
      await this.commandHandler.registerCommands();

      // Initialize modules based on feature flags
      await this.initializeModules();

      // Set up periodic tasks
      this.setupPeriodicTasks();

      this.isReady = true;
      this.startTime = Date.now();

      logger.info('Bot initialization completed successfully');

      // Update presence
      this.updatePresence();

    } catch (error) {
      logger.error('Failed to initialize bot:', error);
      throw error;
    }
  }

  private async initializeModules(): Promise<void> {
    const modules = [];

    if (config.features.moderation) {
      const { ModerationModule } = await import('@/modules/moderation');
      modules.push(new ModerationModule(this.services));
    }

    if (config.features.tickets) {
      const { TicketModule } = await import('@/modules/tickets');
      modules.push(new TicketModule(this.services));
    }

    if (config.features.levels) {
      const { LevelModule } = await import('@/modules/levels');
      modules.push(new LevelModule(this.services));
    }

    if (config.features.automod) {
      const { AutoModModule } = await import('@/modules/automod');
      modules.push(new AutoModModule(this.services));
    }

    if (config.features.welcome) {
      const { WelcomeModule } = await import('@/modules/welcome');
      modules.push(new WelcomeModule(this.services));
    }

    if (config.features.verification) {
      const { VerificationModule } = await import('@/modules/verification');
      modules.push(new VerificationModule(this.services));
    }

    if (config.features.roles) {
      const { RoleModule } = await import('@/modules/roles');
      modules.push(new RoleModule(this.services));
    }

    if (config.features.giveaways) {
      const { GiveawayModule } = await import('@/modules/giveaways');
      modules.push(new GiveawayModule(this.services));
    }

    if (config.features.dashboard) {
      const { DashboardModule } = await import('@/modules/dashboard');
      modules.push(new DashboardModule(this.services));
    }

    // Initialize all modules
    for (const module of modules) {
      try {
        await module.initialize();
        logger.info(`Initialized ${module.constructor.name}`);
      } catch (error) {
        logger.error(`Failed to initialize ${module.constructor.name}:`, error);
      }
    }
  }

  private setupPeriodicTasks(): void {
    // Update stats every 5 minutes
    setInterval(async () => {
      try {
        await this.updateStats();
      } catch (error) {
        logger.error('Failed to update stats:', error);
      }
    }, 5 * 60 * 1000);

    // Clean up cache every hour
    setInterval(async () => {
      try {
        await this.cleanupCache();
      } catch (error) {
        logger.error('Failed to cleanup cache:', error);
      }
    }, 60 * 60 * 1000);

    // Health check every 30 seconds
    setInterval(async () => {
      try {
        await this.healthCheck();
      } catch (error) {
        logger.error('Health check failed:', error);
      }
    }, 30 * 1000);
  }

  private async updateStats(): Promise<void> {
    const stats = {
      guilds: this.client.guilds.cache.size,
      users: this.client.guilds.cache.reduce((total, guild) => total + guild.memberCount, 0),
      uptime: this.client.uptime,
      memory: process.memoryUsage(),
      timestamp: Date.now(),
    };

    await cache.set('bot:stats', stats, 300); // Cache for 5 minutes
    DiscordLogger.performance('bot_stats_update', Date.now() - this.startTime, 'ms');
  }

  private async cleanupCache(): Promise<void> {
    // Clean up expired cache entries
    await cache.clear('discord-bot:*:temp:*');
  }

  private async healthCheck(): Promise<void> {
    const checks = {
      database: await database.healthCheck(),
      cache: await cache.healthCheck(),
      discord: this.client.isReady(),
      uptime: this.client.uptime ? this.client.uptime > 0 : false,
    };

    const healthy = Object.values(checks).every(Boolean);

    if (!healthy) {
      logger.warn('Health check failed:', checks);
    }

    await cache.set('bot:health', { checks, healthy, timestamp: Date.now() }, 60);
  }

  private updatePresence(): void {
    if (!this.client.user) return;

    const activities = [
      { name: `in ${this.client.guilds.cache.size} servers`, type: ActivityType.Playing },
      { name: 'Enterprise Discord Bot', type: ActivityType.Playing },
      { name: 'with commands', type: ActivityType.Playing },
      { name: 'moderation tools', type: ActivityType.Watching },
    ];

    let index = 0;
    setInterval(() => {
      const activity = activities[index % activities.length];
      this.client.user?.setActivity(activity.name, { type: activity.type });
      index++;
    }, 30000); // Change every 30 seconds
  }

  public async start(): Promise<void> {
    try {
      // Validate configuration
      config.validateConfig();

      // Connect to database
      await database.connect();

      // Connect to cache
      await cache.connect();

      // Login to Discord
      await this.client.login(config.discord.token);

      logger.info('Bot started successfully');
    } catch (error) {
      logger.error('Failed to start bot:', error);
      throw error;
    }
  }

  public async shutdown(): Promise<void> {
    try {
      logger.info('Shutting down bot...');

      // Disconnect from Discord
      if (this.client.isReady()) {
        this.client.destroy();
      }

      // Disconnect from services
      await database.disconnect();
      await cache.disconnect();

      logger.info('Bot shutdown completed');
      process.exit(0);
    } catch (error) {
      logger.error('Error during shutdown:', error);
      process.exit(1);
    }
  }

  public getClient(): Client {
    return this.client;
  }

  public getServices(): ServiceContainer {
    return this.services;
  }

  public isInitialized(): boolean {
    return this.isReady;
  }

  public getUptime(): number {
    return this.isReady ? Date.now() - this.startTime : 0;
  }
}
