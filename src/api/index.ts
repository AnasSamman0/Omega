import { logger } from '@/utils/logger';
import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { analytics } from '../services/analytics';
import { monitoring } from '../services/monitoring';
import { config } from '@/config';

declare const process: any;
declare const require: any;

export interface APIContext {
  request: any;
  reply: any;
}

export class APIServer {
  private app: any;
  private isRunning = false;

  constructor() {
    this.app = require('fastify')({
      logger: false, // Use our own logger
      trustProxy: true,
    });

    this.setupMiddleware();
    this.setupRoutes();
  }

  public getApp(): any {
    return this.app;
  }

  private setupMiddleware(): void {
    // CORS
    this.app.register(require('@fastify/cors'), {
      origin: true,
      credentials: true,
    });

    // Rate limiting
    this.app.register(require('@fastify/rate-limit'), {
      max: 100,
      timeWindow: '1 minute',
      errorResponseBuilder: (req: any, context: any) => ({
        statusCode: 429,
        error: 'Too Many Requests',
        message: `Rate limit exceeded, retry in ${context.after}`,
      }),
    });

    // Request logging
    this.app.addHook('onRequest', async (request: any, reply: any) => {
      const start = Date.now();
      
      request.log.info({
        method: request.method,
        url: request.url,
        userAgent: request.headers['user-agent'],
        ip: request.ip,
      });

      reply.addHook('onSend', async () => {
        const duration = Date.now() - start;
        request.log.info({
          method: request.method,
          url: request.url,
          statusCode: reply.statusCode,
          duration,
        });
      });
    });

    // Error handling
    this.app.setErrorHandler(async (error: any, request: any, reply: any) => {
      logger.error('API Error:', {
        error: error.message,
        stack: error.stack,
        url: request.url,
        method: request.method,
      });

      // Track error in analytics
      await analytics.trackError(error, {
        url: request.url,
        method: request.method,
        ip: request.ip,
      });

      return reply.status(500).send({
        error: 'Internal Server Error',
        message: config.app.isDev ? error.message : 'Something went wrong',
        timestamp: new Date().toISOString(),
      });
    });

    // Health check endpoint
    this.app.get('/health', async (request, reply) => {
      try {
        const health = await monitoring.performHealthCheck();
        const statusCode = health.status === 'healthy' ? 200 : 
                          health.status === 'degraded' ? 200 : 503;
        
        return reply.status(statusCode).send(health);
      } catch (error) {
        logger.error('Health check failed:', error);
        return reply.status(503).send({
          status: 'unhealthy',
          timestamp: new Date().toISOString(),
          error: 'Health check failed',
        });
      }
    });

    // Metrics endpoint
    this.app.get('/metrics', async (request, reply) => {
      try {
        const metrics = await monitoring.getPerformanceMetrics();
        return reply.send(metrics);
      } catch (error) {
        logger.error('Failed to get metrics:', error);
        return reply.status(500).send({
          error: 'Failed to get metrics',
          timestamp: new Date().toISOString(),
        });
      }
    });
  }

  private setupRoutes(): void {
    // API v1 routes
    this.app.register(async function (fastify) {
      // Bot statistics
      fastify.get('/stats', async (request, reply) => {
        try {
          const stats = await analytics.getMetrics();
          return reply.send(stats);
        } catch (error) {
          logger.error('Failed to get stats:', error);
          return reply.status(500).send({
            error: 'Failed to get statistics',
            timestamp: new Date().toISOString(),
          });
        }
      });

      // Guild statistics
      fastify.get('/guilds/:guildId/stats', async (request, reply) => {
        try {
          const { guildId } = request.params as { guildId: string };
          const stats = await analytics.getGuildMetrics(guildId);
          return reply.send(stats);
        } catch (error) {
          logger.error('Failed to get guild stats:', error);
          return reply.status(500).send({
            error: 'Failed to get guild statistics',
            timestamp: new Date().toISOString(),
          });
        }
      });

      // Command statistics
      fastify.get('/commands/stats', async (request, reply) => {
        try {
          const stats = await analytics.getCommandStats();
          return reply.send(stats);
        } catch (error) {
          logger.error('Failed to get command stats:', error);
          return reply.status(500).send({
            error: 'Failed to get command statistics',
            timestamp: new Date().toISOString(),
          });
        }
      });

      // System alerts
      fastify.get('/alerts', async (request, reply) => {
        try {
          const alerts = await monitoring.getAlerts();
          return reply.send(alerts);
        } catch (error) {
          logger.error('Failed to get alerts:', error);
          return reply.status(500).send({
            error: 'Failed to get alerts',
            timestamp: new Date().toISOString(),
          });
        }
      });

      // System metrics
      fastify.get('/system', async (request, reply) => {
        try {
          const metrics = await monitoring.getSystemMetrics();
          return reply.send(metrics);
        } catch (error) {
          logger.error('Failed to get system metrics:', error);
          return reply.status(500).send({
            error: 'Failed to get system metrics',
            timestamp: new Date().toISOString(),
          });
        }
      });

      // Analytics event tracking
      fastify.post('/analytics/events', {
        schema: {
          body: {
            type: 'object',
            required: ['type'],
            properties: {
              type: { type: 'string' },
              guildId: { type: 'string' },
              userId: { type: 'string' },
              data: { type: 'object' },
            },
          },
        },
      }, async (request, reply) => {
        try {
          const event = request.body as any;
          await analytics.trackEvent(event);
          return reply.status(201).send({
            message: 'Event tracked successfully',
            timestamp: new Date().toISOString(),
          });
        } catch (error) {
          logger.error('Failed to track event:', error);
          return reply.status(500).send({
            error: 'Failed to track event',
            timestamp: new Date().toISOString(),
          });
        }
      });

    }, { prefix: '/api/v1' });
  }

  public async start(port: number = config.app.port): Promise<void> {
    if (this.isRunning) {
      logger.warn('API server is already running');
      return;
    }

    try {
      await this.app.listen({ port, host: '0.0.0.0' });
      this.isRunning = true;
      logger.info(`API server started on port ${port}`);
    } catch (error) {
      logger.error('Failed to start API server:', error);
      throw error;
    }
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      await this.app.close();
      this.isRunning = false;
      logger.info('API server stopped');
    } catch (error) {
      logger.error('Failed to stop API server:', error);
    }
  }

  public getApp(): FastifyInstance {
    return this.app;
  }

  public isServerRunning(): boolean {
    return this.isRunning;
  }
}

// API server singleton
export const apiServer = new APIServer();
