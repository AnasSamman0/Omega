/**
 * =============================================================================
 *  Premium Commands
 *  Premium management and subscription commands
 * =============================================================================
 */

"use strict";

const { SlashCommandBuilder } = require('discord.js');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed, formatTimestamp } = require('../shared/utils');

class PremiumCommands {
  constructor() {
    this.commands = new Map();
  }

  /**
   * Register all premium commands
   * @param {CommandService} commandService - Command service
   */
  async registerCommands(commandService) {
    // Register premium status command
    commandService.registerCommand({
      name: 'premium',
      description: 'View premium status and features',
      category: 'premium',
      usage: 'premium',
      examples: ['premium'],
      permissions: [],
      premium: false,
      execute: this.handlePremiumStatus.bind(this),
      slash: {
        description: 'View your premium status and available features',
        options: []
      }
    });

    // Register premium upgrade command
    commandService.registerCommand({
      name: 'upgrade',
      description: 'Upgrade to premium subscription',
      category: 'premium',
      usage: 'upgrade [tier]',
      examples: ['upgrade basic', 'upgrade premium', 'upgrade vip'],
      permissions: [],
      premium: false,
      execute: this.handlePremiumUpgrade.bind(this),
      slash: {
        description: 'Upgrade to a premium subscription tier',
        options: [
          {
            name: 'tier',
            description: 'Premium tier to upgrade to',
            type: 'string',
            required: true,
            choices: [
              { name: 'Basic', value: 'basic' },
              { name: 'Premium', value: 'premium' },
              { name: 'VIP', value: 'vip' },
              { name: 'Pro', value: 'pro' }
            ]
          }
        ]
      }
    });

    // Register premium features command
    commandService.registerCommand({
      name: 'features',
      description: 'View available premium features',
      category: 'premium',
      usage: 'features',
      examples: ['features'],
      permissions: [],
      premium: false,
      execute: this.handlePremiumFeatures.bind(this),
      slash: {
        description: 'View available premium features',
        options: []
      }
    });

    // Register subscription management command
    commandService.registerCommand({
      name: 'subscription',
      description: 'Manage your premium subscription',
      category: 'premium',
      usage: 'subscription [action]',
      examples: ['subscription status', 'subscription cancel', 'subscription renew'],
      permissions: [],
      premium: true,
      execute: this.handleSubscriptionManagement.bind(this),
      slash: {
        description: 'Manage your premium subscription',
        options: [
          {
            name: 'action',
            description: 'Subscription action to perform',
            type: 'string',
            required: true,
            choices: [
              { name: 'View Status', value: 'status' },
              { name: 'Cancel Subscription', value: 'cancel' },
              { name: 'View Billing History', value: 'billing' },
              { name: 'Update Payment Method', value: 'payment' }
            ]
          }
        ]
      }
    });

    // Register premium analytics command
    commandService.registerCommand({
      name: 'analytics',
      description: 'View premium analytics dashboard',
      category: 'premium',
      usage: 'analytics [timeframe]',
      examples: ['analytics', 'analytics week', 'analytics month'],
      permissions: [],
      premium: true,
      execute: this.handlePremiumAnalytics.bind(this),
      slash: {
        description: 'View premium analytics dashboard',
        options: [
          {
            name: 'timeframe',
            description: 'Timeframe for analytics',
            type: 'string',
            required: false,
            choices: [
              { name: 'Today', value: 'day' },
              { name: 'This Week', value: 'week' },
              { name: 'This Month', value: 'month' },
              { name: 'This Year', value: 'year' }
            ]
          }
        ]
      }
    });

    // Register premium dashboard command
    commandService.registerCommand({
      name: 'dashboard',
      description: 'Access premium dashboard',
      category: 'premium',
      usage: 'dashboard',
      examples: ['dashboard'],
      permissions: [],
      premium: true,
      execute: this.handlePremiumDashboard.bind(this),
      slash: {
        description: 'Access your premium dashboard',
        options: []
      }
    });

    // Register premium trial command
    commandService.registerCommand({
      name: 'trial',
      description: 'Start a premium trial',
      category: 'premium',
      usage: 'trial',
      examples: ['trial'],
      permissions: [],
      premium: false,
      execute: this.handlePremiumTrial.bind(this),
      slash: {
        description: 'Start a premium trial',
        options: []
      }
    });

    logger.info(`Registered ${this.commands.size} premium commands`);
  }

  /**
   * Handle premium status command
   */
  async handlePremiumStatus(context) {
    try {
      const premiumService = getService('premiumService');
      const membershipService = getService('membershipService');
      const userId = context.user?.id || context.author?.id;

      const isPremium = premiumService.isUserPremium(userId);
      const tier = premiumService.getUserTier(userId);
      const features = premiumService.getUserFeatures(userId);

      let embed;
      
      if (isPremium && tier) {
        const tierConfig = membershipService.getTierConfig(tier);
        
        embed = buildEmbed({
          type: 'success',
          title: '💎 Premium Status',
          description: `You are currently on the **${tierConfig.name}** tier!`,
          fields: [
            {
              name: '🏆 Current Tier',
              value: tierConfig.name,
              inline: true
            },
            {
              name: '💰 Monthly Price',
              value: `$${tierConfig.price}`,
              inline: true
            },
            {
              name: '📊 Features Available',
              value: Object.keys(features).length.toString(),
              inline: true
            },
            {
              name: '✨ Available Features',
              value: Object.entries(features)
                .filter(([_, enabled]) => enabled)
                .map(([feature, _]) => `• ${this.formatFeatureName(feature)}`)
                .join('\n') || 'No features available',
              inline: false
            }
          ],
          thumbnail: { url: context.user?.displayAvatarURL() || context.author?.displayAvatarURL() },
          timestamp: true
        });
      } else {
        embed = buildEmbed({
          type: 'info',
          title: '💎 Premium Status',
          description: 'You are currently on the **Free** tier.',
          fields: [
            {
              name: '🚀 Upgrade Options',
              value: 'Use `/upgrade` to view available premium tiers and upgrade your experience!',
              inline: false
            },
            {
              name: '🎁 Free Trial',
              value: 'Use `/trial` to start a 7-day free trial and try premium features!',
              inline: false
            }
          ],
          thumbnail: { url: context.user?.displayAvatarURL() || context.author?.displayAvatarURL() },
          timestamp: true
        });
      }

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling premium status command:', error);
      await this.sendError(context, 'Failed to retrieve premium status.');
    }
  }

  /**
   * Handle premium upgrade command
   */
  async handlePremiumUpgrade(context) {
    try {
      const membershipService = getService('membershipService');
      const tier = context.args?.[0] || context.args?.tier;

      if (!tier) {
        const tiers = membershipService.getAllTiers();
        const embed = buildEmbed({
          type: 'info',
          title: '💎 Premium Tiers',
          description: 'Choose a premium tier to upgrade to:',
          fields: tiers.map(tier => ({
            name: `${tier.icon} ${tier.name}`,
            value: `${tier.description}\n💰 $${tier.price}/month\n✨ ${Object.keys(tier.features).length} features`,
            inline: true
          })),
          timestamp: true
        });

        if (context.interaction) {
          await context.interaction.reply({ embeds: [embed] });
        } else {
          await context.message.reply({ embeds: [embed] });
        }
        return;
      }

      const tierConfig = membershipService.getTierConfig(tier);
      if (!tierConfig) {
        await this.sendError(context, 'Invalid premium tier specified.');
        return;
      }

      // For now, we'll show upgrade information
      // In a real implementation, this would integrate with payment processing
      const embed = buildEmbed({
        type: 'info',
        title: `💎 Upgrade to ${tierConfig.name}`,
        description: `Upgrade to ${tierConfig.name} and unlock premium features!`,
        fields: [
          {
            name: '💰 Pricing',
            value: `$${tierConfig.price}/month`,
            inline: true
          },
          {
            name: '✨ Features',
            value: Object.entries(tierConfig.features)
              .filter(([_, enabled]) => enabled)
              .map(([feature, _]) => `• ${this.formatFeatureName(feature)}`)
              .join('\n'),
            inline: false
          },
          {
            name: '📏 Limits',
            value: Object.entries(tierConfig.limits)
              .map(([limit, value]) => `• ${this.formatLimitName(limit)}: ${this.formatLimitValue(limit, value)}`)
              .join('\n'),
            inline: false
          },
          {
            name: '🔗 Upgrade Link',
            value: 'Payment integration would be available here in production.',
            inline: false
          }
        ],
        color: tierConfig.color,
        timestamp: true
      });

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling premium upgrade command:', error);
      await this.sendError(context, 'Failed to process upgrade request.');
    }
  }

  /**
   * Handle premium features command
   */
  async handlePremiumFeatures(context) {
    try {
      const featuresService = getService('featuresService');
      const userId = context.user?.id || context.author?.id;
      const guildId = context.guild?.id;

      const accessibleFeatures = featuresService.getUserAccessibleFeatures(userId, guildId);
      
      if (accessibleFeatures.length === 0) {
        const embed = buildEmbed({
          type: 'info',
          title: '✨ Premium Features',
          description: 'No premium features are currently available to you.',
          fields: [
            {
              name: '🚀 Get Premium',
              value: 'Upgrade to premium to unlock exclusive features and enhanced capabilities!',
              inline: false
            }
          ],
          timestamp: true
        });

        if (context.interaction) {
          await context.interaction.reply({ embeds: [embed] });
        } else {
          await context.message.reply({ embeds: [embed] });
        }
        return;
      }

      const featuresByCategory = {};
      for (const feature of accessibleFeatures) {
        if (!featuresByCategory[feature.category]) {
          featuresByCategory[feature.category] = [];
        }
        featuresByCategory[feature.category].push(feature);
      }

      const fields = [];
      for (const [category, categoryFeatures] of Object.entries(featuresByCategory)) {
        const featureList = categoryFeatures
          .map(f => `${f.enabled ? '✅' : '❌'} ${f.icon} ${f.name}${f.usage ? ` (${f.usage} uses)` : ''}`)
          .join('\n');
        
        fields.push({
          name: category.charAt(0).toUpperCase() + category.slice(1),
          value: featureList,
          inline: false
        });
      }

      const embed = buildEmbed({
        type: 'success',
        title: '✨ Premium Features',
        description: `You have access to **${accessibleFeatures.length}** premium features!`,
        fields,
        timestamp: true
      });

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling premium features command:', error);
      await this.sendError(context, 'Failed to retrieve premium features.');
    }
  }

  /**
   * Handle subscription management command
   */
  async handleSubscriptionManagement(context) {
    try {
      const subscriptionService = getService('subscriptionService');
      const userId = context.user?.id || context.author?.id;
      const action = context.args?.[0] || context.args?.action;

      if (!action) {
        const embed = buildEmbed({
          type: 'info',
          title: '💳 Subscription Management',
          description: 'Manage your premium subscription:',
          fields: [
            {
              name: '📊 View Status',
              value: 'Check your current subscription status and details',
              inline: false
            },
            {
              name: '❌ Cancel',
              value: 'Cancel your premium subscription',
              inline: false
            },
            {
              name: '💰 Billing History',
              value: 'View your payment and billing history',
              inline: false
            },
            {
              name: '💳 Payment Method',
              value: 'Update your payment method',
              inline: false
            }
          ],
          timestamp: true
        });

        if (context.interaction) {
          await context.interaction.reply({ embeds: [embed] });
        } else {
          await context.message.reply({ embeds: [embed] });
        }
        return;
      }

      switch (action) {
        case 'status':
          await this.handleSubscriptionStatus(context, userId, subscriptionService);
          break;
        case 'cancel':
          await this.handleSubscriptionCancel(context, userId, subscriptionService);
          break;
        case 'billing':
          await this.handleBillingHistory(context, userId, subscriptionService);
          break;
        case 'payment':
          await this.handlePaymentMethod(context, userId, subscriptionService);
          break;
        default:
          await this.sendError(context, 'Invalid subscription action specified.');
      }

    } catch (error) {
      logger.error('Error handling subscription management command:', error);
      await this.sendError(context, 'Failed to manage subscription.');
    }
  }

  /**
   * Handle subscription status
   */
  async handleSubscriptionStatus(context, userId, subscriptionService) {
    const subscription = subscriptionService.getActiveSubscription(userId);
    
    if (!subscription) {
      const embed = buildEmbed({
        type: 'info',
        title: '💳 Subscription Status',
        description: 'You do not have an active premium subscription.',
        fields: [
          {
            name: '🚀 Get Premium',
            value: 'Use `/upgrade` to start your premium journey!',
            inline: false
          }
        ],
        timestamp: true
      });
    } else {
      const embed = buildEmbed({
        type: 'success',
        title: '💳 Subscription Status',
        description: 'Your premium subscription is active!',
        fields: [
          {
            name: '🏆 Tier',
            value: subscription.tier.charAt(0).toUpperCase() + subscription.tier.slice(1),
            inline: true
          },
          {
            name: '📅 Status',
            value: subscription.status.charAt(0).toUpperCase() + subscription.status.slice(1),
            inline: true
          },
          {
            name: '🔄 Billing Cycle',
            value: subscription.billingCycle,
            inline: true
          },
          {
            name: '⏰ Next Billing',
            value: formatTimestamp(subscription.currentPeriodEnd),
            inline: true
          },
          {
            name: '🔄 Auto-Renewal',
            value: subscription.autoRenew ? 'Enabled' : 'Disabled',
            inline: true
          },
          {
            name: '💰 Amount',
            value: `$${subscription.pricing?.total || 'N/A'}`,
            inline: true
          }
        ],
        timestamp: true
      });
    }

    if (context.interaction) {
      await context.interaction.reply({ embeds: [embed] });
    } else {
      await context.message.reply({ embeds: [embed] });
    }
  }

  /**
   * Handle subscription cancellation
   */
  async handleSubscriptionCancel(context, userId, subscriptionService) {
    const subscription = subscriptionService.getActiveSubscription(userId);
    
    if (!subscription) {
      await this.sendError(context, 'You do not have an active subscription to cancel.');
      return;
    }

    // For now, we'll show cancellation confirmation
    // In a real implementation, this would process the cancellation
    const embed = buildEmbed({
      type: 'warning',
      title: '❌ Cancel Subscription',
      description: 'Are you sure you want to cancel your premium subscription?',
      fields: [
        {
          name: '⚠️ Cancellation Effects',
          value: '• You will lose access to premium features\n• Your data will be retained for 30 days\n• You can reactivate anytime',
          inline: false
        },
        {
          name: '🔗 Confirm Cancellation',
          value: 'Payment integration would handle cancellation confirmation in production.',
          inline: false
        }
      ],
      timestamp: true
    });

    if (context.interaction) {
      await context.interaction.reply({ embeds: [embed] });
    } else {
      await context.message.reply({ embeds: [embed] });
    }
  }

  /**
   * Handle billing history
   */
  async handleBillingHistory(context, userId, subscriptionService) {
    const billingHistory = subscriptionService.getBillingHistory(userId, 10);
    
    if (billingHistory.length === 0) {
      const embed = buildEmbed({
        type: 'info',
        title: '💰 Billing History',
        description: 'No billing history found.',
        timestamp: true
      });
    } else {
      const fields = billingHistory.map(entry => ({
        name: `${this.formatTransactionType(entry.type)} - ${formatTimestamp(entry.timestamp)}`,
        value: `Amount: $${entry.amount || '0'}\nMethod: ${entry.paymentMethod || 'N/A'}`,
        inline: false
      }));

      const embed = buildEmbed({
        type: 'info',
        title: '💰 Billing History',
        description: `Last ${billingHistory.length} transactions:`,
        fields,
        timestamp: true
      });
    }

    if (context.interaction) {
      await context.interaction.reply({ embeds: [embed] });
    } else {
      await context.message.reply({ embeds: [embed] });
    }
  }

  /**
   * Handle payment method update
   */
  async handlePaymentMethod(context, userId, subscriptionService) {
    // For now, we'll show payment method information
    const paymentMethods = subscriptionService.getPaymentMethods(userId);
    
    const embed = buildEmbed({
      type: 'info',
      title: '💳 Payment Methods',
      description: paymentMethods.length > 0 
        ? `You have ${paymentMethods.length} payment method(s) on file.`
        : 'No payment methods on file.',
      fields: [
        {
          name: '🔗 Update Payment Method',
          value: 'Payment integration would handle payment method updates in production.',
          inline: false
        }
      ],
      timestamp: true
    });

    if (context.interaction) {
      await context.interaction.reply({ embeds: [embed] });
    } else {
      await context.message.reply({ embeds: [embed] });
    }
  }

  /**
   * Handle premium analytics command
   */
  async handlePremiumAnalytics(context) {
    try {
      const analyticsService = getService('analyticsService');
      const dashboardService = getService('dashboardService');
      const userId = context.user?.id || context.author?.id;
      const guildId = context.guild?.id;
      const timeframe = context.args?.[0] || context.args?.timeframe || 'week';

      const dashboardData = await dashboardService.getDashboardData(userId);
      const analytics = analyticsService.getGuildAnalytics(guildId, timeframe);

      const embed = buildEmbed({
        type: 'success',
        title: '📊 Premium Analytics',
        description: `Analytics overview for ${timeframe}`,
        fields: [
          {
            name: '📈 Overview',
            value: `**Revenue:** $${dashboardData.overview?.totalRevenue || '0'}\n**Active Users:** ${dashboardData.overview?.totalUsers || '0'}\n**Total Usage:** ${dashboardData.overview?.totalUsage || '0'}`,
            inline: true
          },
          {
            name: '💬 Activity',
            value: `**Messages:** ${analytics.messages?.total?.toLocaleString() || '0'}\n**Avg Length:** ${analytics.messages?.averageLength?.toFixed(0) || '0'} chars\n**Commands:** ${analytics.commands?.total || '0'}`,
            inline: true
          },
          {
            name: '🎤 Voice',
            value: `**Total Minutes:** ${analytics.voice?.totalMinutes?.toLocaleString() || '0'}\n**Active Users:** ${analytics.voice?.activeUsers || '0'}\n**Peak Users:** ${analytics.voice?.peakUsers || '0'}`,
            inline: true
          }
        ],
        timestamp: true
      });

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling premium analytics command:', error);
      await this.sendError(context, 'Failed to retrieve analytics data.');
    }
  }

  /**
   * Handle premium dashboard command
   */
  async handlePremiumDashboard(context) {
    try {
      const dashboardService = getService('dashboardService');
      const userId = context.user?.id || context.author?.id;

      const dashboardData = await dashboardService.getDashboardData(userId);
      const dashboardEmbed = dashboardService.createDashboardEmbed(dashboardData, context.user || context.author);

      if (context.interaction) {
        await context.interaction.reply({ embeds: [dashboardEmbed] });
      } else {
        await context.message.reply({ embeds: [dashboardEmbed] });
      }

    } catch (error) {
      logger.error('Error handling premium dashboard command:', error);
      await this.sendError(context, 'Failed to load dashboard.');
    }
  }

  /**
   * Handle premium trial command
   */
  async handlePremiumTrial(context) {
    try {
      const premiumService = getService('premiumService');
      const userId = context.user?.id || context.author?.id;

      const result = await premiumService.activateTrial(userId);

      if (result.success) {
        const embed = buildEmbed({
          type: 'success',
          title: '🎁 Premium Trial Activated!',
          description: 'Your 7-day premium trial has been activated!',
          fields: [
            {
              name: '⏰ Trial Duration',
              value: '7 days',
              inline: true
            },
            {
              name: '📅 Expires At',
              value: formatTimestamp(result.expiresAt),
              inline: true
            },
            {
              name: '✨ Features Available',
              value: 'All basic premium features are now available to you!',
              inline: false
            }
          ],
          timestamp: true
        });
      } else {
        let message = 'Failed to activate trial.';
        
        switch (result.reason) {
          case 'already_premium':
            message = 'You already have an active premium subscription!';
            break;
          case 'trial_used':
            message = 'You have already used your free trial.';
            break;
          default:
            message = 'An error occurred while activating your trial.';
        }

        const embed = buildEmbed({
          type: 'error',
          title: '❌ Trial Activation Failed',
          description: message,
          timestamp: true
        });
      }

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling premium trial command:', error);
      await this.sendError(context, 'Failed to activate trial.');
    }
  }

  /**
   * Format feature name for display
   */
  formatFeatureName(feature) {
    const featureNames = {
      advancedAnalytics: 'Advanced Analytics',
      customCommands: 'Custom Commands',
      prioritySupport: 'Priority Support',
      exclusiveEmojis: 'Exclusive Emojis',
      voiceBoost: 'Voice Boost',
      increasedLimits: 'Increased Limits',
      customRoles: 'Custom Roles',
      premiumBadges: 'Premium Badges',
      apiAccess: 'API Access',
      whiteLabel: 'White Label'
    };

    return featureNames[feature] || feature.replace(/([A-Z])/g, ' $1').trim();
  }

  /**
   * Format limit name for display
   */
  formatLimitName(limit) {
    const limitNames = {
      maxServers: 'Max Servers',
      maxCommands: 'Max Commands',
      maxCustomRoles: 'Max Custom Roles',
      maxVoiceBoosts: 'Max Voice Boosts',
      maxAnalyticsDays: 'Analytics History',
      apiRequestsPerHour: 'API Requests/Hour'
    };

    return limitNames[limit] || limit.replace(/([A-Z])/g, ' $1').trim();
  }

  /**
   * Format limit value for display
   */
  formatLimitValue(limit, value) {
    if (value === 0 || value === 'unlimited') {
      return 'Unlimited';
    }

    if (limit.includes('Days')) {
      return `${value} days`;
    }

    return value.toString();
  }

  /**
   * Format transaction type for display
   */
  formatTransactionType(type) {
    const typeNames = {
      subscription_created: 'Subscription Created',
      subscription_renewed: 'Subscription Renewed',
      subscription_cancelled: 'Subscription Cancelled',
      invoice_paid: 'Invoice Paid',
      refund: 'Refund'
    };

    return typeNames[type] || type.replace(/([A-Z])/g, ' $1').trim();
  }

  /**
   * Send error message
   */
  async sendError(context, message) {
    const embed = buildEmbed({
      type: 'error',
      title: '❌ Error',
      description: message,
      timestamp: true
    });

    if (context.interaction) {
      if (context.interaction.replied || context.interaction.deferred) {
        await context.interaction.followUp({ embeds: [embed], ephemeral: true });
      } else {
        await context.interaction.reply({ embeds: [embed], ephemeral: true });
      }
    } else {
      await context.message.reply({ embeds: [embed] });
    }
  }
}

module.exports = { PremiumCommands };
