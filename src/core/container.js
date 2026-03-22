/**
 * =============================================================================
 *  Dependency Injection Container
 *  Provides centralized dependency management and service resolution
 * =============================================================================
 */

"use strict";

class Container {
  constructor() {
    this.services = new Map();
    this.singletons = new Map();
    this.factories = new Map();
  }

  /**
   * Register a service as singleton
   * @param {string} name - Service name
   * @param {Function} factory - Service factory function
   * @param {Array} dependencies - Service dependencies
   */
  singleton(name, factory, dependencies = []) {
    this.services.set(name, {
      type: 'singleton',
      factory,
      dependencies,
      instance: null
    });
  }

  /**
   * Register a service as factory (creates new instance each time)
   * @param {string} name - Service name
   * @param {Function} factory - Service factory function
   * @param {Array} dependencies - Service dependencies
   */
  factory(name, factory, dependencies = []) {
    this.services.set(name, {
      type: 'factory',
      factory,
      dependencies
    });
  }

  /**
   * Register a value directly
   * @param {string} name - Service name
   * @param {*} value - Service value
   */
  value(name, value) {
    this.services.set(name, {
      type: 'value',
      value
    });
  }

  /**
   * Resolve a service and its dependencies
   * @param {string} name - Service name
   * @returns {*} Service instance
   */
  resolve(name) {
    const service = this.services.get(name);
    
    if (!service) {
      throw new Error(`Service '${name}' not found in container`);
    }

    switch (service.type) {
      case 'value':
        return service.value;
      
      case 'singleton':
        if (!service.instance) {
          const deps = this.resolveDependencies(service.dependencies);
          service.instance = service.factory(...deps);
        }
        return service.instance;
      
      case 'factory':
        const deps = this.resolveDependencies(service.dependencies);
        return service.factory(...deps);
      
      default:
        throw new Error(`Unknown service type: ${service.type}`);
    }
  }

  /**
   * Resolve an array of dependencies
   * @param {Array} dependencies - Array of dependency names
   * @returns {Array} Resolved dependencies
   */
  resolveDependencies(dependencies) {
    return dependencies.map(dep => this.resolve(dep));
  }

  /**
   * Check if a service is registered
   * @param {string} name - Service name
   * @returns {boolean} True if service exists
   */
  has(name) {
    return this.services.has(name);
  }

  /**
   * Remove a service from container
   * @param {string} name - Service name
   */
  remove(name) {
    this.services.delete(name);
  }

  /**
   * Clear all services
   */
  clear() {
    this.services.clear();
    this.singletons.clear();
    this.factories.clear();
  }

  /**
   * Get all registered service names
   * @returns {Array} Array of service names
   */
  getRegisteredServices() {
    return Array.from(this.services.keys());
  }
}

// Global container instance
const container = new Container();

module.exports = { Container, container };
