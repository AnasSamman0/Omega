// Re-export all services for easy importing
export * from './analytics';
export * from './monitoring';

declare const require: any;

// Service registry for dependency injection
export interface ServiceRegistry {
  analytics: any;
  monitoring: any;
}

export class ServiceRegistryImpl implements ServiceRegistry {
  public readonly analytics = require('./analytics').analytics;
  public readonly monitoring = require('./monitoring').monitoring;
}

export const services = new ServiceRegistryImpl();
