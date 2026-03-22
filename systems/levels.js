/**
 * systems/levels.js v2.0 — XP + Levels + Weekly Top
 * تكامل مع roles.js لرتب المستويات
 */
"use strict";

const { getConfig, isMod, readJSON, writeJSON, ts, COLORS, buildEmbed, clampXP } = require("../utils.js");

const XP_MIN         = 15;
const XP_MAX         = 25;
const XP_COOLDOWN_MS = 60_000;
const XP_VOICE_MIN   = 5;

// XP مطلوب للمستوى N
function xpForLevel(n) { return Math.floor(100 * Math.pow(n, 1.5)); }

function getLevelFromXP(xp) {
  let level = 0, total = 0;
  while (true) {
    const need = xpForLevel(level + 1);
    if (total + need > xp) break;
    total += need;
    level++;
  }
  return level;
}

function getProgressToNext(xp) {
  const level = getLevelFromXP(xp);
  let total = 0;
  for (let i = 1; i <= level; i++) total += xpForLevel(i);
  const needed  = xpForLevel(level + 1);
  const current = xp - total;
  return { level, current, needed, pct: Math.floor((current / needed) * 100) };
}

function getWeekStart() {
  const d   = new Date();
  const day = d.getDay();
  d.setDate(d.getDate() - day + (day === 0 ? -6 : 1));
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function getLevels()      { return readJSON("levels.json") || {}; }
function saveLevels(d)    { writeJSON("levels.json", d); }

function ensureUser(data, userId) {
  if (!data[userId]) data[userId] = { xp: 0, level: 0, weeklyXp: 0, lastMessage: 0, weekStart: getWeekStart() };
  return data[userId];
}

const voiceActive = new Map();

// ═══════════════════════════════════════════════════════════════════════════
//  handleMessage
// ═══════════════════════════════════════════════════════════════════════════

async function handleMessage(message) {
  if (message.author.bot || !message.guild) return;

  const data = getLevels();
  const user = ensureUser(data, message.author.id);
  const now  = Date.now();

  if (now - user.lastMessage < XP_COOLDOWN_MS) return;
  user.lastMessage = now;

  // تحقق من الأسبوع
  const ws = getWeekStart();
  if ((user.weekStart || 0) < ws) { user.weeklyXp = 0; user.weekStart = ws; }

  const gained   = XP_MIN + Math.floor(Math.random() * (XP_MAX - XP_MIN + 1));
  const oldLevel = user.level;
  const { clampXP } = require("../utils.js");
  user.xp = clampXP(user.xp + gained);
  user.weeklyXp = Math.min(user.weeklyXp + gained, 10_000_000);
  user.level     = getLevelFromXP(user.xp);

  saveLevels(data);

  if (user.level > oldLevel) {
    await handleLevelUp(message.guild, message.member, user.level, message.channel);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  Voice XP
// ═══════════════════════════════════════════════════════════════════════════

function handleVoiceJoin(userId) { if (!voiceActive.has(userId)) voiceActive.set(userId, Date.now()); }
function handleVoiceLeave(userId) { voiceActive.delete(userId); }

async function voiceTick(guild) {
  if (!voiceActive.size) return;
  const data = getLevels();
  // نظّف الإدخالات القديمة (أكثر من 24 ساعة)
  const now = Date.now();
  for (const [uid, joinTime] of voiceActive) {
    if (now - joinTime > 24 * 3600_000) voiceActive.delete(uid);
  }
  for (const [userId] of voiceActive) {
    let member;
    try { member = await guild.members.fetch(userId); } catch { voiceActive.delete(userId); continue; }
    if (!member.voice?.channel || member.voice.selfDeaf || member.voice.serverDeaf) { voiceActive.delete(userId); continue; }

    const user     = ensureUser(data, userId);
    const oldLevel = user.level;
    user.xp       += XP_VOICE_MIN;
    user.weeklyXp += XP_VOICE_MIN;
    user.level     = getLevelFromXP(user.xp);

    if (user.level > oldLevel) {
      await handleLevelUp(guild, member, user.level, null);
    }
  }
  saveLevels(data);
}

// ═══════════════════════════════════════════════════════════════════════════
//  Level Up
// ═══════════════════════════════════════════════════════════════════════════

async function handleLevelUp(guild, member, newLevel, fallback) {
  const config = getConfig();

  // ── تحديث رتبة النشاط عبر roles.js ───────────────────────────────────
  try {
    const rolesSystem = require("./roles.js");
    await rolesSystem.handleLevelUp(guild, member, newLevel);
  } catch {}

  // ── إشعار الترقية ─────────────────────────────────────────────────────
  const ch = config.levelUpChannelId
    ? await guild.channels.fetch(config.levelUpChannelId).catch(() => null)
    : fallback;
  if (!ch) return;

  // إيجاد اسم الرتبة الجديدة
  let roleName = "";
  try {
    const { ACTIVITY_ROLES, getRolesData } = require("./roles.js");
    const data = getRolesData();
    const eligible = ACTIVITY_ROLES.filter(r => newLevel >= r.level && data.activityRoleIds[r.key]);
    if (eligible.length) roleName = `
🎭 رتبتك الجديدة: **${eligible[eligible.length - 1].name}**`;
  } catch {}

  const data = getLevels();
  const prog  = getProgressToNext(data[member.id]?.xp || 0);
  const bar   = "█".repeat(Math.floor(prog.pct / 5)) + "░".repeat(20 - Math.floor(prog.pct / 5));

  const embed = buildEmbed({
    color: COLORS.gold,
    title: "🎉 ترقية مستوى!",
    description: `<@${member.id}> وصل إلى **المستوى ${newLevel}** 🚀${roleName}`,
    thumbnail: member.user.displayAvatarURL(),
    fields: [
      { name: "📊 XP الكلي",  value: String(data[member.id]?.xp || 0), inline: true },
      { name: "📈 التقدم",    value: `\`${bar}\` ${prog.current}/${prog.needed}`, inline: true },
    ],
    timestamp: true,
    footer:    "استمر في التحدث للترقية!",
  });

  await ch.send({ embeds: [embed] }).catch(() => {});
}

// ═══════════════════════════════════════════════════════════════════════════
//  Weekly Top
// ═══════════════════════════════════════════════════════════════════════════

async function updateWeeklyTop(guild) {
  const config = getConfig();
  const roleId = config.weeklyTopRoleId;
  if (!roleId) return;

  const data    = getLevels();
  const entries = Object.entries(data).sort((a, b) => (b[1].weeklyXp||0) - (a[1].weeklyXp||0));
  if (!entries.length || !entries[0][1].weeklyXp) return;

  const [topId] = entries[0];

  try {
    const members = await guild.members.fetch();
    for (const [, m] of members) {
      if (m.roles.cache.has(roleId) && m.id !== topId) {
        await m.roles.remove(roleId).catch(() => {});
      }
    }
    const top = await guild.members.fetch(topId).catch(() => null);
    if (top) await top.roles.add(roleId).catch(() => {});

    const ch = config.levelUpChannelId ? await guild.channels.fetch(config.levelUpChannelId).catch(() => null) : null;
    if (ch) {
      const role = await guild.roles.fetch(roleId).catch(() => null);
      await ch.send({ embeds: [buildEmbed({
        color: COLORS.gold,
        title: "🏆 أكثر متكلم هذا الأسبوع!",
        description: `🎉 <@${topId}> حصل على رتبة **${role?.name || roleId}**!`,
        fields: [{ name: "📊 XP الأسبوع", value: String(entries[0][1].weeklyXp || 0), inline: true }],
        timestamp: true,
        footer:    "Weekly Top Role",
      })]}).catch(() => {});
    }
  } catch (e) { console.error("❌ Weekly:", e.message); }

  // Reset
  for (const [uid] of entries) {
    data[uid].weeklyXp  = 0;
    data[uid].weekStart = getWeekStart();
  }
  saveLevels(data);
}

// ═══════════════════════════════════════════════════════════════════════════
//  Commands
// ═══════════════════════════════════════════════════════════════════════════

async function handleCommand(message) {
  const c = message.content.trim();

  if (c === "-ترتيب")         { await cmdLB(message);             return true; }
  if (c.startsWith("-مستوى")) { await cmdLevel(message);          return true; }
  if (c.startsWith("-إعادة-xp") || c.startsWith("-reset-xp")) {
    if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }
    await cmdResetXP(message);
    return true;
  }
  if (c.startsWith("-رتبة-مستوى")) {
    if (!isMod(message.member)) { await message.reply("⛔ للمشرفين فقط."); return true; }
    await cmdSetLevelRole(message);
    return true;
  }
  if (c === "-xp-هذا-الاسبوع" || c === "-xp-week") {
    await cmdWeeklyLB(message);
    return true;
  }
  return false;
}

async function cmdLB(message) {
  const data    = getLevels();
  const entries = Object.entries(data).sort((a, b) => b[1].xp - a[1].xp).slice(0, 10);
  if (!entries.length) { await message.reply("📋 لا يوجد بيانات XP."); return; }

  const medals = ["🥇","🥈","🥉"];
  const lines  = entries.map(([uid, d], i) => {
    const { level, current, needed } = getProgressToNext(d.xp);
    const bar = "█".repeat(Math.floor((current/needed)*10)) + "░".repeat(10 - Math.floor((current/needed)*10));
    return `${medals[i] || `**${i+1}.**`} <@${uid}>\nالمستوى **${level}** | \`${bar}\` ${d.xp} XP`;
  });

  await message.reply({ embeds: [buildEmbed({
    color: COLORS.gold,
    title: "🏆 أكثر المتكلمين",
    description: lines.join("\n\n"),
    timestamp: true,
    footer:    "XP الكتابة + الصوت",
  })]});
}

async function cmdWeeklyLB(message) {
  const data    = getLevels();
  const entries = Object.entries(data).sort((a, b) => (b[1].weeklyXp||0) - (a[1].weeklyXp||0)).slice(0, 10);
  if (!entries.length) { await message.reply("📋 لا يوجد بيانات هذا الأسبوع."); return; }

  const medals = ["🥇","🥈","🥉"];
  const lines  = entries.map(([uid, d], i) =>
    `${medals[i] || `**${i+1}.**`} <@${uid}> — **${d.weeklyXp || 0}** XP`
  );

  await message.reply({ embeds: [buildEmbed({
    color: COLORS.primary,
    title: "📅 ترتيب هذا الأسبوع",
    description: lines.join("\n"),
    timestamp: true,
    footer:    "يُعاد تصفيره كل أحد",
  })]});
}

async function cmdLevel(message) {
  const target = message.mentions.users.first() || message.author;
  const data   = getLevels();
  const user   = ensureUser(data, target.id);
  const { level, current, needed, pct } = getProgressToNext(user.xp);
  const bar    = "█".repeat(Math.floor(pct/5)) + "░".repeat(20 - Math.floor(pct/5));

  await message.reply({ embeds: [buildEmbed({
    color: COLORS.primary,
    title: `⭐ ${target.username}`,
    thumbnail: target.displayAvatarURL(),
    fields: [
      { name: "📊 المستوى",    value: String(level),             inline: true },
      { name: "✨ XP الكلي",   value: String(user.xp),           inline: true },
      { name: "📅 XP الأسبوع", value: String(user.weeklyXp||0),  inline: true },
      { name: "📈 التقدم",     value: `\`${bar}\` ${current}/${needed} (${pct}%)` },
    ],
    timestamp: true,
    footer:    `Requested by ${message.author.tag}`,
  })]});
}

async function cmdResetXP(message) {
  const target = message.mentions.users.first();
  if (!target) { await message.reply("ℹ️ `-إعادة-xp @مستخدم`"); return; }
  const data   = getLevels();
  data[target.id] = { xp: 0, level: 0, weeklyXp: 0, lastMessage: 0, weekStart: getWeekStart() };
  saveLevels(data);
  await message.reply(`✅ تم إعادة تعيين XP لـ <@${target.id}>.`);
}

async function cmdSetLevelRole(message) {
  const parts  = message.content.trim().split(/\s+/);
  const level  = parseInt(parts[1]);
  const roleId = message.mentions.roles.first()?.id;
  if (isNaN(level) || !roleId) {
    await message.reply("ℹ️ `-رتبة-مستوى [رقم] @رتبة`\nمثال: `-رتبة-مستوى 5 @VIP`");
    return;
  }
  const config = getConfig();
  if (!config.levelRoles) config.levelRoles = {};
  config.levelRoles[level] = roleId;
  require("../utils.js").saveConfig(config);

  try {
    const { getRolesData, saveRolesData } = require("./roles.js");
    // سنستخدم الدالة المباشرة
    const rd = getRolesData();
    rd.levelRoles[level] = roleId;
    writeJSON("roles_config.json", rd);
  } catch {}

  await message.reply(`✅ المستوى **${level}** → <@&${roleId}>`);
}

module.exports = { handleMessage, handleVoiceJoin, handleVoiceLeave, voiceTick, updateWeeklyTop, handleCommand };
