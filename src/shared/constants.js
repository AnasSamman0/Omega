/**
 * =============================================================================
 *  Application Constants
 *  Centralized constants for the Discord bot
 * =============================================================================
 */

"use strict";

// Discord.js Permission Flags
const PERMISSIONS = {
  ADMINISTRATOR: 'Administrator',
  MANAGE_GUILD: 'ManageGuild',
  MANAGE_ROLES: 'ManageRoles',
  MANAGE_CHANNELS: 'ManageChannels',
  MANAGE_MESSAGES: 'ManageMessages',
  KICK_MEMBERS: 'KickMembers',
  BAN_MEMBERS: 'BanMembers',
  MANAGE_NICKNAMES: 'ManageNicknames',
  MANAGE_EMOJIS: 'ManageEmojis',
  MANAGE_WEBHOOKS: 'ManageWebhooks',
  VIEW_AUDIT_LOG: 'ViewAuditLog',
  PRIORITY_SPEAKER: 'PrioritySpeaker',
  STREAM: 'Stream',
  CONNECT: 'Connect',
  SPEAK: 'Speak',
  MUTE_MEMBERS: 'MuteMembers',
  DEAFEN_MEMBERS: 'DeafenMembers',
  MOVE_MEMBERS: 'MoveMembers',
  USE_VAD: 'UseVAD',
  CHANGE_NICKNAME: 'ChangeNickname',
  VIEW_GUILD_INSIGHTS: 'ViewGuildInsights',
  SEND_MESSAGES: 'SendMessages',
  SEND_TTS_MESSAGES: 'SendTTSMessages',
  EMBED_LINKS: 'EmbedLinks',
  ATTACH_FILES: 'AttachFiles',
  READ_MESSAGE_HISTORY: 'ReadMessageHistory',
  MENTION_EVERYONE: 'MentionEveryone',
  USE_EXTERNAL_EMOJIS: 'UseExternalEmojis',
  ADD_REACTIONS: 'AddReactions',
  USE_APPLICATION_COMMANDS: 'UseApplicationCommands'
};

// Bot Colors
const COLORS = {
  PRIMARY: 0x5865F2,        // Discord blurple
  SUCCESS: 0x57F287,        // Green
  WARNING: 0xFEE75C,        // Yellow
  DANGER: 0xED4245,         // Red
  INFO: 0x5865F2,           // Blurpe
  SECONDARY: 0x4752C4,      // Dark blurple
  LIGHT: 0xFFFFFF,          // White
  DARK: 0x2C2F33,           // Dark
  PREMIUM: {
    BASIC: 0x95a5a6,        // Gray
    PREMIUM: 0xf1c40f,      // Gold
    VIP: 0xffd700,           // Bright gold
    PRO: 0xff6b6b           // Coral
  }
};

// Emojis
const EMOJIS = {
  SUCCESS: '✅',
  ERROR: '❌',
  WARNING: '⚠️',
  INFO: 'ℹ️',
  LOADING: '⏳',
  TICKET: '🎫',
  LOCK: '🔒',
  UNLOCK: '🔓',
  STAR: '⭐',
  FIRE: '🔥',
  BOLT: '⚡',
  GEAR: '⚙️',
  SHIELD: '🛡️',
  CROWN: '👑',
  MONEY: '💰',
  GIFT: '🎁',
  GAME: '🎮',
  MUSIC: '🎵',
  MICROPHONE: '🎤',
  CAMERA: '📷',
  CHART: '📊',
  BOOK: '📚',
  BULB: '💡',
  ROCKET: '🚀',
  HEART: '❤️',
  THUMBS_UP: '👍',
  THUMBS_DOWN: '👎',
  WAVE: '👋',
  WAVING_HAND: '👋',
  THINKING: '🤔',
  PARTY: '🎉',
  CONFETTI: '🎊'
};

// Time Constants
const TIME = {
  SECOND: 1000,
  MINUTE: 60 * 1000,
  HOUR: 60 * 60 * 1000,
  DAY: 24 * 60 * 60 * 1000,
  WEEK: 7 * 24 * 60 * 60 * 1000,
  MONTH: 30 * 24 * 60 * 60 * 1000,
  YEAR: 365 * 24 * 60 * 60 * 1000
};

// Moderation Constants
const MODERATION = {
  PENALTIES: {
    WARNING: { points: 0, duration: 0 },
    TIMEOUT_10_MIN: { points: 1, duration: 10 * TIME.MINUTE },
    TIMEOUT_30_MIN: { points: 2, duration: 30 * TIME.MINUTE },
    TIMEOUT_1_HOUR: { points: 3, duration: TIME.HOUR },
    TIMEOUT_2_HOURS: { points: 4, duration: 2 * TIME.HOUR },
    TIMEOUT_4_HOURS: { points: 5, duration: 4 * TIME.HOUR },
    TIMEOUT_1_DAY: { points: 6, duration: TIME.DAY },
    KICK: { points: 7, duration: 0 },
    BAN: { points: 8, duration: 0 }
  },
  REASONS: {
    SPAM: 'Spam',
    OFFENSIVE_LANGUAGE: 'Offensive Language',
    HARASSMENT: 'Harassment',
    NSFW: 'NSFW Content',
    SELF_PROMOTION: 'Excessive Self-Promotion',
    MASS_MENTION: 'Mass Mention',
    THREATS: 'Threats',
    SCAM: 'Scam/Phishing',
    RULE_VIOLATION: 'Rule Violation',
    OTHER: 'Other'
  }
};

// Premium Tiers
const PREMIUM_TIERS = {
  BASIC: {
    name: 'Basic',
    price: 0,
    color: COLORS.PREMIUM.BASIC,
    perks: ['Welcome Messages', 'Basic Roles', 'Standard Support'],
    maxServers: 1,
    maxCommands: 50
  },
  PREMIUM: {
    name: 'Premium',
    price: 1000,
    color: COLORS.PREMIUM.PREMIUM,
    perks: ['Custom Roles', 'Priority Support', 'Advanced Analytics', 'Custom Commands'],
    maxServers: 3,
    maxCommands: 200
  },
  VIP: {
    name: 'VIP',
    price: 2500,
    color: COLORS.PREMIUM.VIP,
    perks: ['All Premium Features', 'Voice Priority', 'Server Branding', 'AI Features'],
    maxServers: 5,
    maxCommands: 500
  },
  PRO: {
    name: 'PRO',
    price: 5000,
    color: COLORS.PREMIUM.PRO,
    perks: ['All VIP Features', 'Advanced Backup', 'Monetization Tools', 'Dedicated Support'],
    maxServers: 10,
    maxCommands: 1000
  }
};

// Rate Limits
const RATE_LIMITS = {
  COMMANDS: {
    windowMs: TIME.MINUTE,
    maxRequests: 10
  },
  TICKETS: {
    windowMs: 5 * TIME.MINUTE,
    maxRequests: 3
  },
  GIVEAWAYS: {
    windowMs: TIME.HOUR,
    maxRequests: 5
  },
  MUSIC: {
    windowMs: TIME.MINUTE,
    maxRequests: 20
  },
  API: {
    windowMs: TIME.MINUTE,
    maxRequests: 100
  }
};

// Cache Settings
const CACHE = {
  TTL: {
    USER: TIME.MINUTE * 5,
    GUILD: TIME.MINUTE * 10,
    ROLE: TIME.MINUTE * 15,
    PERMISSION: TIME.MINUTE * 5,
    CONFIG: TIME.HOUR
  },
  MAX_SIZE: {
    USER: 1000,
    GUILD: 100,
    ROLE: 500,
    PERMISSION: 2000,
    CONFIG: 50
  }
};

// File Paths
const PATHS = {
  DATA: 'data',
  CONFIG: 'config',
  LOGS: 'logs',
  BACKUP: 'backup',
  TEMP: 'temp',
  UPLOADS: 'uploads'
};

// Error Messages
const ERROR_MESSAGES = {
  PERMISSION_DENIED: 'You do not have permission to use this command.',
  USER_NOT_FOUND: 'User not found.',
  CHANNEL_NOT_FOUND: 'Channel not found.',
  ROLE_NOT_FOUND: 'Role not found.',
  GUILD_NOT_FOUND: 'Server not found.',
  INVALID_ARGUMENT: 'Invalid argument provided.',
  RATE_LIMITED: 'You are being rate limited. Please try again later.',
  BOT_NO_PERMISSION: 'The bot does not have sufficient permissions.',
  UNKNOWN_ERROR: 'An unknown error occurred. Please try again later.',
  CONFIG_NOT_FOUND: 'Configuration not found.',
  DATABASE_ERROR: 'Database error occurred.',
  VALIDATION_ERROR: 'Validation failed.',
  TIMEOUT: 'Request timed out.',
  UNAUTHORIZED: 'Unauthorized access.',
  FORBIDDEN: 'Access forbidden.',
  NOT_FOUND: 'Resource not found.',
  CONFLICT: 'Resource conflict.',
  TOO_MANY_REQUESTS: 'Too many requests.',
  INTERNAL_SERVER_ERROR: 'Internal server error.'
};

// Success Messages
const SUCCESS_MESSAGES = {
  COMMAND_EXECUTED: 'Command executed successfully.',
  CONFIG_UPDATED: 'Configuration updated successfully.',
  PERMISSION_GRANTED: 'Permission granted successfully.',
  ROLE_ASSIGNED: 'Role assigned successfully.',
  ROLE_REMOVED: 'Role removed successfully.',
  CHANNEL_CREATED: 'Channel created successfully.',
  CHANNEL_DELETED: 'Channel deleted successfully.',
  USER_KICKED: 'User kicked successfully.',
  USER_BANNED: 'User banned successfully.',
  USER_UNBANNED: 'User unbanned successfully.',
  MESSAGE_SENT: 'Message sent successfully.',
  EMBED_CREATED: 'Embed created successfully.',
  TICKET_CREATED: 'Ticket created successfully.',
  TICKET_CLOSED: 'Ticket closed successfully.',
  GIVEAWAY_CREATED: 'Giveaway created successfully.',
  PREMIUM_UPGRADED: 'Premium upgraded successfully.'
};

// Validation Patterns
const PATTERNS = {
  DISCORD_ID: /^\d{17,19}$/,
  DISCORD_TAG: /^.{2,32}#\d{4}$/,
  URL: /^https?:\/\/(www\.)?[-a-zA-Z0-9@:%._\+~#=]{1,256}\.[a-zA-Z0-9()]{1,6}\b([-a-zA-Z0-9()@:%_\+.~#?&=]*)$/,
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  HEX_COLOR: /^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/,
  TIME_FORMAT: /^(\d+[smhdwy])$/,
  MENTION: /^<@!?(\d{17,19})>$/,
  CHANNEL_MENTION: /^<#(\d{17,19})>$/,
  ROLE_MENTION: /^<@&(\d{17,19})>$/
};

// Bot Status
const BOT_STATUS = {
  ONLINE: 'online',
  IDLE: 'idle',
  DND: 'dnd',
  INVISIBLE: 'invisible'
};

// Activity Types
const ACTIVITY_TYPES = {
  PLAYING: 'Playing',
  WATCHING: 'Watching',
  LISTENING: 'Listening to',
  STREAMING: 'Streaming',
  COMPETING: 'Competing in'
};

module.exports = {
  PERMISSIONS,
  COLORS,
  EMOJIS,
  TIME,
  MODERATION,
  PREMIUM_TIERS,
  RATE_LIMITS,
  CACHE,
  PATHS,
  ERROR_MESSAGES,
  SUCCESS_MESSAGES,
  PATTERNS,
  BOT_STATUS,
  ACTIVITY_TYPES
};
