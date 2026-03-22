import { logger, DiscordLogger } from './logger';
import { ErrorCodes } from '@/types/errors';

declare const process: any;
declare const require: any;
declare const setInterval: any;
declare const clearInterval: any;
declare const setTimeout: any;
declare const clearTimeout: any;

export class AppError extends Error {
  public readonly code: ErrorCodes;
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly context?: Record<string, any> | undefined;

  constructor(
    message: string,
    code: ErrorCodes = ErrorCodes.INTERNAL_SERVER_ERROR,
    statusCode: number = 500,
    isOperational: boolean = true,
    context?: Record<string, any> | undefined
  ) {
    super(message);
    this.name = this.constructor.name;
    this.code = code;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    this.context = context;

    if (typeof (Error as any).captureStackTrace === 'function') {
      (Error as any).captureStackTrace(this, this.constructor);
    }
  }
}

export class ValidationError extends AppError {
  constructor(message: string, context?: Record<string, any> | undefined) {
    super(message, ErrorCodes.VALIDATION_ERROR, 400, true, context);
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string = 'Authentication failed') {
    super(message, ErrorCodes.AUTHENTICATION_ERROR, 401);
  }
}

export class AuthorizationError extends AppError {
  constructor(message: string = 'Insufficient permissions') {
    super(message, ErrorCodes.AUTHORIZATION_ERROR, 403);
  }
}

export class NotFoundError extends AppError {
  constructor(resource: string, id?: string) {
    const message = id ? `${resource} with id '${id}' not found` : `${resource} not found`;
    super(message, ErrorCodes.NOT_FOUND, 404);
  }
}

export class DatabaseError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, ErrorCodes.DATABASE_ERROR, 500, true, context);
  }
}

export class CacheError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, ErrorCodes.CACHE_ERROR, 500, true, context);
  }
}

export class DiscordAPIError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, ErrorCodes.DISCORD_API_ERROR, 502, true, context);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string = 'Rate limit exceeded') {
    super(message, ErrorCodes.RATE_LIMIT_EXCEEDED, 429);
  }
}

export class ErrorHandler {
  public static handle(error: Error, context?: Record<string, any>): void {
    if (error instanceof AppError) {
      logger.error('Application error:', {
        name: error.name,
        message: error.message,
        code: error.code,
        statusCode: error.statusCode,
        isOperational: error.isOperational,
        context: { ...error.context, ...context },
        stack: error.stack,
      });

      // Log to Discord if it's a critical error
      if (error.statusCode >= 500) {
        DiscordLogger.security('critical_error', 'system', 'global', {
          error: error.message,
          code: error.code,
          context,
        });
      }
    } else {
      logger.error('Unexpected error:', {
        name: error.name,
        message: error.message,
        context,
        stack: error.stack,
      });

      DiscordLogger.security('unexpected_error', 'system', 'global', {
        error: error.message,
        context,
      });
    }
  }

  public static async handleAsync<T>(
    operation: () => Promise<T>,
    context?: Record<string, any>
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      ErrorHandler.handle(error as Error, context);
      throw error;
    }
  }

  public static createErrorBoundary<T extends (...args: any[]) => any>(
    fn: T,
    context?: Record<string, any>
  ): T {
    return (async (...args: any[]) => {
      try {
        return await fn(...args);
      } catch (error) {
        ErrorHandler.handle(error as Error, context);
        throw error;
      }
    }) as T;
  }
}

// Global error handler for unhandled promises
if (typeof process !== 'undefined') {
  process.on('unhandledRejection', (reason: unknown, promise: Promise<unknown>) => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    ErrorHandler.handle(error, { type: 'unhandledRejection', promise });
  });

  // Global error handler for uncaught exceptions
  process.on('uncaughtException', (error: Error) => {
    ErrorHandler.handle(error, { type: 'uncaughtException' });
    if (typeof process !== 'undefined') {
      process.exit(1);
    }
  });
}
