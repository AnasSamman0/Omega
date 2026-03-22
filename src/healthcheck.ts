import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { logger } from '@/utils/logger';

/**
 * Health check endpoint for Docker containers
 */
async function healthCheck(): Promise<void> {
  try {
    // Check database connection
    const dbHealthy = await database.healthCheck();
    
    // Check cache connection
    const cacheHealthy = await cache.healthCheck();
    
    // Overall health
    const healthy = dbHealthy && cacheHealthy;
    
    if (healthy) {
      logger.info('Health check passed');
      process.exit(0);
    } else {
      logger.error('Health check failed', { dbHealthy, cacheHealthy });
      process.exit(1);
    }
  } catch (error) {
    logger.error('Health check error:', error);
    process.exit(1);
  }
}

// Run health check if this file is executed directly
if (import.meta.url === `file://${process.argv[1]}`) {
  healthCheck();
}

export { healthCheck };
