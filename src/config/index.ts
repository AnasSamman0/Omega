import { z } from 'zod';
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

// Environment schema validation
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3000'),
  API_PREFIX: z.string().default('/api/v1'),

  // Discord Configuration
  BOT_TOKEN: z.string().min(1, 'BOT_TOKEN is required'),
  CLIENT_ID: z.string().optional(),
  CLIENT_SECRET: z.string().optional(),
  DEFAULT_PREFIX: z.string().default('!'),
  MAX_GUILDS: z.string().transform(Number).default('1000'),
  MAX_USERS_PER_GUILD: z.string().transform(Number).default('100000'),

  // Database Configuration
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  REDIS_URL: z.string().default('redis://localhost:6379'),

  // Logging Configuration
  LOG_LEVEL: z.enum(['error', 'warn', 'info', 'debug']).default('info'),
  LOG_FILE_PATH: z.string().default('./logs'),
  LOG_MAX_SIZE: z.string().default('20m'),
  LOG_MAX_FILES: z.string().default('14d'),

  // Security Configuration
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  BCRYPT_ROUNDS: z.string().transform(Number).default('12'),
  RATE_LIMIT_WINDOW_MS: z.string().transform(Number).default('900000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().transform(Number).default('100'),

  // Feature Toggles
  ENABLE_MODERATION: z.string().transform(Boolean).default('true'),
  ENABLE_TICKETS: z.string().transform(Boolean).default('true'),
  ENABLE_LEVELS: z.string().transform(Boolean).default('true'),
  ENABLE_AUTOMOD: z.string().transform(Boolean).default('true'),
  ENABLE_WELCOME: z.string().transform(Boolean).default('true'),
  ENABLE_VERIFICATION: z.string().transform(Boolean).default('true'),
  ENABLE_ROLES: z.string().transform(Boolean).default('true'),
  ENABLE_GIVEAWAYS: z.string().transform(Boolean).default('true'),
  ENABLE_DASHBOARD: z.string().transform(Boolean).default('true'),

  // External Services
  WEBHOOK_URL: z.string().optional(),
  ANALYTICS_API_KEY: z.string().optional(),

  // Development Configuration
  DEV_GUILD_ID: z.string().optional(),
  DEBUG_MODE: z.string().transform(Boolean).default('false'),

  // Legacy Configuration (for migration)
  LOG_CHANNEL_ID: z.string().optional(),
  MOD_ROLE_ID: z.string().optional(),
});

// Validate environment variables
const env = envSchema.parse(process.env);

// Export configuration object
export const config = {
  // Application
  app: {
    env: env.NODE_ENV,
    port: env.PORT,
    apiPrefix: env.API_PREFIX,
    isDev: env.NODE_ENV === 'development',
    isProd: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
  },

  // Discord
  discord: {
    token: env.BOT_TOKEN,
    clientId: env.CLIENT_ID,
    clientSecret: env.CLIENT_SECRET,
    prefix: env.DEFAULT_PREFIX,
    maxGuilds: env.MAX_GUILDS,
    maxUsersPerGuild: env.MAX_USERS_PER_GUILD,
    devGuildId: env.DEV_GUILD_ID,
    debugMode: env.DEBUG_MODE,
  },

  // Database
  database: {
    url: env.DATABASE_URL,
    redisUrl: env.REDIS_URL,
  },

  // Logging
  logging: {
    level: env.LOG_LEVEL,
    filePath: env.LOG_FILE_PATH,
    maxSize: env.LOG_MAX_SIZE,
    maxFiles: env.LOG_MAX_FILES,
  },

  // Security
  security: {
    jwtSecret: env.JWT_SECRET,
    bcryptRounds: env.BCRYPT_ROUNDS,
    rateLimit: {
      windowMs: env.RATE_LIMIT_WINDOW_MS,
      maxRequests: env.RATE_LIMIT_MAX_REQUESTS,
    },
  },

  // Features
  features: {
    moderation: env.ENABLE_MODERATION,
    tickets: env.ENABLE_TICKETS,
    levels: env.ENABLE_LEVELS,
    automod: env.ENABLE_AUTOMOD,
    welcome: env.ENABLE_WELCOME,
    verification: env.ENABLE_VERIFICATION,
    roles: env.ENABLE_ROLES,
    giveaways: env.ENABLE_GIVEAWAYS,
    dashboard: env.ENABLE_DASHBOARD,
  },

  // External Services
  services: {
    webhookUrl: env.WEBHOOK_URL,
    analyticsApiKey: env.ANALYTICS_API_KEY,
  },

  // Legacy (for migration)
  legacy: {
    logChannelId: env.LOG_CHANNEL_ID,
    modRoleId: env.MOD_ROLE_ID,
  },
} as const;

// Type exports
export type Config = typeof config;
export type Environment = z.infer<typeof envSchema>;

// Configuration validation helper
export function validateConfig(): void {
  try {
    envSchema.parse(process.env);
  } catch (error) {
    console.error('❌ Configuration validation failed:');
    console.error(error);
    process.exit(1);
  }
}

// Export for convenience
export default config;
