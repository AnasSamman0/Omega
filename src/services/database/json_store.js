/**
 * =============================================================================
 *  JSON Database Store Service
 *  Provides asynchronous JSON file operations with caching and validation
 * =============================================================================
 */

"use strict";

const fs = require('fs').promises;
const path = require('path');
const { logger } = require('../../shared/logger');

class JsonStore {
  constructor(dataDir = 'data') {
    this.dataDir = path.resolve(dataDir);
    this.cache = new Map();
    this.locks = new Map();
    this.initialized = false;
  }

  /**
   * Initialize the data directory
   */
  async initialize() {
    if (this.initialized) return;
    
    try {
      await fs.mkdir(this.dataDir, { recursive: true });
      this.initialized = true;
      logger.info(`JsonStore initialized with data directory: ${this.dataDir}`);
    } catch (error) {
      logger.error('Failed to initialize JsonStore:', error);
      throw error;
    }
  }

  /**
   * Get file path for a key
   * @param {string} key - Data key
   * @returns {string} File path
   */
  getFilePath(key) {
    const fileName = `${key}.json`;
    return path.join(this.dataDir, fileName);
  }

  /**
   * Acquire a lock for file operations
   * @param {string} key - Data key
   * @returns {Promise} Lock promise
   */
  async acquireLock(key) {
    if (this.locks.has(key)) {
      await this.locks.get(key);
    }
    
    let resolve;
    const lock = new Promise(r => resolve = r);
    this.locks.set(key, lock);
    
    return () => {
      resolve();
      this.locks.delete(key);
    };
  }

  /**
   * Read data from JSON file
   * @param {string} key - Data key
   * @param {*} defaultValue - Default value if file doesn't exist
   * @returns {*} Parsed data
   */
  async read(key, defaultValue = null) {
    await this.initialize();
    
    // Check cache first
    if (this.cache.has(key)) {
      return this.cache.get(key);
    }
    
    const filePath = this.getFilePath(key);
    const releaseLock = await this.acquireLock(key);
    
    try {
      const data = await fs.readFile(filePath, 'utf8');
      const parsed = JSON.parse(data);
      
      // Cache the result
      this.cache.set(key, parsed);
      
      logger.debug(`Read data from ${key}:`, { size: data.length });
      return parsed;
    } catch (error) {
      if (error.code === 'ENOENT') {
        logger.debug(`File not found for key: ${key}, using default value`);
        return defaultValue;
      }
      
      logger.error(`Failed to read data for key ${key}:`, error);
      throw error;
    } finally {
      releaseLock();
    }
  }

  /**
   * Write data to JSON file
   * @param {string} key - Data key
   * @param {*} data - Data to write
   * @param {object} options - Write options
   */
  async write(key, data, options = {}) {
    await this.initialize();
    
    const filePath = this.getFilePath(key);
    const releaseLock = await this.acquireLock(key);
    
    try {
      const jsonString = JSON.stringify(data, null, options.pretty ? 2 : 0);
      await fs.writeFile(filePath, jsonString, 'utf8');
      
      // Update cache
      this.cache.set(key, data);
      
      logger.debug(`Wrote data to ${key}:`, { size: jsonString.length });
    } catch (error) {
      logger.error(`Failed to write data for key ${key}:`, error);
      throw error;
    } finally {
      releaseLock();
    }
  }

  /**
   * Delete data file
   * @param {string} key - Data key
   */
  async delete(key) {
    await this.initialize();
    
    const filePath = this.getFilePath(key);
    const releaseLock = await this.acquireLock(key);
    
    try {
      await fs.unlink(filePath);
      
      // Remove from cache
      this.cache.delete(key);
      
      logger.debug(`Deleted data file: ${key}`);
    } catch (error) {
      if (error.code !== 'ENOENT') {
        logger.error(`Failed to delete data for key ${key}:`, error);
        throw error;
      }
    } finally {
      releaseLock();
    }
  }

  /**
   * Check if data exists
   * @param {string} key - Data key
   * @returns {boolean} True if data exists
   */
  async exists(key) {
    await this.initialize();
    
    // Check cache first
    if (this.cache.has(key)) {
      return true;
    }
    
    const filePath = this.getFilePath(key);
    
    try {
      await fs.access(filePath);
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Clear cache for a specific key or all keys
   * @param {string} key - Data key (optional)
   */
  clearCache(key = null) {
    if (key) {
      this.cache.delete(key);
      logger.debug(`Cleared cache for key: ${key}`);
    } else {
      this.cache.clear();
      logger.debug('Cleared all cache');
    }
  }

  /**
   * Get all data keys
   * @returns {Array} Array of keys
   */
  async getKeys() {
    await this.initialize();
    
    try {
      const files = await fs.readdir(this.dataDir);
      return files
        .filter(file => file.endsWith('.json'))
        .map(file => file.slice(0, -5)); // Remove .json extension
    } catch (error) {
      logger.error('Failed to read data directory:', error);
      return [];
    }
  }

  /**
   * Backup all data to a directory
   * @param {string} backupDir - Backup directory
   */
  async backup(backupDir) {
    await this.initialize();
    
    const backupPath = path.resolve(backupDir);
    await fs.mkdir(backupPath, { recursive: true });
    
    const keys = await this.getKeys();
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    
    for (const key of keys) {
      const data = await this.read(key);
      const backupFile = path.join(backupPath, `${key}_${timestamp}.json`);
      await fs.writeFile(backupFile, JSON.stringify(data, null, 2));
    }
    
    logger.info(`Backed up ${keys.length} data files to ${backupPath}`);
  }

  /**
   * Get store statistics
   * @returns {object} Store statistics
   */
  getStats() {
    return {
      dataDir: this.dataDir,
      cacheSize: this.cache.size,
      activeLocks: this.locks.size,
      initialized: this.initialized
    };
  }

  /**
   * Destroy JsonStore service
   */
  destroy() {
    this.cache.clear();
    this.locks.clear();
    this.initialized = false;
    logger.info('JsonStore service destroyed');
  }
}

module.exports = { JsonStore };
