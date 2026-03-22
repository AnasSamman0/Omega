/**
 * =============================================================================
 *  Ticket Service
 *  Main ticket system logic and user interactions
 * =============================================================================
 */

"use strict";

const { 
  EmbedBuilder, 
  ActionRowBuilder, 
  ButtonBuilder, 
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  ChannelType,
  PermissionsBitField
} = require('discord.js');
const { getService } = require('../../core/services');
const { logger } = require('../../shared/logger');
const { COLORS, EMOJIS, TIME } = require('../../shared/constants');
const { buildEmbed, formatTimestamp, randomString } = require('../../shared/utils');

class TicketService {
  constructor() {
    this.ticketCounter = 0;
    this.activeTickets = new Map(); // channelId -> ticket data
    this.userTickets = new Map(); // userId -> Set of ticket IDs
    this.cooldowns = new Map(); // userId -> cooldown end time
  }

  /**
   * Initialize ticket service
   */
  async initialize() {
    try {
      // Load ticket configuration
      await this.loadConfiguration();
      
      // Load active tickets
      await this.loadActiveTickets();
      
      // Start cleanup interval
      this.startCleanupInterval();
      
      logger.info('Ticket service initialized');
    } catch (error) {
      logger.error('Failed to initialize ticket service:', error);
      throw error;
    }
  }

  /**
   * Load ticket configuration
   */
  async loadConfiguration() {
    try {
      const jsonStore = getService('jsonStore');
      const config = await jsonStore.read('ticket_config', {
        enabled: true,
        categoryId: null,
        supportRoleId: null,
        transcriptChannelId: null,
        autoClose: {
          enabled: true,
          hours: 24
        },
        maxTicketsPerUser: 3,
        cooldownMinutes: 5
      });

      this.config = config;
      logger.debug('Ticket configuration loaded');
    } catch (error) {
      logger.error('Error loading ticket configuration:', error);
      this.config = {};
    }
  }

  /**
   * Load active tickets from database
   */
  async loadActiveTickets() {
    try {
      const jsonStore = getService('jsonStore');
      const tickets = await jsonStore.read('active_tickets', {});
      
      for (const [channelId, ticket] of Object.entries(tickets)) {
        this.activeTickets.set(channelId, ticket);
        
        // Rebuild user tickets map
        if (!this.userTickets.has(ticket.userId)) {
          this.userTickets.set(ticket.userId, new Set());
        }
        this.userTickets.get(ticket.userId).add(channelId);
      }
      
      logger.debug(`Loaded ${this.activeTickets.size} active tickets`);
    } catch (error) {
      logger.error('Error loading active tickets:', error);
    }
  }

  /**
   * Create a new ticket
   * @param {GuildMember} member - Guild member creating ticket
   * @param {string} category - Ticket category
   * @param {string} subject - Ticket subject
   * @param {string} description - Ticket description
   * @returns {object} Created ticket data
   */
  async createTicket(member, category, subject, description) {
    try {
      // Check if tickets are enabled
      if (!this.config.enabled) {
        throw new Error('Ticket system is currently disabled');
      }

      // Check cooldown
      if (this.isOnCooldown(member.id)) {
        const cooldownEnd = this.cooldowns.get(member.id);
        const timeLeft = Math.ceil((cooldownEnd - Date.now()) / TIME.MINUTE);
        throw new Error(`Please wait ${timeLeft} more minute(s) before creating another ticket`);
      }

      // Check user ticket limit
      const userTicketCount = this.getUserTicketCount(member.id);
      if (userTicketCount >= this.config.maxTicketsPerUser) {
        throw new Error(`You have reached the maximum limit of ${this.config.maxTicketsPerUser} tickets`);
      }

      // Get category configuration
      const categoryService = getService('categoryService');
      const categoryConfig = await categoryService.getCategory(category);
      if (!categoryConfig) {
        throw new Error('Invalid ticket category');
      }

      // Generate ticket ID
      const ticketId = this.generateTicketId();
      
      // Create ticket channel
      const channel = await this.createTicketChannel(member.guild, member, ticketId, subject, categoryConfig);
      
      // Create ticket data
      const ticket = {
        id: ticketId,
        channelId: channel.id,
        userId: member.id,
        guildId: member.guild.id,
        category,
        subject,
        description,
        status: 'open',
        priority: categoryConfig.defaultPriority || 'normal',
        assignedStaffId: null,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        lastActivity: Date.now(),
        messages: [],
        notes: []
      };

      // Store ticket
      this.activeTickets.set(channel.id, ticket);
      
      // Update user tickets
      if (!this.userTickets.has(member.id)) {
        this.userTickets.set(member.id, new Set());
      }
      this.userTickets.get(member.id).add(channel.id);

      // Save to database
      await this.saveTicket(ticket);

      // Send initial message
      await this.sendTicketWelcome(channel, member, ticket);

      // Set cooldown
      this.setCooldown(member.id);

      logger.info(`Ticket ${ticketId} created by ${member.user.tag}`);

      return ticket;

    } catch (error) {
      logger.error('Error creating ticket:', error);
      throw error;
    }
  }

  /**
   * Create ticket channel
   * @param {Guild} guild - Discord guild
   * @param {GuildMember} member - Guild member
   * @param {string} ticketId - Ticket ID
   * @param {string} subject - Ticket subject
   * @param {object} categoryConfig - Category configuration
   * @returns {TextChannel} Created channel
   */
  async createTicketChannel(guild, member, ticketId, subject, categoryConfig) {
    const channelName = `ticket-${ticketId}-${subject.toLowerCase().replace(/\s+/g, '-').substring(0, 20)}`;
    
    const permissions = [
      {
        id: guild.id,
        deny: [PermissionsBitField.Flags.ViewChannel]
      },
      {
        id: member.id,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.AttachFiles
        ]
      }
    ];

    // Add support role permissions
    if (this.config.supportRoleId) {
      permissions.push({
        id: this.config.supportRoleId,
        allow: [
          PermissionsBitField.Flags.ViewChannel,
          PermissionsBitField.Flags.SendMessages,
          PermissionsBitField.Flags.ReadMessageHistory,
          PermissionsBitField.Flags.ManageChannels
        ]
      });
    }

    const channel = await guild.channels.create({
      name: channelName,
      type: ChannelType.GuildText,
      parent: this.config.categoryId || categoryConfig.categoryId,
      permissionOverwrites: permissions,
      topic: `Ticket ${ticketId} - ${subject}`
    });

    return channel;
  }

  /**
   * Send welcome message to ticket channel
   * @param {TextChannel} channel - Ticket channel
   * @param {GuildMember} member - Ticket creator
   * @param {object} ticket - Ticket data
   */
  async sendTicketWelcome(channel, member, ticket) {
    const embed = buildEmbed({
      type: 'info',
      title: `${EMOJIS.TICKET} Ticket Created`,
      description: `Thank you for creating a ticket! Our support team will be with you shortly.`,
      fields: [
        {
          name: 'Ticket ID',
          value: ticket.id,
          inline: true
        },
        {
          name: 'Category',
          value: ticket.category,
          inline: true
        },
        {
          name: 'Priority',
          value: ticket.priority,
          inline: true
        },
        {
          name: 'Subject',
          value: ticket.subject,
          inline: false
        },
        {
          name: 'Description',
          value: ticket.description || 'No description provided',
          inline: false
        }
      ],
      timestamp: true
    });

    const actionRow = new ActionRowBuilder()
      .addComponents(
        new ButtonBuilder()
          .setCustomId(`ticket_close_${ticket.id}`)
          .setLabel('Close Ticket')
          .setStyle(ButtonStyle.Danger)
          .setEmoji(EMOJIS.LOCK),
        new ButtonBuilder()
          .setCustomId(`ticket_priority_${ticket.id}`)
          .setLabel('Change Priority')
          .setStyle(ButtonStyle.Secondary)
          .setEmoji(EMOJIS.STAR),
        new ButtonBuilder()
          .setCustomId(`ticket_claim_${ticket.id}`)
          .setLabel('Claim Ticket')
          .setStyle(ButtonStyle.Primary)
          .setEmoji(EMOJIS.CROWN)
      );

    await channel.send({ 
      content: `${member.toString()}, welcome to your ticket!`,
      embeds: [embed], 
      components: [actionRow] 
    });
  }

  /**
   * Close a ticket
   * @param {string} channelId - Channel ID
   * @param {GuildMember} member - Member closing ticket
   * @param {string} reason - Close reason
   * @returns {object} Close result
   */
  async closeTicket(channelId, member, reason = 'Ticket closed') {
    try {
      const ticket = this.activeTickets.get(channelId);
      if (!ticket) {
        throw new Error('Ticket not found');
      }

      // Check permissions
      if (ticket.userId !== member.id) {
        const permissionService = getService('permissionService');
        const isStaff = await permissionService.isModerator(member, member.guild);
        if (!isStaff) {
          throw new Error('Only ticket creator or staff can close tickets');
        }
      }

      // Update ticket status
      ticket.status = 'closed';
      ticket.closedBy = member.id;
      ticket.closeReason = reason;
      ticket.closedAt = Date.now();
      ticket.updatedAt = Date.now();

      // Create transcript
      const transcriptService = getService('transcriptService');
      const transcript = await transcriptService.createTranscript(ticket);

      // Send close message
      const channel = member.guild.channels.cache.get(channelId);
      if (channel) {
        const embed = buildEmbed({
          type: 'success',
          title: `${EMOJIS.LOCK} Ticket Closed`,
          description: `This ticket has been closed by ${member.user.tag}`,
          fields: [
            {
              name: 'Reason',
              value: reason,
              inline: false
            },
            {
              name: 'Transcript',
              value: `[View Transcript](${transcript.url})`,
              inline: false
            }
          ],
          timestamp: true
        });

        await channel.send({ embeds: [embed] });
        
        // Archive channel (delete after delay)
        setTimeout(async () => {
          try {
            await channel.delete('Ticket archived');
          } catch (error) {
            logger.error('Error deleting ticket channel:', error);
          }
        }, 5000); // 5 seconds to allow users to see the close message
      }

      // Remove from active tickets
      this.activeTickets.delete(channelId);
      
      // Update user tickets
      const userTickets = this.userTickets.get(ticket.userId);
      if (userTickets) {
        userTickets.delete(channelId);
        if (userTickets.size === 0) {
          this.userTickets.delete(ticket.userId);
        }
      }

      // Save to database
      await this.saveTicket(ticket);

      logger.info(`Ticket ${ticket.id} closed by ${member.user.tag}`);

      return { success: true, transcript };

    } catch (error) {
      logger.error('Error closing ticket:', error);
      throw error;
    }
  }

  /**
   * Handle button interaction for tickets
   * @param {ButtonInteraction} interaction - Button interaction
   */
  async handleButtonInteraction(interaction) {
    try {
      const customId = interaction.customId;
      
      if (!customId.startsWith('ticket_')) return;

      const [, action, ticketId] = customId.split('_');
      const ticket = this.findTicketById(ticketId);
      
      if (!ticket) {
        await interaction.reply({
          content: 'Ticket not found.',
          ephemeral: true
        });
        return;
      }

      switch (action) {
        case 'close':
          await this.handleCloseInteraction(interaction, ticket);
          break;
        case 'priority':
          await this.handlePriorityInteraction(interaction, ticket);
          break;
        case 'claim':
          await this.handleClaimInteraction(interaction, ticket);
          break;
      }

    } catch (error) {
      logger.error('Error handling ticket button interaction:', error);
    }
  }

  /**
   * Handle close interaction
   * @param {ButtonInteraction} interaction - Button interaction
   * @param {object} ticket - Ticket data
   */
  async handleCloseInteraction(interaction, ticket) {
    const modal = new ModalBuilder()
      .setCustomId(`ticket_close_modal_${ticket.id}`)
      .setTitle('Close Ticket')
      .addComponents(
        new ActionRowBuilder().addComponents(
          new TextInputBuilder()
            .setCustomId('reason')
            .setLabel('Reason for closing')
            .setStyle(TextInputStyle.Paragraph)
            .setPlaceholder('Please provide a reason for closing this ticket...')
            .setRequired(true)
            .setMaxLength(1000)
        )
      );

    await interaction.showModal(modal);
  }

  /**
   * Handle priority interaction
   * @param {ButtonInteraction} interaction - Button interaction
   * @param {object} ticket - Ticket data
   */
  async handlePriorityInteraction(interaction, ticket) {
    const selectMenu = new ActionRowBuilder()
      .addComponents(
        new StringSelectMenuBuilder()
          .setCustomId(`ticket_priority_select_${ticket.id}`)
          .setPlaceholder('Select new priority')
          .addOptions([
            {
              label: 'Low',
              value: 'low',
              description: 'Low priority issue',
              emoji: '🔵'
            },
            {
              label: 'Normal',
              value: 'normal',
              description: 'Normal priority issue',
              emoji: '🟢'
            },
            {
              label: 'High',
              value: 'high',
              description: 'High priority issue',
              emoji: '🟡'
            },
            {
              label: 'Urgent',
              value: 'urgent',
              description: 'Urgent priority issue',
              emoji: '🔴'
            }
          ])
      );

    await interaction.reply({
      content: 'Select the new priority for this ticket:',
      components: [selectMenu],
      ephemeral: true
    });
  }

  /**
   * Handle claim interaction
   * @param {ButtonInteraction} interaction - Button interaction
   * @param {object} ticket - Ticket data
   */
  async handleClaimInteraction(interaction, ticket) {
    if (ticket.assignedStaffId) {
      await interaction.reply({
        content: 'This ticket is already claimed.',
        ephemeral: true
      });
      return;
    }

    ticket.assignedStaffId = interaction.user.id;
    ticket.assignedAt = Date.now();
    ticket.updatedAt = Date.now();

    await this.saveTicket(ticket);

    const embed = buildEmbed({
      type: 'success',
      title: `${EMOJIS.CROWN} Ticket Claimed`,
      description: `This ticket has been claimed by ${interaction.user.tag}`,
      timestamp: true
    });

    await interaction.update({ embeds: [embed], components: [] });

    logger.info(`Ticket ${ticket.id} claimed by ${interaction.user.tag}`);
  }

  /**
   * Handle message activity in ticket
   * @param {Message} message - Discord message
   */
  async handleMessageActivity(message) {
    try {
      const ticket = this.activeTickets.get(message.channel.id);
      if (!ticket) return;

      // Ignore bot messages
      if (message.author.bot) return;

      // Update ticket activity
      ticket.lastActivity = Date.now();
      ticket.updatedAt = Date.now();

      // Store message for transcript
      ticket.messages.push({
        id: message.id,
        userId: message.author.id,
        content: message.content,
        timestamp: message.createdTimestamp,
        attachments: message.attachments.map(a => ({
          id: a.id,
          name: a.name,
          url: a.url
        }))
      });

      // Keep only last 100 messages
      if (ticket.messages.length > 100) {
        ticket.messages = ticket.messages.slice(-100);
      }

      await this.saveTicket(ticket);

    } catch (error) {
      logger.error('Error handling ticket message activity:', error);
    }
  }

  /**
   * Find ticket by ID
   * @param {string} ticketId - Ticket ID
   * @returns {object|null} Ticket data
   */
  findTicketById(ticketId) {
    for (const ticket of this.activeTickets.values()) {
      if (ticket.id === ticketId) {
        return ticket;
      }
    }
    return null;
  }

  /**
   * Generate ticket ID
   * @returns {string} Unique ticket ID
   */
  generateTicketId() {
    return (this.ticketCounter++).toString().padStart(4, '0');
  }

  /**
   * Check if user is on cooldown
   * @param {string} userId - User ID
   * @returns {boolean} True if on cooldown
   */
  isOnCooldown(userId) {
    const cooldownEnd = this.cooldowns.get(userId);
    return cooldownEnd && Date.now() < cooldownEnd;
  }

  /**
   * Set cooldown for user
   * @param {string} userId - User ID
   */
  setCooldown(userId) {
    const cooldownEnd = Date.now() + (this.config.cooldownMinutes * TIME.MINUTE);
    this.cooldowns.set(userId, cooldownEnd);
  }

  /**
   * Get user's ticket count
   * @param {string} userId - User ID
   * @returns {number} Ticket count
   */
  getUserTicketCount(userId) {
    const userTickets = this.userTickets.get(userId);
    return userTickets ? userTickets.size : 0;
  }

  /**
   * Save ticket to database
   * @param {object} ticket - Ticket data
   */
  async saveTicket(ticket) {
    try {
      const jsonStore = getService('jsonStore');
      const activeTickets = await jsonStore.read('active_tickets', {});
      
      if (ticket.status === 'open') {
        activeTickets[ticket.channelId] = ticket;
      } else {
        delete activeTickets[ticket.channelId];
        
        // Move to closed tickets
        const closedTickets = await jsonStore.read('closed_tickets', []);
        closedTickets.push(ticket);
        await jsonStore.write('closed_tickets', closedTickets);
      }
      
      await jsonStore.write('active_tickets', activeTickets);
    } catch (error) {
      logger.error('Error saving ticket:', error);
    }
  }

  /**
   * Start cleanup interval for auto-close
   */
  startCleanupInterval() {
    setInterval(async () => {
      await this.checkAutoClose();
    }, 60000); // Check every minute
  }

  /**
   * Check for tickets to auto-close
   */
  async checkAutoClose() {
    if (!this.config.autoClose?.enabled) return;

    const now = Date.now();
    const autoCloseTime = this.config.autoClose.hours * TIME.HOUR;
    const ticketsToClose = [];

    for (const ticket of this.activeTickets.values()) {
      if (now - ticket.lastActivity > autoCloseTime) {
        ticketsToClose.push(ticket);
      }
    }

    for (const ticket of ticketsToClose) {
      try {
        const guild = await this.client.guilds.fetch(ticket.guildId);
        const channel = guild.channels.cache.get(ticket.channelId);
        
        if (channel) {
          await this.closeTicket(ticket.channelId, guild.me, 'Auto-closed due to inactivity');
        }
      } catch (error) {
        logger.error('Error auto-closing ticket:', error);
      }
    }

    if (ticketsToClose.length > 0) {
      logger.info(`Auto-closed ${ticketsToClose.length} inactive tickets`);
    }
  }

  /**
   * Get ticket statistics
   * @param {string} guildId - Guild ID
   * @returns {object} Statistics
   */
  async getStatistics(guildId) {
    try {
      const guildTickets = Array.from(this.activeTickets.values())
        .filter(t => t.guildId === guildId);

      const today = new Date().setHours(0, 0, 0, 0);
      const todayTickets = guildTickets.filter(t => t.createdAt > today);

      const categoryStats = {};
      for (const ticket of guildTickets) {
        categoryStats[ticket.category] = (categoryStats[ticket.category] || 0) + 1;
      }

      return {
        totalActive: guildTickets.length,
        todayCreated: todayTickets.length,
        categories: categoryStats,
        averageResponseTime: this.calculateAverageResponseTime(guildTickets)
      };

    } catch (error) {
      logger.error('Error getting ticket statistics:', error);
      return {};
    }
  }

  /**
   * Calculate average response time
   * @param {Array} tickets - Array of tickets
   * @returns {number} Average response time in minutes
   */
  calculateAverageResponseTime(tickets) {
    const responseTimes = tickets
      .filter(t => t.assignedAt)
      .map(t => (t.assignedAt - t.createdAt) / TIME.MINUTE);

    if (responseTimes.length === 0) return 0;

    return Math.round(responseTimes.reduce((a, b) => a + b) / responseTimes.length);
  }

  /**
   * Get service status
   * @returns {object} Service status
   */
  getStatus() {
    return {
      activeTickets: this.activeTickets.size,
      userTickets: this.userTickets.size,
      cooldowns: this.cooldowns.size,
      config: this.config
    };
  }
}

module.exports = { TicketService };
