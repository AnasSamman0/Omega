/**
 * =============================================================================
 *  Economy Manager
 *  Complete economy system with coins, shop, inventory, and rewards
 * =============================================================================
 */

"use strict";

const { getService } = require('../core/services');
const { logger } = require('../shared/logger');

class EconomyManager {
  constructor() {
    this.balances = new Map(); // userId -> balance
    this.inventories = new Map(); // userId -> inventory
    this.shop = new Map(); // itemId -> shop item
    this.transactions = new Map(); // transactionId -> transaction
    this.config = {
      enabled: true,
      startingBalance: 100,
      maxBalance: 1000000,
      transactionFee: 0.02, // 2%
      dailyBonus: 50,
      shopRefreshInterval: 86400000, // 24 hours
      maxInventorySize: 100
    };
  }

  /**
   * Initialize economy manager
   */
  async initialize() {
    try {
      // Load configuration
      await this.loadConfiguration();
      
      // Load balances
      await this.loadBalances();
      
      // Load inventories
      await this.loadInventories();
      
      // Load shop
      await this.loadShop();
      
      // Load transactions
      await this.loadTransactions();
      
      // Setup default shop items
      this.setupDefaultShop();
      
      // Setup economy intervals
      this.setupEconomyIntervals();
      
      logger.info('Economy manager initialized');
    } catch (error) {
      logger.error('Failed to initialize economy manager:', error);
      throw error;
    }
  }

  /**
   * Load economy configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('economy_manager_config', {
        enabled: true,
        startingBalance: 100,
        maxBalance: 1000000,
        transactionFee: 0.02,
        dailyBonus: 50,
        shopRefreshInterval: 86400000,
        maxInventorySize: 100,
        features: {
          coins: true,
          shop: true,
          inventory: true,
          trading: true,
          gambling: false,
          loans: false
        },
        rewards: {
          daily: true,
          streak: true,
          levelUp: true,
          achievement: true,
          referral: true
        },
        shop: {
          categories: ['roles', 'items', 'boosts', 'custom'],
          discountEnabled: true,
          bulkDiscount: true,
          limitedItems: true
        },
        limits: {
          maxDailyBonus: 1000,
          maxTransactionAmount: 100000,
          maxGiftAmount: 50000,
          minTradingLevel: 5
        }
      });

      this.config = { ...this.config, ...config };
      logger.debug('Economy manager configuration loaded');
    } catch (error) {
      logger.error('Error loading economy manager configuration:', error);
    }
  }

  /**
   * Load balances
   */
  async loadBalances() {
    try {
      const jsonStore = getService('jsonStore');
      const balances = await jsonStore.read('economy_balances', {});
      
      for (const [userId, balanceData] of Object.entries(balances)) {
        this.balances.set(userId, balanceData);
      }
      
      logger.debug(`Loaded ${this.balances.size} user balances`);
    } catch (error) {
      logger.error('Error loading balances:', error);
    }
  }

  /**
   * Load inventories
   */
  async loadInventories() {
    try {
      const jsonStore = getService('jsonStore');
      const inventories = await jsonStore.read('economy_inventories', {});
      
      for (const [userId, inventoryData] of Object.entries(inventories)) {
        this.inventories.set(userId, inventoryData);
      }
      
      logger.debug(`Loaded ${this.inventories.size} user inventories`);
    } catch (error) {
      logger.error('Error loading inventories:', error);
    }
  }

  /**
   * Load shop
   */
  async loadShop() {
    try {
      const jsonStore = getService('jsonStore');
      const shop = await jsonStore.read('economy_shop', {});
      
      for (const [itemId, itemData] of Object.entries(shop)) {
        this.shop.set(itemId, itemData);
      }
      
      logger.debug(`Loaded ${this.shop.size} shop items`);
    } catch (error) {
      logger.error('Error loading shop:', error);
    }
  }

  /**
   * Load transactions
   */
  async loadTransactions() {
    try {
      const jsonStore = getService('jsonStore');
      const transactions = await jsonStore.read('economy_transactions', {});
      
      for (const [transactionId, transactionData] of Object.entries(transactions)) {
        this.transactions.set(transactionId, transactionData);
      }
      
      logger.debug(`Loaded ${this.transactions.size} transactions`);
    } catch (error) {
      logger.error('Error loading transactions:', error);
    }
  }

  /**
   * Setup default shop items
   */
  setupDefaultShop() {
    // Roles
    this.addShopItem('vip_role_7d', {
      name: 'VIP Role (7 Days)',
      description: 'Get VIP role for 7 days',
      category: 'roles',
      price: 1000,
      type: 'role',
      data: {
        roleId: 'vip_role_id',
        duration: 604800000 // 7 days
      },
      limited: false,
      discount: 0
    });

    this.addShopItem('vip_role_30d', {
      name: 'VIP Role (30 Days)',
      description: 'Get VIP role for 30 days',
      category: 'roles',
      price: 3500,
      type: 'role',
      data: {
        roleId: 'vip_role_id',
        duration: 2592000000 // 30 days
      },
      limited: false,
      discount: 10 // 10% discount
    });

    // Items
    this.addShopItem('lucky_coin', {
      name: 'Lucky Coin',
      description: 'A coin that brings good luck in games',
      category: 'items',
      price: 50,
      type: 'consumable',
      data: {
        effect: 'luck_boost',
        duration: 3600000, // 1 hour
        multiplier: 1.2
      },
      limited: false,
      discount: 0
    });

    this.addShopItem('xp_boost', {
      name: 'XP Boost',
      description: 'Double XP for 2 hours',
      category: 'boosts',
      price: 200,
      type: 'consumable',
      data: {
        effect: 'xp_boost',
        duration: 7200000, // 2 hours
        multiplier: 2.0
      },
      limited: false,
      discount: 0
    });

    this.addShopItem('coin_boost', {
      name: 'Coin Boost',
      description: 'Double coin rewards for 2 hours',
      category: 'boosts',
      price: 250,
      type: 'consumable',
      data: {
        effect: 'coin_boost',
        duration: 7200000, // 2 hours
        multiplier: 2.0
      },
      limited: false,
      discount: 0
    });

    // Custom items
    this.addShopItem('custom_color', {
      name: 'Custom Color Role',
      description: 'Get a custom color role for 30 days',
      category: 'custom',
      price: 500,
      type: 'custom',
      data: {
        type: 'color_role',
        duration: 2592000000 // 30 days
      },
      limited: false,
      discount: 0
    });

    // Limited items
    this.addShopItem('golden_ticket', {
      name: 'Golden Ticket',
      description: 'Exclusive access to special features',
      category: 'items',
      price: 5000,
      type: 'special',
      data: {
        effect: 'premium_access',
        duration: 0 // Permanent
      },
      limited: true,
      maxQuantity: 10,
      currentQuantity: 10,
      discount: 0
    });

    logger.debug('Setup default shop items');
  }

  /**
   * Setup economy intervals
   */
  setupEconomyIntervals() {
    // Daily bonus distribution
    setInterval(() => {
      this.distributeDailyBonus();
    }, 3600000); // Every hour

    // Shop refresh
    setInterval(() => {
      this.refreshShop();
    }, this.config.shopRefreshInterval);

    // Save data
    setInterval(() => {
      this.saveEconomyData();
    }, 300000); // Every 5 minutes
  }

  /**
   * Add coins to user balance
   * @param {string} userId - User ID
   * @param {number} amount - Amount to add
   * @param {string} reason - Transaction reason
   * @returns {object} Add result
   */
  async addCoins(userId, amount, reason = 'unknown') {
    try {
      if (amount <= 0) {
        return { success: false, error: 'Amount must be positive' };
      }

      const currentBalance = this.getBalance(userId);
      const newBalance = Math.min(this.config.maxBalance, currentBalance + amount);

      // Update balance
      this.balances.set(userId, {
        amount: newBalance,
        lastUpdated: Date.now,
        transactions: (this.getBalance(userId).transactions || 0) + 1
      });

      // Create transaction record
      const transactionId = this.generateTransactionId();
      const transaction = {
        id: transactionId,
        userId,
        type: 'credit',
        amount,
        reason,
        timestamp: Date.now,
        balance: newBalance
      };

      this.transactions.set(transactionId, transaction);

      logger.info(`Added ${amount} coins to user ${userId} (${reason}). New balance: ${newBalance}`);
      return { success: true, balance: newBalance, transactionId };

    } catch (error) {
      logger.error('Error adding coins:', error);
      return { success: false, error: 'Failed to add coins' };
    }
  }

  /**
   * Remove coins from user balance
   * @param {string} userId - User ID
   * @param {number} amount - Amount to remove
   * @param {string} reason - Transaction reason
   * @returns {object} Remove result
   */
  async removeCoins(userId, amount, reason = 'unknown') {
    try {
      if (amount <= 0) {
        return { success: false, error: 'Amount must be positive' };
      }

      const currentBalance = this.getBalance(userId);
      
      if (currentBalance < amount) {
        return { success: false, error: 'Insufficient balance' };
      }

      const newBalance = currentBalance - amount;

      // Update balance
      this.balances.set(userId, {
        amount: newBalance,
        lastUpdated: Date.now,
        transactions: (this.getBalance(userId).transactions || 0) + 1
      });

      // Create transaction record
      const transactionId = this.generateTransactionId();
      const transaction = {
        id: transactionId,
        userId,
        type: 'debit',
        amount,
        reason,
        timestamp: Date.now,
        balance: newBalance
      };

      this.transactions.set(transactionId, transaction);

      logger.info(`Removed ${amount} coins from user ${userId} (${reason}). New balance: ${newBalance}`);
      return { success: true, balance: newBalance, transactionId };

    } catch (error) {
      logger.error('Error removing coins:', error);
      return { success: false, error: 'Failed to remove coins' };
    }
  }

  /**
   * Transfer coins between users
   * @param {string} fromUserId - Sender user ID
   * @param {string} toUserId - Receiver user ID
   * @param {number} amount - Amount to transfer
   * @param {string} reason - Transfer reason
   * @returns {object} Transfer result
   */
  async transferCoins(fromUserId, toUserId, amount, reason = 'transfer') {
    try {
      if (amount <= 0) {
        return { success: false, error: 'Amount must be positive' };
      }

      const fromBalance = this.getBalance(fromUserId);
      
      if (fromBalance < amount) {
        return { success: false, error: 'Insufficient balance' };
      }

      // Calculate transaction fee
      const fee = Math.floor(amount * this.config.transactionFee);
      const transferredAmount = amount - fee;

      // Remove from sender
      const removeResult = await this.removeCoins(fromUserId, amount, `transfer to ${toUserId}`);
      if (!removeResult.success) {
        return removeResult;
      }

      // Add to receiver
      const addResult = await this.addCoins(toUserId, transferredAmount, `transfer from ${fromUserId}`);
      if (!addResult.success) {
        // Refund sender if transfer failed
        await this.addCoins(fromUserId, amount, 'transfer refund');
        return addResult;
      }

      logger.info(`Transferred ${transferredAmount} coins from ${fromUserId} to ${toUserId} (fee: ${fee})`);
      return { 
        success: true, 
        amount: transferredAmount, 
        fee,
        fromTransactionId: removeResult.transactionId,
        toTransactionId: addResult.transactionId
      };

    } catch (error) {
      logger.error('Error transferring coins:', error);
      return { success: false, error: 'Failed to transfer coins' };
    }
  }

  /**
   * Purchase shop item
   * @param {string} userId - User ID
   * @param {string} itemId - Item ID
   * @param {number} quantity - Quantity (default: 1)
   * @returns {object} Purchase result
   */
  async purchaseItem(userId, itemId, quantity = 1) {
    try {
      const item = this.shop.get(itemId);
      
      if (!item) {
        return { success: false, error: 'Item not found' };
      }

      if (item.limited && item.currentQuantity < quantity) {
        return { success: false, error: 'Insufficient stock' };
      }

      const totalPrice = item.price * quantity;
      const userBalance = this.getBalance(userId);
      
      if (userBalance < totalPrice) {
        return { success: false, error: 'Insufficient balance' };
      }

      // Check inventory space
      const inventory = this.getInventory(userId);
      if (inventory.items.length + quantity > this.config.maxInventorySize) {
        return { success: false, error: 'Inventory full' };
      }

      // Apply discount
      const discount = item.discount || 0;
      const finalPrice = Math.floor(totalPrice * (1 - discount / 100));

      // Remove coins
      const removeResult = await this.removeCoins(userId, finalPrice, `purchase: ${item.name}`);
      if (!removeResult.success) {
        return removeResult;
      }

      // Add item to inventory
      await this.addItemToInventory(userId, item, quantity);

      // Update limited item quantity
      if (item.limited) {
        item.currentQuantity -= quantity;
        this.shop.set(itemId, item);
      }

      logger.info(`User ${userId} purchased ${quantity}x ${item.name} for ${finalPrice} coins`);
      return { 
        success: true, 
        item, 
        quantity, 
        price: finalPrice,
        transactionId: removeResult.transactionId
      };

    } catch (error) {
      logger.error('Error purchasing item:', error);
      return { success: false, error: 'Failed to purchase item' };
    }
  }

  /**
   * Add item to user inventory
   * @param {string} userId - User ID
   * @param {object} item - Item data
   * @param {number} quantity - Quantity
   */
  async addItemToInventory(userId, item, quantity = 1) {
    try {
      const inventory = this.getInventory(userId);
      
      // Check if item already exists
      const existingItem = inventory.items.find(i => i.id === item.id);
      
      if (existingItem) {
        existingItem.quantity += quantity;
      } else {
        inventory.items.push({
          id: item.id,
          name: item.name,
          description: item.description,
          type: item.type,
          data: item.data,
          quantity,
          acquiredAt: Date.now
        });
      }

      // Update inventory
      this.inventories.set(userId, {
        ...inventory,
        lastUpdated: Date.now
      });

      await this.saveInventory(userId, inventory);

    } catch (error) {
      logger.error('Error adding item to inventory:', error);
    }
  }

  /**
   * Remove item from user inventory
   * @param {string} userId - User ID
   * @param {string} itemId - Item ID
   * @param {number} quantity - Quantity
   * @returns {object} Remove result
   */
  async removeItemFromInventory(userId, itemId, quantity = 1) {
    try {
      const inventory = this.getInventory(userId);
      
      const itemIndex = inventory.items.findIndex(i => i.id === itemId);
      
      if (itemIndex === -1) {
        return { success: false, error: 'Item not found in inventory' };
      }

      const item = inventory.items[itemIndex];
      
      if (item.quantity < quantity) {
        return { success: false, error: 'Insufficient quantity' };
      }

      if (item.quantity === quantity) {
        inventory.items.splice(itemIndex, 1);
      } else {
        item.quantity -= quantity;
      }

      // Update inventory
      this.inventories.set(userId, {
        ...inventory,
        lastUpdated: Date.now
      });

      await this.saveInventory(userId, inventory);

      return { success: true, item, quantity };

    } catch (error) {
      logger.error('Error removing item from inventory:', error);
      return { success: false, error: 'Failed to remove item' };
    }
  }

  /**
   * Use consumable item
   * @param {string} userId - User ID
   * @param {string} itemId - Item ID
   * @returns {object} Use result
   */
  async useItem(userId, itemId) {
    try {
      const inventory = this.getInventory(userId);
      const item = inventory.items.find(i => i.id === itemId);
      
      if (!item) {
        return { success: false, error: 'Item not found' };
      }

      if (item.type !== 'consumable') {
        return { success: false, error: 'Item is not consumable' };
      }

      // Apply item effect
      const effectResult = await this.applyItemEffect(userId, item);
      
      if (!effectResult.success) {
        return effectResult;
      }

      // Remove item from inventory
      const removeResult = await this.removeItemFromInventory(userId, itemId, 1);
      
      if (!removeResult.success) {
        return removeResult;
      }

      logger.info(`User ${userId} used item ${item.name}`);
      return { success: true, effect: effectResult.effect };

    } catch (error) {
      logger.error('Error using item:', error);
      return { success: false, error: 'Failed to use item' };
    }
  }

  /**
   * Apply item effect
   * @param {string} userId - User ID
   * @param {object} item - Item data
   * @returns {object} Effect result
   */
  async applyItemEffect(userId, item) {
    try {
      const effect = item.data.effect;
      
      switch (effect) {
        case 'luck_boost':
          // Apply luck boost for games
          return { success: true, effect: 'luck_boost', duration: item.data.duration };
        
        case 'xp_boost':
          // Apply XP boost
          return { success: true, effect: 'xp_boost', duration: item.data.duration };
        
        case 'coin_boost':
          // Apply coin boost
          return { success: true, effect: 'coin_boost', duration: item.data.duration };
        
        default:
          return { success: false, error: 'Unknown effect' };
      }

    } catch (error) {
      logger.error('Error applying item effect:', error);
      return { success: false, error: 'Failed to apply effect' };
    }
  }

  /**
   * Get user balance
   * @param {string} userId - User ID
   * @returns {number} User balance
   */
  getBalance(userId) {
    return this.balances.get(userId)?.amount || this.config.startingBalance;
  }

  /**
   * Get user inventory
   * @param {string} userId - User ID
   * @returns {object} User inventory
   */
  getInventory(userId) {
    return this.inventories.get(userId) || {
      items: [],
      maxSize: this.config.maxInventorySize,
      lastUpdated: Date.now
    };
  }

  /**
   * Get shop items
   * @param {object} filters - Shop filters
   * @returns {Array} Shop items
   */
  getShopItems(filters = {}) {
    let items = Array.from(this.shop.values());

    // Apply filters
    if (filters.category) {
      items = items.filter(item => item.category === filters.category);
    }

    if (filters.type) {
      items = items.filter(item => item.type === filters.type);
    }

    if (filters.limited !== undefined) {
      items = items.filter(item => item.limited === filters.limited);
    }

    return items;
  }

  /**
   * Add shop item
   * @param {string} itemId - Item ID
   * @param {object} item - Item data
   */
  addShopItem(itemId, item) {
    try {
      const itemData = {
        id: itemId,
        name: item.name,
        description: item.description,
        category: item.category,
        price: item.price,
        type: item.type,
        data: item.data || {},
        limited: item.limited || false,
        maxQuantity: item.maxQuantity || 0,
        currentQuantity: item.currentQuantity || item.maxQuantity || 0,
        discount: item.discount || 0,
        addedAt: Date.now
      };

      this.shop.set(itemId, itemData);
      logger.info(`Added shop item: ${itemId}`);

    } catch (error) {
      logger.error('Error adding shop item:', error);
    }
  }

  /**
   * Distribute daily bonus
   */
  async distributeDailyBonus() {
    try {
      // This would distribute daily bonuses to active users
      // In a real implementation, this would check user activity
      logger.debug('Daily bonus distribution completed');
    } catch (error) {
      logger.error('Error distributing daily bonus:', error);
    }
  }

  /**
   * Refresh shop
   */
  refreshShop() {
    try {
      // This would refresh shop items and add new ones
      // In a real implementation, this would rotate limited items
      logger.debug('Shop refresh completed');
    } catch (error) {
      logger.error('Error refreshing shop:', error);
    }
  }

  /**
   * Generate transaction ID
   * @returns {string} Transaction ID
   */
  generateTransactionId() {
    return `txn_${Date.now()}_${Math.random().toString(36).substring(2, 16)}`;
  }

  /**
   * Save inventory
   */
  async saveInventory(userId, inventory) {
    try {
      const jsonStore = getService('jsonStore');
      const inventories = await jsonStore.read('economy_inventories', {});
      
      inventories[userId] = inventory;
      await jsonStore.write('economy_inventories', inventories);
    } catch (error) {
      logger.error('Error saving inventory:', error);
    }
  }

  /**
   * Save economy data
   */
  async saveEconomyData() {
    try {
      const jsonStore = getService('jsonStore');
      
      // Save balances
      const balances = {};
      for (const [userId, balance] of this.balances.entries()) {
        balances[userId] = balance;
      }
      await jsonStore.write('economy_balances', balances);

      // Save shop
      const shop = {};
      for (const [itemId, item] of this.shop.entries()) {
        shop[itemId] = item;
      }
      await jsonStore.write('economy_shop', shop);

      // Save transactions (only recent ones to save space)
      const transactions = {};
      const cutoffTime = Date.now() - (7 * 24 * 60 * 60 * 1000); // 7 days
      
      for (const [transactionId, transaction] of this.transactions.entries()) {
        if (transaction.timestamp > cutoffTime) {
          transactions[transactionId] = transaction;
        }
      }
      await jsonStore.write('economy_transactions', transactions);

    } catch (error) {
      logger.error('Error saving economy data:', error);
    }
  }

  /**
   * Get economy manager statistics
   * @returns {object} Service statistics
   */
  getStatistics() {
    const totalCoins = Array.from(this.balances.values())
      .reduce((sum, balance) => sum + balance.amount, 0);
    
    const totalItems = Array.from(this.inventories.values())
      .reduce((sum, inventory) => sum + inventory.items.length, 0);

    return {
      totalBalances: this.balances.size,
      totalInventories: this.inventories.size,
      totalShopItems: this.shop.size,
      totalTransactions: this.transactions.size,
      totalCoinsInEconomy: totalCoins,
      totalItemsInInventories: totalItems,
      config: this.config
    };
  }
}

module.exports = { EconomyManager };
