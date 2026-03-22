/**
 * =============================================================================
 *  Level Commands
 *  Level management and XP-related commands
 * =============================================================================
 */

"use strict";

const { SlashCommandBuilder } = require('discord.js');
const { getService } = require('../core/services');
const { logger } = require('../shared/logger');
const { buildEmbed, formatTimestamp, paginate } = require('../shared/utils');

class LevelCommands {
  constructor() {
    this.commands = new Map();
  }

  /**
   * Register all level commands
   * @param {CommandService} commandService - Command service
   */
  async registerCommands(commandService) {
    // Register level command
    commandService.registerCommand({
      name: 'level',
      description: 'View your current level and XP',
      category: 'levels',
      usage: 'level [@user]',
      examples: ['level', 'level @user'],
      permissions: [],
      premium: false,
      execute: this.handleLevel.bind(this),
      slash: {
        description: 'View your current level and XP',
        options: [
          {
            name: 'user',
            description: 'User to check level for (optional)',
            type: 'user',
            required: false
          }
        ]
      }
    });

    // Register leaderboard command
    commandService.registerCommand({
      name: 'leaderboard',
      description: 'View the server leaderboard',
      category: 'levels',
      usage: 'leaderboard [page]',
      examples: ['leaderboard', 'leaderboard 2'],
      permissions: [],
      premium: false,
      execute: this.handleLeaderboard.bind(this),
      slash: {
        description: 'View the server leaderboard',
        options: [
          {
            name: 'page',
            description: 'Leaderboard page number',
            type: 'integer',
            required: false,
            minValue: 1,
            maxValue: 10
          }
        ]
      }
    });

    // Register rank command
    commandService.registerCommand({
      name: 'rank',
      description: 'View your rank on the leaderboard',
      category: 'levels',
      usage: 'rank [@user]',
      examples: ['rank', 'rank @user'],
      permissions: [],
      premium: false,
      execute: this.handleRank.bind(this),
      slash: {
        description: 'View your rank on the leaderboard',
        options: [
          {
            name: 'user',
            description: 'User to check rank for (optional)',
            type: 'user',
            required: false
          }
        ]
      }
    });

    // Register XP command
    commandService.registerCommand({
      name: 'xp',
      description: 'View XP statistics and information',
      category: 'levels',
      usage: 'xp [@user]',
      examples: ['xp', 'xp @user'],
      permissions: [],
      premium: false,
      execute: this.handleXP.bind(this),
      slash: {
        description: 'View XP statistics and information',
        options: [
          {
            name: 'user',
            description: 'User to check XP for (optional)',
            type: 'user',
            required: false
          }
        ]
      }
    });

    // Register level rewards command
    commandService.registerCommand({
      name: 'rewards',
      description: 'View level rewards and milestones',
      category: 'levels',
      usage: 'rewards',
      examples: ['rewards'],
      permissions: [],
      premium: false,
      execute: this.handleRewards.bind(this),
      slash: {
        description: 'View level rewards and milestones',
        options: []
      }
    });

    // Register milestones command (premium)
    commandService.registerCommand({
      name: 'milestones',
      description: 'View your milestone achievements',
      category: 'levels',
      usage: 'milestones',
      examples: ['milestones'],
      permissions: [],
      premium: true,
      execute: this.handleMilestones.bind(this),
      slash: {
        description: 'View your milestone achievements',
        options: []
      }
    });

    // Register level admin commands
    commandService.registerCommand({
      name: 'leveladmin',
      description: 'Admin commands for level management',
      category: 'levels',
      usage: 'leveladmin [action] [user] [amount]',
      examples: ['leveladmin add @user 100', 'leveladmin set @user 5', 'leveladmin reset @user'],
      permissions: ['Administrator'],
      premium: false,
      adminOnly: true,
      execute: this.handleLevelAdmin.bind(this),
      slash: {
        description: 'Admin commands for level management',
        options: [
          {
            name: 'action',
            description: 'Admin action to perform',
            type: 'string',
            required: true,
            choices: [
              { name: 'Add XP', value: 'add' },
              { name: 'Set Level', value: 'set' },
              { name: 'Reset XP', value: 'reset' },
              { name: 'Give Reward', value: 'reward' }
            ]
          },
          {
            name: 'user',
            description: 'Target user',
            type: 'user',
            required: true
          },
          {
            name: 'amount',
            description: 'Amount (for add/set actions)',
            type: 'integer',
            required: false
          }
        ]
      }
    });

    // Register weekly leaderboard command
    commandService.registerCommand({
      name: 'weekly',
      description: 'View the weekly leaderboard',
      category: 'levels',
      usage: 'weekly [page]',
      examples: ['weekly', 'weekly 2'],
      permissions: [],
      premium: false,
      execute: this.handleWeeklyLeaderboard.bind(this),
      slash: {
        description: 'View the weekly leaderboard',
        options: [
          {
            name: 'page',
            description: 'Leaderboard page number',
            type: 'integer',
            required: false,
            minValue: 1,
            maxValue: 10
          }
        ]
      }
    });

    logger.info(`Registered ${this.commands.size} level commands`);
  }

  /**
   * Handle level command
   */
  async handleLevel(context) {
    try {
      const levelsService = getService('levelsService');
      const targetUser = context.args?.[0] || context.args?.user || context.user || context.author;
      const userId = targetUser.id;
      const guildId = context.guild?.id;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      const userStats = await levelsService.getUserStats(userId, guildId);
      
      if (!userStats) {
        const embed = buildEmbed({
          type: 'info',
          title: '📊 Level Information',
          description: `${targetUser.username} hasn't earned any XP yet.`,
          fields: [
            {
              name: '🚀 Get Started',
              value: 'Send messages and participate in voice channels to earn XP and level up!',
              inline: false
            }
          ],
          thumbnail: { url: targetUser.displayAvatarURL() },
          timestamp: true
        });
      } else {
        const nextLevelXP = levelsService.calculateXPForLevel(userStats.level + 1);
        const progressXP = userStats.xp - levelsService.calculateXPForLevel(userStats.level);
        const requiredXP = nextLevelXP - levelsService.calculateXPForLevel(userStats.level);
        const progress = Math.round((progressXP / requiredXP) * 100);

        const embed = buildEmbed({
          type: 'success',
          title: '📊 Level Information',
          description: `${targetUser.username}'s current level status`,
          fields: [
            {
              name: '🏆 Current Level',
              value: `Level ${userStats.level}`,
              inline: true
            },
            {
              name: '⭐ Total XP',
              value: userStats.xp.toLocaleString(),
              inline: true
            },
            {
              name: '📈 Progress',
              value: `${progress}% (${progressXP}/${requiredXP} XP)`,
              inline: true
            },
            {
              name: '🎯 Next Level',
              value: `Level ${userStats.level + 1} (${nextLevelXP.toLocaleString()} XP)`,
              inline: false
            },
            {
              name: '📊 Statistics',
              value: `**Messages:** ${userStats.messageCount || 0}\n**Voice Minutes:** ${userStats.voiceMinutes || 0}\n**Commands Used:** ${userStats.commandCount || 0}`,
              inline: false
            }
          ],
          thumbnail: { url: targetUser.displayAvatarURL() },
          timestamp: true
        });
      }

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling level command:', error);
      await this.sendError(context, 'Failed to retrieve level information.');
    }
  }

  /**
   * Handle leaderboard command
   */
  async handleLeaderboard(context) {
    try {
      const leaderboardService = getService('leaderboardService');
      const guildId = context.guild?.id;
      const page = parseInt(context.args?.[0] || context.args?.page) || 1;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      const leaderboardData = await leaderboardService.getLeaderboard(guildId, 'total', page, 10);
      
      if (leaderboardData.users.length === 0) {
        const embed = buildEmbed({
          type: 'info',
          title: '🏆 Leaderboard',
          description: 'No users on the leaderboard yet.',
          fields: [
            {
              name: '🚀 Get Started',
              value: 'Be the first to earn XP and appear on the leaderboard!',
              inline: false
            }
          ],
          timestamp: true
        });
      } else {
        const leaderboardText = leaderboardData.users.map((user, index) => {
          const rank = ((page - 1) * 10) + index + 1;
          const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `**${rank}.**`;
          return `${medal} <@${user.userId}> - Level **${user.level}** (${user.xp.toLocaleString()} XP)`;
        }).join('\n');

        const embed = buildEmbed({
          type: 'info',
          title: '🏆 Server Leaderboard',
          description: `Top users by total XP (Page ${leaderboardData.currentPage}/${leaderboardData.maxPage})`,
          fields: [
            {
              name: '📊 Rankings',
              value: leaderboardText,
              inline: false
            },
            {
              name: '📈 Statistics',
              value: `**Total Users:** ${leaderboardData.totalUsers}\n**Last Updated:** ${leaderboardData.lastUpdated ? formatTimestamp(leaderboardData.lastUpdated) : 'Unknown'}`,
              inline: false
            }
          ],
          thumbnail: { url: context.guild.iconURL() },
          timestamp: true
        });
      }

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling leaderboard command:', error);
      await this.sendError(context, 'Failed to retrieve leaderboard.');
    }
  }

  /**
   * Handle rank command
   */
  async handleRank(context) {
    try {
      const leaderboardService = getService('leaderboardService');
      const targetUser = context.args?.[0] || context.args?.user || context.user || context.author;
      const userId = targetUser.id;
      const guildId = context.guild?.id;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      const rankData = await leaderboardService.getUserRank(userId, guildId, 'total');
      const rankEmbed = leaderboardService.createUserRankEmbed(rankData, targetUser, context.guild);

      if (context.interaction) {
        await context.interaction.reply({ embeds: [rankEmbed] });
      } else {
        await context.message.reply({ embeds: [rankEmbed] });
      }

    } catch (error) {
      logger.error('Error handling rank command:', error);
      await this.sendError(context, 'Failed to retrieve rank information.');
    }
  }

  /**
   * Handle XP command
   */
  async handleXP(context) {
    try {
      const levelsService = getService('levelsService');
      const xpService = getService('xpService');
      const targetUser = context.args?.[0] || context.args?.user || context.user || context.author;
      const userId = targetUser.id;
      const guildId = context.guild?.id;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      const userStats = await levelsService.getUserStats(userId, guildId);
      
      if (!userStats) {
        const embed = buildEmbed({
          type: 'info',
          title: '⭐ XP Statistics',
          description: `${targetUser.username} hasn't earned any XP yet.`,
          timestamp: true
        });
      } else {
        const weeklyStats = await levelsService.getUserWeeklyStats(userId, guildId);
        const xpMultiplier = xpService.getUserXPMultiplier(userId, guildId);

        const embed = buildEmbed({
          type: 'success',
          title: '⭐ XP Statistics',
          description: `${targetUser.username}'s XP overview`,
          fields: [
            {
              name: '📊 Total XP',
              value: userStats.xp.toLocaleString(),
              inline: true
            },
            {
              name: '📈 Weekly XP',
              value: weeklyStats?.xp?.toLocaleString() || '0',
              inline: true
            },
            {
              name: '🎯 XP Multiplier',
              value: `${xpMultiplier}x`,
              inline: true
            },
            {
              name: '💬 Message XP',
              value: userStats.messageXP?.toLocaleString() || '0',
              inline: true
            },
            {
              name: '🎤 Voice XP',
              value: userStats.voiceXP?.toLocaleString() || '0',
              inline: true
            },
            {
              name: '⚡ Command XP',
              value: userStats.commandXP?.toLocaleString() || '0',
              inline: true
            },
            {
              name: '📊 XP Sources',
              value: `**Messages:** ${userStats.messageCount || 0}\n**Voice Minutes:** ${userStats.voiceMinutes || 0}\n**Commands:** ${userStats.commandCount || 0}`,
              inline: false
            }
          ],
          thumbnail: { url: targetUser.displayAvatarURL() },
          timestamp: true
        });
      }

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling XP command:', error);
      await this.sendError(context, 'Failed to retrieve XP statistics.');
    }
  }

  /**
   * Handle rewards command
   */
  async handleRewards(context) {
    try {
      const rewardsService = getService('rewardsService');
      const levelsService = getService('levelsService');
      const userId = context.user?.id || context.author?.id;
      const guildId = context.guild?.id;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      const userStats = await levelsService.getUserStats(userId, guildId);
      const currentLevel = userStats?.level || 1;
      const upcomingRewards = rewardsService.getUpcomingRewards(userId, guildId, currentLevel);
      const userRewards = rewardsService.getUserRewards(userId, guildId);

      const fields = [];

      // Current level rewards
      const currentReward = rewardsService.getLevelReward(currentLevel);
      if (currentReward) {
        const earned = userRewards.includes(`level_${currentLevel}`);
        fields.push({
          name: `🏆 Level ${currentLevel} Rewards`,
          value: earned ? '✅ **Claimed**' : '⏳ **Available**',
          inline: true
        });
      }

      // Upcoming rewards
      if (upcomingRewards.length > 0) {
        const upcomingText = upcomingRewards.slice(0, 5).map(reward => {
          const earned = userRewards.includes(`level_${reward.level}`);
          return `${earned ? '✅' : '⏳'} Level ${reward.level}: ${reward.reward.roles?.length || 0} rewards`;
        }).join('\n');

        fields.push({
          name: '🎯 Upcoming Rewards',
          value: upcomingText,
          inline: false
        });
      }

      // Earned rewards summary
      const earnedCount = userRewards.length;
      const totalRewards = rewardsService.getStatistics().levelRewards;
      
      fields.push({
        name: '📊 Rewards Progress',
        value: `**Earned:** ${earnedCount}\n**Total Available:** ${totalRewards}\n**Progress:** ${totalRewards > 0 ? Math.round((earnedCount / totalRewards) * 100) : 0}%`,
        inline: true
      });

      const embed = buildEmbed({
        type: 'info',
        title: '🎁 Level Rewards',
        description: 'View and track your level-based rewards',
        fields,
        thumbnail: { url: context.user?.displayAvatarURL() || context.author?.displayAvatarURL() },
        timestamp: true
      });

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling rewards command:', error);
      await this.sendError(context, 'Failed to retrieve rewards information.');
    }
  }

  /**
   * Handle milestones command (premium)
   */
  async handleMilestones(context) {
    try {
      const milestoneService = getService('milestoneService');
      const userId = context.user?.id || context.author?.id;
      const guildId = context.guild?.id;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      const userMilestones = milestoneService.getUserMilestones(userId, guildId);
      const completionPercentage = milestoneService.getCompletionPercentage(userId, guildId);
      const availableMilestones = milestoneService.getAvailableMilestones();

      const fields = [];

      // Completion overview
      fields.push({
        name: '📊 Milestone Progress',
        value: `**Completed:** ${userMilestones.length}\n**Total Available:** ${availableMilestones.length}\n**Overall:** ${completionPercentage.overall}%`,
        inline: false
      });

      // Recent milestones
      const recentMilestones = userMilestones.slice(-5).reverse();
      if (recentMilestones.length > 0) {
        const recentText = recentMilestones.map(milestone => 
          `${milestone.icon} **${milestone.name}** - ${milestone.description}`
        ).join('\n');

        fields.push({
          name: '🏆 Recent Achievements',
          value: recentText,
          inline: false
        });
      }

      // Progress by category
      const categoryProgress = Object.entries(completionPercentage.byType)
        .map(([category, percentage]) => `**${category}:** ${percentage}%`)
        .join('\n');

      if (categoryProgress) {
        fields.push({
          name: '📈 Progress by Category',
          value: categoryProgress,
          inline: false
        });
      }

      // Upcoming milestones
      const upcomingMilestones = availableMilestones
        .filter(m => !userMilestones.some(um => um.id === m.id))
        .slice(0, 5);

      if (upcomingMilestones.length > 0) {
        const upcomingText = upcomingMilestones.map(milestone => 
          `${milestone.icon} **${milestone.name}** - ${milestone.description}`
        ).join('\n');

        fields.push({
          name: '🎯 Upcoming Milestones',
          value: upcomingText,
          inline: false
        });
      }

      const embed = buildEmbed({
        type: 'success',
        title: '🏆 Milestone Achievements',
        description: 'Your milestone achievements and progress',
        fields,
        thumbnail: { url: context.user?.displayAvatarURL() || context.author?.displayAvatarURL() },
        timestamp: true
      });

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling milestones command:', error);
      await this.sendError(context, 'Failed to retrieve milestone information.');
    }
  }

  /**
   * Handle level admin command
   */
  async handleLevelAdmin(context) {
    try {
      const levelsService = getService('levelsService');
      const action = context.args?.[0] || context.args?.action;
      const targetUser = context.args?.[1] || context.args?.user;
      const amount = parseInt(context.args?.[2] || context.args?.amount) || 0;

      if (!action || !targetUser) {
        const embed = buildEmbed({
          type: 'info',
          title: '⚙️ Level Admin Commands',
          description: 'Administrative commands for level management',
          fields: [
            {
              name: '📝 Available Actions',
              value: '• `add` - Add XP to user\n• `set` - Set user\'s level\n• `reset` - Reset user\'s XP\n• `reward` - Give level reward',
              inline: false
            },
            {
              name: '📋 Usage Examples',
              value: '• `/leveladmin add @user 100`\n• `/leveladmin set @user 5`\n• `/leveladmin reset @user`',
              inline: false
            }
          ],
          timestamp: true
        });

        if (context.interaction) {
          await context.interaction.reply({ embeds: [embed], ephemeral: true });
        } else {
          await context.message.reply({ embeds: [embed] });
        }
        return;
      }

      const userId = targetUser.id;
      const guildId = context.guild?.id;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      let result;
      let actionText;

      switch (action) {
        case 'add':
          if (amount <= 0) {
            await this.sendError(context, 'Amount must be greater than 0 for add action.');
            return;
          }
          result = await levelsService.addXP(userId, guildId, amount, 'admin_add');
          actionText = `Added ${amount} XP to ${targetUser.username}`;
          break;

        case 'set':
          if (amount <= 0) {
            await this.sendError(context, 'Level must be greater than 0 for set action.');
            return;
          }
          result = await levelsService.setUserLevel(userId, guildId, amount);
          actionText = `Set ${targetUser.username}'s level to ${amount}`;
          break;

        case 'reset':
          result = await levelsService.resetUserXP(userId, guildId);
          actionText = `Reset ${targetUser.username}'s XP`;
          break;

        case 'reward':
          const userStats = await levelsService.getUserStats(userId, guildId);
          if (userStats) {
            const rewardsService = getService('rewardsService');
            await rewardsService.checkLevelRewards(targetUser, userStats.level);
            actionText = `Checked rewards for ${targetUser.username}`;
            result = true;
          } else {
            result = false;
          }
          break;

        default:
          await this.sendError(context, 'Invalid admin action specified.');
          return;
      }

      const embed = buildEmbed({
        type: result ? 'success' : 'error',
        title: result ? '✅ Admin Action Completed' : '❌ Admin Action Failed',
        description: result ? actionText : 'Failed to perform admin action.',
        fields: result ? [
          {
            name: '👤 Target User',
            value: targetUser.toString(),
            inline: true
          },
          {
            name: '⚙️ Action',
            value: action.charAt(0).toUpperCase() + action.slice(1),
            inline: true
          },
          {
            name: '🔢 Amount',
            value: amount > 0 ? amount.toString() : 'N/A',
            inline: true
          }
        ] : [],
        timestamp: true
      });

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed], ephemeral: true });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling level admin command:', error);
      await this.sendError(context, 'Failed to perform admin action.');
    }
  }

  /**
   * Handle weekly leaderboard command
   */
  async handleWeeklyLeaderboard(context) {
    try {
      const leaderboardService = getService('leaderboardService');
      const guildId = context.guild?.id;
      const page = parseInt(context.args?.[0] || context.args?.page) || 1;

      if (!guildId) {
        await this.sendError(context, 'This command can only be used in a server.');
        return;
      }

      const leaderboardData = await leaderboardService.getLeaderboard(guildId, 'weekly', page, 10);
      
      if (leaderboardData.users.length === 0) {
        const embed = buildEmbed({
          type: 'info',
          title: '🏆 Weekly Leaderboard',
          description: 'No users on the weekly leaderboard yet.',
          fields: [
            {
              name: '🚀 Get Started',
              value: 'Earn XP this week to appear on the weekly leaderboard!',
              inline: false
            }
          ],
          timestamp: true
        });
      } else {
        const leaderboardText = leaderboardData.users.map((user, index) => {
          const rank = ((page - 1) * 10) + index + 1;
          const medal = rank === 1 ? '🥇' : rank === 2 ? '🥈' : rank === 3 ? '🥉' : `**${rank}.**`;
          return `${medal} <@${user.userId}> - ${user.weeklyXP?.toLocaleString() || '0'} XP`;
        }).join('\n');

        const embed = buildEmbed({
          type: 'info',
          title: '🏆 Weekly Leaderboard',
          description: `Top users by weekly XP (Page ${leaderboardData.currentPage}/${leaderboardData.maxPage})`,
          fields: [
            {
              name: '📊 Rankings',
              value: leaderboardText,
              inline: false
            },
            {
              name: '📈 Statistics',
              value: `**Total Users:** ${leaderboardData.totalUsers}\n**Week Started:** ${leaderboardData.weekStart ? formatTimestamp(leaderboardData.weekStart) : 'Unknown'}`,
              inline: false
            }
          ],
          thumbnail: { url: context.guild.iconURL() },
          timestamp: true
        });
      }

      if (context.interaction) {
        await context.interaction.reply({ embeds: [embed] });
      } else {
        await context.message.reply({ embeds: [embed] });
      }

    } catch (error) {
      logger.error('Error handling weekly leaderboard command:', error);
      await this.sendError(context, 'Failed to retrieve weekly leaderboard.');
    }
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

module.exports = { LevelCommands };
