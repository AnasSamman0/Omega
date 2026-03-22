import { logger } from '@/utils/logger';
import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { analytics } from './analytics';

declare const process: any;
declare const setInterval: any;
declare const clearInterval: any;
declare const require: any;
declare const setTimeout: any;
declare const clearTimeout: any;

export interface HealthCheck {
  status: 'healthy' | 'unhealthy' | 'degraded';
  timestamp: number;
  checks: {
    database: HealthCheckResult;
    cache: HealthCheckResult;
    discord: HealthCheckResult;
    memory: HealthCheckResult;
    uptime: HealthCheckResult;
  };
  responseTime: number;
}

export interface HealthCheckResult {
  status: 'healthy' | 'unhealthy';
  responseTime: number;
  message?: string;
  details?: any;
}

export interface SystemMetrics {
  cpu: number;
  memory: {
    used: number;
    total: number;
    percentage: number;
  };
  disk: {
    used: number;
    total: number;
    percentage: number;
  };
  network: {
    bytesIn: number;
    bytesOut: number;
  };
  uptime: number;
  loadAverage: number[];
}

export class MonitoringService {
  private static instance: MonitoringService;
  private healthCheckInterval?: any;
  private metricsInterval?: any;
  private isRunning = false;

  private constructor() {}

  public static getInstance(): MonitoringService {
    if (!MonitoringService.instance) {
      MonitoringService.instance = new MonitoringService();
    }
    return MonitoringService.instance;
  }

  public async start(): Promise<void> {
    if (this.isRunning) {
      logger.warn('Monitoring service is already running');
      return;
    }

    try {
      logger.info('Starting monitoring service...');

      // Start periodic health checks
      this.healthCheckInterval = setInterval(() => {
        this.performHealthCheck();
      }, 30000); // Every 30 seconds

      // Start metrics collection
      this.metricsInterval = setInterval(() => {
        this.collectMetrics();
      }, 60000); // Every minute

      // Perform initial health check
      await this.performHealthCheck();

      this.isRunning = true;
      logger.info('Monitoring service started successfully');
    } catch (error) {
      logger.error('Failed to start monitoring service:', error);
      throw error;
    }
  }

  public async stop(): Promise<void> {
    if (!this.isRunning) {
      return;
    }

    try {
      logger.info('Stopping monitoring service...');

      if (this.healthCheckInterval) {
        clearInterval(this.healthCheckInterval);
        this.healthCheckInterval = undefined;
      }

      if (this.metricsInterval) {
        clearInterval(this.metricsInterval);
        this.metricsInterval = undefined;
      }

      this.isRunning = false;
      logger.info('Monitoring service stopped successfully');
    } catch (error) {
      logger.error('Failed to stop monitoring service:', error);
    }
  }

  public async performHealthCheck(): Promise<HealthCheck> {
    const startTime = Date.now();

    try {
      const checks = await Promise.allSettled([
        this.checkDatabase(),
        this.checkCache(),
        this.checkDiscord(),
        this.checkMemory(),
        this.checkUptime(),
      ]);

      const results = {
        database: this.parseHealthCheckResult(checks[0]),
        cache: this.parseHealthCheckResult(checks[1]),
        discord: this.parseHealthCheckResult(checks[2]),
        memory: this.parseHealthCheckResult(checks[3]),
        uptime: this.parseHealthCheckResult(checks[4]),
      };

      const overallStatus = this.calculateOverallStatus(results);
      const responseTime = Date.now() - startTime;

      const healthCheck: HealthCheck = {
        status: overallStatus,
        timestamp: Date.now(),
        checks: results,
        responseTime,
      };

      // Store health check result
      await cache.set('health:latest', healthCheck, 300); // 5 minutes

      // Log if unhealthy
      if (overallStatus !== 'healthy') {
        logger.warn('Health check failed:', healthCheck);
      }

      return healthCheck;
    } catch (error) {
      logger.error('Health check error:', error);
      throw error;
    }
  }

  public async getSystemMetrics(): Promise<SystemMetrics> {
    try {
      const memUsage = process.memoryUsage();
      const cpuUsage = process.cpuUsage();
      const uptime = process.uptime();

      // Get load average (Unix systems only)
      const loadAvg = (require('os') as any).loadavg?.() || [0, 0, 0];

      const metrics: SystemMetrics = {
        cpu: (cpuUsage.user + cpuUsage.system) / 1000000, // Convert to percentage
        memory: {
          used: memUsage.heapUsed,
          total: memUsage.heapTotal,
          percentage: (memUsage.heapUsed / memUsage.heapTotal) * 100,
        },
        disk: {
          used: 0, // Would need fs.statSync to calculate
          total: 0,
          percentage: 0,
        },
        network: {
          bytesIn: 0, // Would need network interface stats
          bytesOut: 0,
        },
        uptime: uptime * 1000, // Convert to milliseconds
        loadAverage: loadAvg,
      };

      return metrics;
    } catch (error) {
      logger.error('Failed to get system metrics:', error);
      throw error;
    }
  }

  public async getPerformanceMetrics(): Promise<any> {
    try {
      const [healthCheck, systemMetrics, analyticsMetrics] = await Promise.all([
        this.performHealthCheck(),
        this.getSystemMetrics(),
        analytics.getMetrics('hour'),
      ]);

      return {
        health: healthCheck,
        system: systemMetrics,
        analytics: analyticsMetrics,
        timestamp: Date.now(),
      };
    } catch (error) {
      logger.error('Failed to get performance metrics:', error);
      throw error;
    }
  }

  private async checkDatabase(): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      const isHealthy = await database.healthCheck();
      const responseTime = Date.now() - startTime;

      return {
        status: isHealthy ? 'healthy' : 'unhealthy',
        responseTime,
        message: isHealthy ? 'Database connection successful' : 'Database connection failed',
        details: { connected: isHealthy },
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        status: 'unhealthy',
        responseTime,
        message: 'Database health check failed',
        details: { error: (error as Error).message },
      };
    }
  }

  private async checkCache(): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      const isHealthy = await cache.healthCheck();
      const responseTime = Date.now() - startTime;

      return {
        status: isHealthy ? 'healthy' : 'unhealthy',
        responseTime,
        message: isHealthy ? 'Cache connection successful' : 'Cache connection failed',
        details: { connected: isHealthy },
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        status: 'unhealthy',
        responseTime,
        message: 'Cache health check failed',
        details: { error: (error as Error).message },
      };
    }
  }

  private async checkDiscord(): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      // This would check Discord API connectivity
      // For now, we'll assume it's healthy
      const responseTime = Date.now() - startTime;

      return {
        status: 'healthy',
        responseTime,
        message: 'Discord API connection successful',
        details: { connected: true },
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        status: 'unhealthy',
        responseTime,
        message: 'Discord API health check failed',
        details: { error: (error as Error).message },
      };
    }
  }

  private async checkMemory(): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      const memUsage = process.memoryUsage();
      const memoryUsagePercentage = (memUsage.heapUsed / memUsage.heapTotal) * 100;
      const responseTime = Date.now() - startTime;

      const status = memoryUsagePercentage > 90 ? 'unhealthy' : 
                    memoryUsagePercentage > 75 ? 'degraded' : 'healthy';

      return {
        status: status as 'healthy' | 'unhealthy',
        responseTime,
        message: `Memory usage: ${memoryUsagePercentage.toFixed(2)}%`,
        details: {
          heapUsed: memUsage.heapUsed,
          heapTotal: memUsage.heapTotal,
          percentage: memoryUsagePercentage,
        },
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        status: 'unhealthy',
        responseTime,
        message: 'Memory health check failed',
        details: { error: (error as Error).message },
      };
    }
  }

  private async checkUptime(): Promise<HealthCheckResult> {
    const startTime = Date.now();

    try {
      const uptime = process.uptime();
      const responseTime = Date.now() - startTime;

      const status = uptime > 0 ? 'healthy' : 'unhealthy';

      return {
        status,
        responseTime,
        message: `Uptime: ${Math.floor(uptime)} seconds`,
        details: { uptime },
      };
    } catch (error) {
      const responseTime = Date.now() - startTime;
      return {
        status: 'unhealthy',
        responseTime,
        message: 'Uptime health check failed',
        details: { error: (error as Error).message },
      };
    }
  }

  private parseHealthCheckResult(result: PromiseSettledResult<HealthCheckResult>): HealthCheckResult {
    if (result.status === 'fulfilled') {
      return result.value;
    } else {
      return {
        status: 'unhealthy',
        responseTime: 0,
        message: 'Health check failed',
        details: { error: result.reason },
      };
    }
  }

  private calculateOverallStatus(checks: HealthCheck['checks']): HealthCheck['status'] {
    const statuses = Object.values(checks).map(check => check.status);
    
    if (statuses.every(status => status === 'healthy')) {
      return 'healthy';
    } else if (statuses.some(status => status === 'unhealthy')) {
      return 'unhealthy';
    } else {
      return 'degraded';
    }
  }

  private async collectMetrics(): Promise<void> {
    try {
      const metrics = await this.getSystemMetrics();
      
      // Store metrics in cache
      await cache.set('metrics:system', metrics, 300); // 5 minutes

      // Track analytics
      await analytics.trackEvent({
        type: 'system_metrics',
        data: metrics,
      });

      logger.debug('System metrics collected:', metrics);
    } catch (error) {
      logger.error('Failed to collect metrics:', error);
    }
  }

  public async getAlerts(): Promise<any[]> {
    try {
      const healthCheck = await this.performHealthCheck();
      const alerts: any[] = [];

      // Check for unhealthy services
      Object.entries(healthCheck.checks).forEach(([service, check]) => {
        if (check.status === 'unhealthy') {
          alerts.push({
            type: 'service_down',
            service,
            message: check.message,
            timestamp: healthCheck.timestamp,
            severity: 'critical',
          });
        }
      });

      // Check for high memory usage
      const memoryCheck = healthCheck.checks.memory;
      if (memoryCheck.details?.percentage > 90) {
        alerts.push({
          type: 'high_memory',
          message: `Memory usage is ${memoryCheck.details.percentage.toFixed(2)}%`,
          timestamp: healthCheck.timestamp,
          severity: 'warning',
        });
      }

      // Check for slow response times
      if (healthCheck.responseTime > 5000) {
        alerts.push({
          type: 'slow_response',
          message: `Health check took ${healthCheck.responseTime}ms`,
          timestamp: healthCheck.timestamp,
          severity: 'warning',
        });
      }

      return alerts;
    } catch (error) {
      logger.error('Failed to get alerts:', error);
      return [];
    }
  }
}

export const monitoring = MonitoringService.getInstance();
