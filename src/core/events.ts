import { Client, Events } from 'discord.js';
import { logger, DiscordLogger } from '@/utils/logger';
import { database } from '@/database/client';
import { cache } from '@/cache/redis';
import { ServiceContainer } from './services';

export class EventHandler {
  private client: Client;
  private services: ServiceContainer;
  private eventHandlers = new Map<string, Function>();

  constructor(client: Client, services: ServiceContainer) {
    this.client = client;
    this.services = services;
    this.setupEventHandlers();
  }

  private setupEventHandlers(): void {
    // Message events
    this.eventHandlers.set(Events.MessageCreate, this.handleMessageCreate.bind(this));
    this.eventHandlers.set(Events.MessageUpdate, this.handleMessageUpdate.bind(this));
    this.eventHandlers.set(Events.MessageDelete, this.handleMessageDelete.bind(this));
    this.eventHandlers.set(Events.MessageBulkDelete, this.handleMessageBulkDelete.bind(this));

    // Guild events
    this.eventHandlers.set(Events.GuildCreate, this.handleGuildCreate.bind(this));
    this.eventHandlers.set(Events.GuildDelete, this.handleGuildDelete.bind(this));
    this.eventHandlers.set(Events.GuildMemberAdd, this.handleGuildMemberAdd.bind(this));
    this.eventHandlers.set(Events.GuildMemberRemove, this.handleGuildMemberRemove.bind(this));
    this.eventHandlers.set(Events.GuildMemberUpdate, this.handleGuildMemberUpdate.bind(this));
    this.eventHandlers.set(Events.GuildBanAdd, this.handleGuildBanAdd.bind(this));
    this.eventHandlers.set(Events.GuildBanRemove, this.handleGuildBanRemove.bind(this));

    // Voice events
    this.eventHandlers.set(Events.VoiceStateUpdate, this.handleVoiceStateUpdate.bind(this));

    // Reaction events
    this.eventHandlers.set(Events.MessageReactionAdd, this.handleMessageReactionAdd.bind(this));
    this.eventHandlers.set(Events.MessageReactionRemove, this.handleMessageReactionRemove.bind(this));

    // Interaction events
    this.eventHandlers.set(Events.InteractionCreate, this.handleInteractionCreate.bind(this));

    // Channel events
    this.eventHandlers.set(Events.ChannelCreate, this.handleChannelCreate.bind(this));
    this.eventHandlers.set(Events.ChannelDelete, this.handleChannelDelete.bind(this));
    this.eventHandlers.set(Events.ChannelUpdate, this.handleChannelUpdate.bind(this));

    // Role events
    this.eventHandlers.set(Events.GuildRoleCreate, this.handleGuildRoleCreate.bind(this));
    this.eventHandlers.set(Events.GuildRoleDelete, this.handleGuildRoleDelete.bind(this));
    this.eventHandlers.set(Events.GuildRoleUpdate, this.handleGuildRoleUpdate.bind(this));

    // Invite events
    this.eventHandlers.set(Events.InviteCreate, this.handleInviteCreate.bind(this));
    this.eventHandlers.set(Events.InviteDelete, this.handleInviteDelete.bind(this));
  }

  public async registerAll(): Promise<void> {
    for (const [event, handler] of this.eventHandlers) {
      this.client.on(event, async (...args: any[]) => {
        try {
          await handler(...args);
        } catch (error) {
          logger.error(`Error in event handler for ${event}:`, error);
        }
      });
    }

    logger.info(`Registered ${this.eventHandlers.size} event handlers`);
  }

  // Message Events
  private async handleMessageCreate(message: any): Promise<void> {
    if (message.author.bot || !message.guild) return;

    // Update user last seen
    await this.updateUserLastSeen(message.guildId, message.author.id);

    // Cache message for moderation
    await this.cacheMessage(message);

    // Log to database
    await this.logMessageEvent('message_create', message);
  }

  private async handleMessageUpdate(oldMessage: any, newMessage: any): Promise<void> {
    if (newMessage.author?.bot || !newMessage.guild) return;

    // Log message update
    await this.logMessageEvent('message_update', newMessage, { oldContent: oldMessage.content });
  }

  private async handleMessageDelete(message: any): Promise<void> {
    if (message.author?.bot || !message.guild) return;

    // Log message deletion
    await this.logMessageEvent('message_delete', message);
  }

  private async handleMessageBulkDelete(messages: any[]): Promise<void> {
    if (!messages.length) return;

    // Log bulk deletion
    await database.getClient().auditLog.create({
      data: {
        guildId: messages[0].guildId,
        userId: 'system',
        action: 'message_bulk_delete',
        metadata: { count: messages.length, messageIds: messages.map((m: any) => m.id) },
      },
    });
  }

  // Guild Events
  private async handleGuildCreate(guild: any): Promise<void> {
    logger.info(`Joined new guild: ${guild.name} (${guild.id})`);

    // Initialize guild in database
    await database.upsertGuild({
      guildId: guild.id,
      name: guild.name,
      ownerId: guild.ownerId,
    });

    // Create audit log entry
    await database.createAuditLog({
      guildId: guild.id,
      userId: 'system',
      action: 'guild_join',
      targetId: guild.id,
      targetType: 'guild',
      metadata: { name: guild.name, memberCount: guild.memberCount },
    });
  }

  private async handleGuildDelete(guild: any): Promise<void> {
    logger.info(`Left guild: ${guild.name} (${guild.id})`);

    // Create audit log entry
    await database.createAuditLog({
      guildId: guild.id,
      userId: 'system',
      action: 'guild_leave',
      targetId: guild.id,
      targetType: 'guild',
      metadata: { name: guild.name },
    });
  }

  private async handleGuildMemberAdd(member: any): Promise<void> {
    // Add user to database
    await database.upsertGuildUser({
      guildId: member.guild.id,
      userId: member.id,
      username: member.user.username,
      displayName: member.displayName,
      avatar: member.user.displayAvatarURL(),
      joinedAt: new Date(),
      isBot: member.user.bot,
    });

    // Create audit log entry
    await database.createAuditLog({
      guildId: member.guild.id,
      userId: member.id,
      action: 'member_join',
      targetId: member.id,
      targetType: 'user',
      metadata: { username: member.user.username },
    });
  }

  private async handleGuildMemberRemove(member: any): Promise<void> {
    // Update user last seen
    await this.updateUserLastSeen(member.guild.id, member.id);

    // Create audit log entry
    await database.createAuditLog({
      guildId: member.guild.id,
      userId: member.id,
      action: 'member_leave',
      targetId: member.id,
      targetType: 'user',
      metadata: { username: member.user.username },
    });
  }

  private async handleGuildMemberUpdate(oldMember: any, newMember: any): Promise<void> {
    // Check for role changes
    if (oldMember.roles.cache.size !== newMember.roles.cache.size) {
      await database.createAuditLog({
        guildId: newMember.guild.id,
        userId: newMember.id,
        action: 'member_roles_update',
        targetId: newMember.id,
        targetType: 'user',
        metadata: { 
          oldRoleCount: oldMember.roles.cache.size,
          newRoleCount: newMember.roles.cache.size,
        },
      });
    }

    // Check for nickname changes
    if (oldMember.nickname !== newMember.nickname) {
      await database.createAuditLog({
        guildId: newMember.guild.id,
        userId: newMember.id,
        action: 'member_nickname_update',
        targetId: newMember.id,
        targetType: 'user',
        metadata: { 
          oldNickname: oldMember.nickname,
          newNickname: newMember.nickname,
        },
      });
    }
  }

  private async handleGuildBanAdd(ban: any): Promise<void> {
    await database.createAuditLog({
      guildId: ban.guild.id,
      userId: ban.user.id,
      action: 'member_banned',
      targetId: ban.user.id,
      targetType: 'user',
      metadata: { 
        username: ban.user.username,
        reason: ban.reason,
      },
    });
  }

  private async handleGuildBanRemove(ban: any): Promise<void> {
    await database.createAuditLog({
      guildId: ban.guild.id,
      userId: ban.user.id,
      action: 'member_unbanned',
      targetId: ban.user.id,
      targetType: 'user',
      metadata: { username: ban.user.username },
    });
  }

  // Voice Events
  private async handleVoiceStateUpdate(oldState: any, newState: any): Promise<void> {
    const userId = newState.member?.id || oldState.member?.id;
    const guildId = newState.guild?.id || oldState.guild?.id;

    if (!userId || !guildId) return;

    // Handle voice join
    if (!oldState.channelId && newState.channelId) {
      await database.createAuditLog({
        guildId,
        userId,
        action: 'voice_join',
        targetId: newState.channelId,
        targetType: 'channel',
        metadata: { channelId: newState.channelId },
      });
    }

    // Handle voice leave
    if (oldState.channelId && !newState.channelId) {
      await database.createAuditLog({
        guildId,
        userId,
        action: 'voice_leave',
        targetId: oldState.channelId,
        targetType: 'channel',
        metadata: { channelId: oldState.channelId },
      });
    }

    // Handle voice move
    if (oldState.channelId && newState.channelId && oldState.channelId !== newState.channelId) {
      await database.createAuditLog({
        guildId,
        userId,
        action: 'voice_move',
        targetId: newState.channelId,
        targetType: 'channel',
        metadata: { 
          fromChannelId: oldState.channelId,
          toChannelId: newState.channelId,
        },
      });
    }
  }

  // Reaction Events
  private async handleMessageReactionAdd(reaction: any, user: any): Promise<void> {
    if (user.bot) return;

    await database.createAuditLog({
      guildId: reaction.message.guild.id,
      userId: user.id,
      action: 'reaction_add',
      targetId: reaction.message.id,
      targetType: 'message',
      metadata: { 
        emoji: reaction.emoji.name,
        messageId: reaction.message.id,
      },
    });
  }

  private async handleMessageReactionRemove(reaction: any, user: any): Promise<void> {
    if (user.bot) return;

    await database.createAuditLog({
      guildId: reaction.message.guild.id,
      userId: user.id,
      action: 'reaction_remove',
      targetId: reaction.message.id,
      targetType: 'message',
      metadata: { 
        emoji: reaction.emoji.name,
        messageId: reaction.message.id,
      },
    });
  }

  // Interaction Events
  private async handleInteractionCreate(interaction: any): Promise<void> {
    // Log interaction
    await database.createAuditLog({
      guildId: interaction.guildId,
      userId: interaction.user.id,
      action: 'interaction_create',
      targetId: interaction.id,
      targetType: 'interaction',
      metadata: { 
        type: interaction.type,
        commandName: interaction.commandName,
      },
    });
  }

  // Channel Events
  private async handleChannelCreate(channel: any): Promise<void> {
    if (!channel.guild) return;

    await database.createAuditLog({
      guildId: channel.guild.id,
      userId: 'system',
      action: 'channel_create',
      targetId: channel.id,
      targetType: 'channel',
      metadata: { 
        name: channel.name,
        type: channel.type,
      },
    });
  }

  private async handleChannelDelete(channel: any): Promise<void> {
    if (!channel.guild) return;

    await database.createAuditLog({
      guildId: channel.guild.id,
      userId: 'system',
      action: 'channel_delete',
      targetId: channel.id,
      targetType: 'channel',
      metadata: { 
        name: channel.name,
        type: channel.type,
      },
    });
  }

  private async handleChannelUpdate(oldChannel: any, newChannel: any): Promise<void> {
    if (!newChannel.guild) return;

    await database.createAuditLog({
      guildId: newChannel.guild.id,
      userId: 'system',
      action: 'channel_update',
      targetId: newChannel.id,
      targetType: 'channel',
      metadata: { 
        name: newChannel.name,
        type: newChannel.type,
      },
    });
  }

  // Role Events
  private async handleGuildRoleCreate(role: any): Promise<void> {
    await database.createAuditLog({
      guildId: role.guild.id,
      userId: 'system',
      action: 'role_create',
      targetId: role.id,
      targetType: 'role',
      metadata: { 
        name: role.name,
        color: role.color,
      },
    });
  }

  private async handleGuildRoleDelete(role: any): Promise<void> {
    await database.createAuditLog({
      guildId: role.guild.id,
      userId: 'system',
      action: 'role_delete',
      targetId: role.id,
      targetType: 'role',
      metadata: { name: role.name },
    });
  }

  private async handleGuildRoleUpdate(oldRole: any, newRole: any): Promise<void> {
    await database.createAuditLog({
      guildId: newRole.guild.id,
      userId: 'system',
      action: 'role_update',
      targetId: newRole.id,
      targetType: 'role',
      metadata: { 
        name: newRole.name,
        oldName: oldRole.name,
        color: newRole.color,
      },
    });
  }

  // Invite Events
  private async handleInviteCreate(invite: any): Promise<void> {
    await database.createAuditLog({
      guildId: invite.guild.id,
      userId: invite.inviter?.id || 'system',
      action: 'invite_create',
      targetId: invite.code,
      targetType: 'invite',
      metadata: { 
        code: invite.code,
        uses: invite.uses,
        maxUses: invite.maxUses,
      },
    });
  }

  private async handleInviteDelete(invite: any): Promise<void> {
    await database.createAuditLog({
      guildId: invite.guild.id,
      userId: 'system',
      action: 'invite_delete',
      targetId: invite.code,
      targetType: 'invite',
      metadata: { code: invite.code },
    });
  }

  // Helper Methods
  private async updateUserLastSeen(guildId: string, userId: string): Promise<void> {
    await cache.set(`user:${userId}:last_seen:${guildId}`, Date.now(), 86400); // 24 hours
  }

  private async cacheMessage(message: any): Promise<void> {
    const messageData = {
      id: message.id,
      content: message.content,
      authorId: message.author.id,
      guildId: message.guildId,
      channelId: message.channelId,
      createdAt: message.createdTimestamp,
    };

    await cache.set(`message:${message.id}`, messageData, 3600); // 1 hour
  }

  private async logMessageEvent(action: string, message: any, extraData: any = {}): Promise<void> {
    await database.createAuditLog({
      guildId: message.guildId,
      userId: message.author?.id || 'unknown',
      action,
      targetId: message.id,
      targetType: 'message',
      metadata: {
        content: message.content?.slice(0, 1000), // Limit content size
        channelId: message.channelId,
        ...extraData,
      },
    });
  }
}
