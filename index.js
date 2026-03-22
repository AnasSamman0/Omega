/**
 * ================================================================
 *  Discord Bot — index.js v3.0 FINAL
 *  🚀 Maximum performance & stability
 * ================================================================
 */
"use strict";

require("dotenv").config();

const { Client, GatewayIntentBits, Partials, Events } = require("discord.js");

// ── Systems ────────────────────────────────────────────────────────────────
const moderation  = require("./systems/moderation.js");
const levels      = require("./systems/levels.js");
const welcome     = require("./systems/welcome.js");
const raid        = require("./systems/raid.js");
const logs        = require("./systems/logs.js");
const fun         = require("./systems/fun.js");
const info        = require("./systems/info.js");
const tickets     = require("./systems/tickets.js");
const ticketSetup = require("./systems/ticket_setup.js");
const roles       = require("./systems/roles.js");
const staffWatch  = require("./systems/staff_watch.js");
const { reloadCustomWords } = require("./detector.js");
const verification = require("./systems/verification.js");
const giveaway     = require("./systems/giveaway.js");
const automod      = require("./systems/automod.js");
const extras       = require("./systems/extras.js");
const i18n       = require("./i18n.js");
const slash      = require("./systems/slash.js");
const { readJSON, flushAll } = require("./utils.js");

// ── Interaction Handlers (priority order) ──────────────────────────────────
const INTERACTION_HANDLERS = [
  ticketSetup,
  tickets,
  roles,
  verification,
  giveaway,
  automod,
  extras,
];

// ── Command Router ─────────────────────────────────────────────────────────
// Map: prefix → handler function (O(1) lookup)
const CMD_MAP = [
  [c => c === "-إعداد-رتب" || c === "-اعداد-رتب",                             m => roles.handleCommand(m)],
  [c => c.startsWith("-رتبة") || c.startsWith("-سجل-إداري") || c.startsWith("-إعداد-رقابة"), m => staffWatch.handleCommand(m)],
  [c => c === "-إعداد-تذاكر" || c === "-اعداد-تذاكر",                          m => ticketSetup.handleCommand(m)],
  [c => c === "-تذكرة" || c === "-ticket",                                      m => tickets.handleCommand(m)],
  [c => c === "-ترتيب" || c === "-xp-هذا-الاسبوع" || c === "-xp-week" ||
        c.startsWith("-مستوى") || c.startsWith("-إعادة-xp") ||
        c.startsWith("-reset-xp") || c.startsWith("-رتبة-مستوى"),              m => levels.handleCommand(m)],
  [c => c.startsWith("-دعوات"),                                                 m => welcome.handleCommand(m)],
  [c => c === "-رفع-raid" || c === "-حالة-raid",                               m => raid.handleCommand(m)],
  [c => c.startsWith("-استطلاع") || c.startsWith("-اختار") ||
        c.startsWith("-أمر") || c.startsWith("-امر"),                          m => fun.handleCommand(m)],
  [c => c.startsWith("-معلومات") || c === "-سيرفر",                            m => info.handleCommand(m)],
  [c => c === "-إعداد-تحقق" || c === "-اعداد-تحقق",              m => verification.handleCommand(m)],
  [c => c.startsWith("-سحب") || c.startsWith("-giveaway") || c.startsWith("-إنهاء-سحب"), m => giveaway.handleCommand(m)],
  [c => c === "-إعداد-اوتومود" || c === "-إعداد-automod",          m => automod.handleCommand(m)],
  [c => c === "-إحصائيات" || c === "-stats" || c.startsWith("-جدول") || c.startsWith("-sticky") || c.startsWith("-starboard"), m => extras.handleCommand(m)],
  [() => true,                                                       m => moderation.handleCommand(m)],
];

async function routeCommand(message) {
  const c = message.content.trim();
  for (const [test, handler] of CMD_MAP) {
    if (test(c)) {
      await handler(message).catch(e => { console.error("❌ cmd:", e.message); });
      return; // توقف بعد أول handler مطابق
    }
  }
}

// ── Interval Cleanup ─────────────────────────────────────────────────────────────
const intervals = new Set();

function setIntervalTracked(callback, ms) {
  const id = setInterval(callback, ms);
  intervals.add(id);
  return id;
}

function clearAllIntervals() {
  for (const id of intervals) {
    clearInterval(id);
  }
  intervals.clear();
}

// ═══════════════════════════════════════════════════════════════════════════
//  Client
// ═══════════════════════════════════════════════════════════════════════════

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildInvites,
    GatewayIntentBits.GuildBans,
    GatewayIntentBits.GuildMessageReactions,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildModeration,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
});

// ═══════════════════════════════════════════════════════════════════════════
//  Ready
// ═══════════════════════════════════════════════════════════════════════════

client.once(Events.ClientReady, async () => {
  console.log(`\n✅  ${client.user.tag} Online`);
  console.log(`📊  Guilds: ${client.guilds.cache.size}`);

  // تحميل الترجمات
  i18n.loadAll();

  // تسجيل slash commands
  await slash.registerCommands(client).catch(e => console.error("❌ Slash register:", e.message));

  // Custom words
  const cw = readJSON("custom_words.json") || { added: [], removed: [] };
  reloadCustomWords(cw.added, cw.removed);

  // Invite cache
  for (const [, g] of client.guilds.cache) {
    welcome.cacheInvites(g).catch(() => {});
  }

  // Voice XP — every 1 min
  setIntervalTracked(() => {
    for (const [, g] of client.guilds.cache) levels.voiceTick(g).catch(() => {});
  }, 60_000);

  // Weekly role — check every min, apply Sunday 00:00
  setIntervalTracked(() => {
    const n = new Date();
    if (n.getDay() === 0 && n.getHours() === 0 && n.getMinutes() < 2) {
      for (const [, g] of client.guilds.cache) levels.updateWeeklyTop(g).catch(() => {});
    }
  }, 60_000);

  // Auto-close tickets — every 30 min
  setIntervalTracked(() => {
    for (const [, g] of client.guilds.cache) tickets.autoCloseTick(g).catch(() => {});
  }, 30 * 60_000);

  // Audit log polling — كل 5 ثوانٍ لرقابة الإداريين
  setIntervalTracked(async () => {
    for (const [, g] of client.guilds.cache) {
      try {
        const entries = await g.fetchAuditLogs({ limit: 5 }).catch(() => null);
        if (!entries) continue;
        for (const [, entry] of entries.entries) {
          // تجنب معالجة نفس الإجراء مرتين
          if (!staffWatch._processed) staffWatch._processed = new Set();
          if (staffWatch._processed.has(entry.id)) continue;
          staffWatch._processed.add(entry.id);
          if (staffWatch._processed.size > 200) {
            const arr = [...staffWatch._processed];
            staffWatch._processed = new Set(arr.slice(-100));
          }
          const typeMap = {
            20: "MemberKick", 22: "MemberBanAdd", 24: "MemberUpdate", 31: "MemberNickUpdate"
          };
          const typeName = typeMap[entry.action];
          if (typeName) {
            staffWatch.handleGuildAuditLog(g, typeName, entry).catch(() => {});
          }
        }
      } catch {}
    }
  }, 5000);

  // إعادة السحوبات المجدولة
  await giveaway.restoreGiveaways(client.guilds.cache).catch(() => {});

  // تحديث قنوات الإحصائيات كل 10 دقائق
  setIntervalTracked(async () => {
    for (const [, g] of client.guilds.cache) {
      extras.updateStatChannels(g).catch(() => {});
    }
  }, 10 * 60_000);

  console.log(`🚀  All systems operational.\n`);
});

// ═══════════════════════════════════════════════════════════════════════════
//  Message Create
// ═══════════════════════════════════════════════════════════════════════════

client.on(Events.MessageCreate, async (message) => {
  if (message.author.bot || !message.guild) return;
  const content = message.content.trim();
  if (!content) return;

  // Non-blocking background tasks
  levels.handleMessage(message).catch(() => {});
  tickets.handleMessageActivity(message).catch(() => {});

  // Commands
  if (content.startsWith("-")) {
    await routeCommand(message);
    return;
  }

  // AutoMod
  automod.analyzeMessage(message, moderation).catch(() => {});
  // Sticky messages
  extras.handleStickyMessage(message).catch(() => {});
  // Moderation detection
  moderation.handleDetection(message, client).catch(() => {});
});

// ═══════════════════════════════════════════════════════════════════════════
//  Interaction Create
// ═══════════════════════════════════════════════════════════════════════════

client.on(Events.InteractionCreate, async (interaction) => {
  // Slash Commands
  if (interaction.isChatInputCommand() || interaction.isContextMenuCommand()) {
    await slash.handleSlashCommand(interaction).catch(e => console.error("❌ slash:", e.message));
    return;
  }

  // Language Select
  if (interaction.isStringSelectMenu() && interaction.customId === "lang_select") {
    await slash.handleLangSelect(interaction).catch(e => console.error("❌ lang:", e.message));
    return;
  }

  if (!interaction.isButton() && !interaction.isModalSubmit() && !interaction.isStringSelectMenu()) return;

  // Try each handler in order
  for (const sys of INTERACTION_HANDLERS) {
    try {
      let handled = false;
      if (interaction.isModalSubmit()) {
        // Modal submits — جرّب handleModal أولاً ثم handleInteraction
        if (sys.handleModal) handled = await sys.handleModal(interaction);
        if (!handled && sys.handleInteraction) handled = await sys.handleInteraction(interaction);
      } else {
        if (sys.handleInteraction) handled = await sys.handleInteraction(interaction);
      }
      if (handled) return;
    } catch (e) {
      console.error(`❌ interaction:`, e.message);
    }
  }

  // Moderation buttons (confirm/reject)
  if (interaction.isButton()) {
    moderation.handleButton(interaction).catch(e => console.error("❌ mod button:", e.message));
  }
});

// ═══════════════════════════════════════════════════════════════════════════
//  Guild Events
// ═══════════════════════════════════════════════════════════════════════════

client.on(Events.GuildMemberAdd, (member) => {
  welcome.handleMemberJoin(member).catch(() => {});
  raid.handleJoin(member, null).catch(() => {});
});

client.on(Events.GuildMemberRemove, (member) => {
  welcome.handleMemberLeave(member).catch(() => {});
  logs.logMemberLeave(member).catch(() => {});
});

client.on(Events.GuildMemberUpdate, (old, neo) => {
  logs.logMemberRoleUpdate(old, neo).catch(() => {});
  logs.logNicknameChange(old, neo).catch(() => {});
});

client.on(Events.MessageDelete,  msg       => logs.logMessageDelete(msg).catch(() => {}));
client.on(Events.GuildBanAdd,    ban       => logs.logBan(ban).catch(() => {}));
client.on(Events.GuildBanRemove, ban       => logs.logUnban(ban).catch(() => {}));

client.on(Events.MessageUpdate, (old, neo) => {
  logs.logMessageUpdate(old, neo).catch(() => {});
  if (!neo.author?.bot && neo.guild && neo.content) {
    moderation.handleDetection(neo, client).catch(() => {});
  }
});

client.on(Events.VoiceStateUpdate, (old, neo) => {
  const uid = neo.member?.id || old.member?.id;
  if (!uid) return;
  if (!old.channelId && neo.channelId)  levels.handleVoiceJoin(uid);
  if (old.channelId  && !neo.channelId) levels.handleVoiceLeave(uid);
});

client.on(Events.InviteCreate, inv => welcome.cacheInvites(inv.guild).catch(() => {}));

// ── Reactions (Starboard) ─────────────────────────────────────────────────
client.on(Events.MessageReactionAdd, async (reaction, user) => {
  if (reaction.partial) try { await reaction.fetch(); } catch { return; }
  extras.handleReactionAdd(reaction, user).catch(() => {});
});
client.on(Events.InviteDelete, inv => welcome.cacheInvites(inv.guild).catch(() => {}));

// ═══════════════════════════════════════════════════════════════════════════
//  Error Handling
// ═══════════════════════════════════════════════════════════════════════════

process.on("unhandledRejection", r  => console.error("⚠️ Rejection:", r?.message || r));
process.on("uncaughtException",  e  => { console.error("💥 Exception:", e.message); flushAll(); clearAllIntervals(); });
process.on("SIGINT",  () => { flushAll(); clearAllIntervals(); process.exit(0); });
process.on("SIGTERM", () => { flushAll(); clearAllIntervals(); process.exit(0); });

// ═══════════════════════════════════════════════════════════════════════════
//  Login
// ═══════════════════════════════════════════════════════════════════════════

const BOT_TOKEN = process.env.BOT_TOKEN;
if (!BOT_TOKEN) { console.error("❌ BOT_TOKEN missing"); process.exit(1); }
client.login(BOT_TOKEN).catch(e => { console.error("❌ Login failed:", e.message); process.exit(1); });
