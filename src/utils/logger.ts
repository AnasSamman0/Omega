import winston from 'winston';
import DailyRotateFile from 'winston-daily-rotate-file';
import { config } from '@/config';

// Custom log format
const logFormat = winston.format.combine(
  winston.format.timestamp({
    format: 'YYYY-MM-DD HH:mm:ss',
  }),
  winston.format.errors({ stack: true }),
  winston.format.json(),
  winston.format.printf(({ timestamp, level, message, stack, ...meta }) => {
    const metaString = Object.keys(meta).length ? JSON.stringify(meta, null, 2) : '';
    return `${timestamp} [${level.toUpperCase()}]: ${message}${stack ? `\n${stack}` : ''}${metaString ? `\n${metaString}` : ''}`;
  })
);

// Console format for development
const consoleFormat = winston.format.combine(
  winston.format.colorize(),
  winston.format.timestamp({
    format: 'HH:mm:ss',
  }),
  winston.format.printf(({ timestamp, level, message, stack }) => {
    return `${timestamp} ${level}: ${message}${stack ? `\n${stack}` : ''}`;
  })
);

// Create logger instance
export const logger = winston.createLogger({
  level: config.logging.level,
  format: logFormat,
  defaultMeta: {
    service: 'discord-bot',
    environment: config.app.env,
  },
  transports: [
    // Console transport for development
    new winston.transports.Console({
      format: config.app.isDev ? consoleFormat : logFormat,
      silent: config.app.isTest,
    }),

    // File transport with rotation
    new DailyRotateFile({
      filename: `${config.logging.filePath}/bot-%DATE%.log`,
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      format: logFormat,
    }),

    // Error file transport
    new DailyRotateFile({
      filename: `${config.logging.filePath}/error-%DATE%.log`,
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      format: logFormat,
    }),
  ],

  // Handle uncaught exceptions
  exceptionHandlers: [
    new DailyRotateFile({
      filename: `${config.logging.filePath}/exceptions-%DATE%.log`,
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      format: logFormat,
    }),
  ],

  // Handle unhandled promise rejections
  rejectionHandlers: [
    new DailyRotateFile({
      filename: `${config.logging.filePath}/rejections-%DATE%.log`,
      datePattern: 'YYYY-MM-DD',
      maxSize: config.logging.maxSize,
      maxFiles: config.logging.maxFiles,
      format: logFormat,
    }),
  ],
});

// Discord-specific logger helpers
export class DiscordLogger {
  /**
   * Log Discord API errors
   */
  static apiError(error: Error, context: Record<string, any> = {}): void {
    logger.error('Discord API Error', {
      error: error.message,
      stack: error.stack,
      ...context,
    });
  }

  /**
   * Log command execution
   */
  static command(command: string, userId: string, guildId: string, duration?: number): void {
    logger.info('Command executed', {
      command,
      userId,
      guildId,
      duration,
    });
  }

  /**
   * Log interaction errors
   */
  static interactionError(error: Error, interaction: {
    id: string;
    type: string;
    userId: string;
    guildId?: string;
  }): void {
    logger.error('Interaction error', {
      error: error.message,
      stack: error.stack,
      interactionId: interaction.id,
      interactionType: interaction.type,
      userId: interaction.userId,
      guildId: interaction.guildId,
    });
  }

  /**
   * Log moderation actions
   */
  static moderation(action: string, moderatorId: string, targetId: string, guildId: string, reason?: string): void {
    logger.info('Moderation action', {
      action,
      moderatorId,
      targetId,
      guildId,
      reason,
    });
  }

  /**
   * Log system performance metrics
   */
  static performance(metric: string, value: number, unit: string, guildId?: string): void {
    logger.info('Performance metric', {
      metric,
      value,
      unit,
      guildId,
    });
  }

  /**
   * Log security events
   */
  static security(event: string, userId: string, guildId: string, details: Record<string, any> = {}): void {
    logger.warn('Security event', {
      event,
      userId,
      guildId,
      ...details,
    });
  }

  /**
   * Log database operations
   */
  static database(operation: string, table: string, duration?: number, error?: Error): void {
    if (error) {
      logger.error('Database operation failed', {
        operation,
        table,
        duration,
        error: error.message,
        stack: error.stack,
      });
    } else {
      logger.debug('Database operation', {
        operation,
        table,
        duration,
      });
    }
  }

  /**
   * Log cache operations
   */
  static cache(operation: string, key: string, hit?: boolean): void {
    logger.debug('Cache operation', {
      operation,
      key,
      hit,
    });
  }
}

// Performance monitoring decorator
export function logPerformance(target: any, propertyName: string, descriptor: PropertyDescriptor): void {
  const method = descriptor.value;

  descriptor.value = async function (...args: any[]) {
    const start = Date.now();
    try {
      const result = await method.apply(this, args);
      const duration = Date.now() - start;
      
      DiscordLogger.performance(`method_${propertyName}`, duration, 'ms');
      
      return result;
    } catch (error) {
      const duration = Date.now() - start;
      
      logger.error(`Method ${propertyName} failed`, {
        duration,
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
      });
      
      throw error;
    }
  };
}

// Export default logger for backward compatibility
export default logger;
