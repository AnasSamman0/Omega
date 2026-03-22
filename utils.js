/**
 * utils.js v3.0 — Core utilities
 * ✅ Atomic writes + In-memory cache
 * ✅ Fixed isMod with proper permission check
 * ✅ Unified design system (colors, embeds)
 * ✅ XP overflow protection
 * ✅ Input sanitization
 */
"use strict";

const fs   = require("fs");
const path = require("path");
const { EmbedBuilder } = require("discord.js");

const DATA_DIR = path.join(__dirname, "data");

// ── Cache ──────────────────────────────────────────────────────────────────
const _cache  = new Map();
const _dirty  = new Set();
const _timers = {};

function readJSON(filename) {
  if (_cache.has(filename)) return JSON.parse(JSON.stringify(_cache.get(filename)));
  try {
    const raw  = fs.readFileSync(path.join(DATA_DIR, filename), "utf8");
    const data = JSON.parse(raw);
    _cache.set(filename, data);
    return JSON.parse(JSON.stringify(data));
  } catch { return null; }
}

function writeJSON(filename, data) {
  _cache.set(filename, JSON.parse(JSON.stringify(data)));
  _dirty.add(filename);
  clearTimeout(_timers[filename]);
  _timers[filename] = setTimeout(() => {
    if (!_dirty.has(filename)) return;
    _dirty.delete(filename);
    const d = _cache.get(filename);
    if (!d) return;
    const tmp = path.join(DATA_DIR, filename + ".tmp");
    try {
      fs.writeFileSync(tmp, JSON.stringify(d, null, 2), "utf8");
      fs.renameSync(tmp, path.join(DATA_DIR, filename));
    } catch (e) { console.error(`❌ write ${filename}:`, e.message); }
  }, 500);
}

function flushAll() {
  for (const filename of _dirty) {
    const d = _cache.get(filename);
    if (!d) continue;
    try {
      const tmp = path.join(DATA_DIR, filename + ".tmp");
      fs.writeFileSync(tmp, JSON.stringify(d, null, 2), "utf8");
      fs.renameSync(tmp, path.join(DATA_DIR, filename));
    } catch {}
  }
  _dirty.clear();
}

["exit","SIGINT","SIGTERM"].forEach(e => process.on(e, () => { flushAll(); if (e !== "exit") process.exit(0); }));

// ── Config & Records ───────────────────────────────────────────────────────
function getConfig()       { return readJSON("config.json") || {}; }
function saveConfig(c)     { writeJSON("config.json", c); }
function getRecords()      { return readJSON("records.json") || {}; }
function saveRecords(r)    { writeJSON("records.json", r); }

function getUser(records, userId) {
  if (!records[userId]) records[userId] = { points: 0, offenses: [], warnings: [], mutedUntil: null };
  return records[userId];
}

// ── Timeout table ──────────────────────────────────────────────────────────
const TIMEOUT_TABLE = [
  { points: 1, ms: 10 * 60_000,    label: "10 دقائق"   },
  { points: 2, ms: 30 * 60_000,    label: "30 دقيقة"   },
  { points: 3, ms: 60 * 60_000,    label: "ساعة"       },
  { points: 4, ms: 2 * 3600_000,   label: "ساعتان"     },
  { points: 5, ms: 4 * 3600_000,   label: "4 ساعات"    },
  { points: 6, ms: 8 * 3600_000,   label: "8 ساعات"    },
  { points: 7, ms: 24 * 3600_000,  label: "يوم"        },
];
const TIMEOUT_MAX_MS    = 7 * 24 * 3600_000;
const TIMEOUT_MAX_LABEL = "أسبوع";

function getDuration(p)      { return TIMEOUT_TABLE.find(t => t.points === p)?.ms    ?? TIMEOUT_MAX_MS; }
function getDurationLabel(p) { return TIMEOUT_TABLE.find(t => t.points === p)?.label ?? TIMEOUT_MAX_LABEL; }

// ── isMod — FIXED ──────────────────────────────────────────────────────────
function isMod(member) {
  if (!member) return false;
  try {
    const config = getConfig();
    // Check modRole from config
    if (config.modRoleId && member.roles?.cache?.has(config.modRoleId)) return true;
    // Check admin roles from roles_config
    const rolesData = readJSON("roles_config.json") || {};
    const adminIds  = Object.values(rolesData.adminRoleIds || {});
    for (const id of adminIds) {
      if (member.roles?.cache?.has(id)) return true;
    }
    // Check Discord permissions
    if (member.permissions?.has("Administrator")) return true;
    if (member.permissions?.has("ManageGuild"))   return true;
    return false;
  } catch { return false; }
}

// ── Apply Penalty ──────────────────────────────────────────────────────────
async function applyPenalty(guild, userId, messageContent, confirmedBy) {
  const records    = getRecords();
  const userRecord = getUser(records, userId);
  userRecord.points++;
  userRecord.offenses.push({
    timestamp: new Date().toISOString(),
    content:   sanitize(messageContent || "", 200),
    confirmed: true,
    confirmedBy,
  });
  saveRecords(records);

  const points   = userRecord.points;
  const duration = getDuration(points);
  const label    = getDurationLabel(points);
  let   targetMember = null;

  try { targetMember = await guild.members.fetch(userId); } catch {}

  if (targetMember) {
    try { await targetMember.timeout(duration, `مخالفة #${points}`); } catch (e) { console.error("❌ Timeout:", e.message); }
    try {
      await targetMember.send({ embeds: [buildEmbed({
        color: COLORS.danger,
        title: "⚠️ تنبيه",
        description: `تم تقييدك في **${guild.name}** بسبب محتوى مسيء.`,
        fields: [
          { name: "📊 نقاطك", value: String(points), inline: true },
          { name: "⏱️ المدة", value: label,           inline: true },
        ],
        timestamp: true,
        footer:    "تواصل مع المشرفين إذا كان هذا خطأ",
      })]});
    } catch {}
  }
  return { points, label, targetMember };
}

// ── Input Sanitization ─────────────────────────────────────────────────────
function sanitize(str, maxLen = 1000) {
  if (typeof str !== "string") return "";
  return str.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "").slice(0, maxLen);
}

function sanitizeForEmbed(str, maxLen = 1024) {
  return sanitize(str, maxLen) || "—";
}

// ── XP protection ──────────────────────────────────────────────────────────
const MAX_XP = 10_000_000; // 10 مليون حد أقصى
function clampXP(xp) { return Math.max(0, Math.min(xp, MAX_XP)); }

// ── Timestamp ─────────────────────────────────────────────────────────────
function ts() { return Math.floor(Date.now() / 1000); }

// ═══════════════════════════════════════════════════════════════════════════
//  DESIGN SYSTEM — نظام تصميم موحّد
// ═══════════════════════════════════════════════════════════════════════════

const COLORS = {
  // أساسية
  primary:   0x5865f2,  // Discord Blurple
  success:   0x57f287,  // أخضر
  warning:   0xfee75c,  // أصفر
  danger:    0xed4245,  // أحمر
  info:      0x3498db,  // أزرق فاتح

  // مستويات الخطورة
  severe:    0xff0000,  // أحمر صارخ
  moderate:  0xff8800,  // برتقالي
  mild:      0xffaa00,  // أصفر برتقالي

  // خاصة
  gold:      0xffd700,  // ذهبي
  purple:    0x9b59b6,  // بنفسجي
  dark:      0x2f3136,  // داكن
  teal:      0x1abc9c,  // فيروزي
  moderation:0xe74c3c,  // أحمر المشرف
  tickets:   0x5865f2,  // بنفسجي التذاكر
  levels:    0xffd700,  // ذهبي المستويات
  roles:     0xe91e63,  // وردي الرتب
  welcome:   0x57f287,  // أخضر الترحيب
  goodbye:   0xed4245,  // أحمر الوداع
  logs:      0x607d8b,  // رمادي اللوق
};

// بناء embed موحّد
function buildEmbed(options = {}) {
  const embed = new EmbedBuilder();

  if (options.color !== undefined) embed.setColor(options.color);
  if (options.title)               embed.setTitle(options.title);
  if (options.description)         embed.setDescription(options.description);
  if (options.thumbnail)           embed.setThumbnail(options.thumbnail);
  if (options.image)               embed.setImage(options.image);
  if (options.url)                 embed.setURL(options.url);
  if (options.fields?.length)      embed.addFields(options.fields);
  if (options.timestamp !== false) embed.setTimestamp();

  // Footer موحّد
  const footerText = options.footer || options.footerText;
  const footerIcon = options.footerIcon;
  if (footerText) {
    embed.setFooter({ text: footerText, ...(footerIcon ? { iconURL: footerIcon } : {}) });
  }

  return embed;
}

// Embeds جاهزة للحالات الشائعة
const Embeds = {
  success: (title, description, fields = []) => buildEmbed({
    color: COLORS.success, title: `✅ ${title}`, description, fields,
  }),
  error: (title, description) => buildEmbed({
    color: COLORS.danger, title: `❌ ${title}`, description,
  }),
  warning: (title, description, fields = []) => buildEmbed({
    color: COLORS.warning, title: `⚠️ ${title}`, description, fields,
  }),
  info: (title, description, fields = []) => buildEmbed({
    color: COLORS.info, title: `ℹ️ ${title}`, description, fields,
  }),
  modAction: (action, executor, target, reason, extra = []) => buildEmbed({
    color: COLORS.moderation,
    title: action,
    fields: [
      { name: "🛡️ المشرف",  value: `<@${executor.id}>`, inline: true },
      { name: "👤 الهدف",   value: target ? `<@${typeof target === "string" ? target : target.id}>` : "—", inline: true },
      { name: "📝 السبب",   value: sanitizeForEmbed(reason || "لم يُذكر"), inline: false },
      ...extra,
    ],
    footer: `${executor.tag} • ${new Date().toLocaleString("ar-SA")}`,
  }),
};

module.exports = {
  readJSON, writeJSON, flushAll,
  getConfig, saveConfig,
  getRecords, saveRecords, getUser,
  getDuration, getDurationLabel,
  applyPenalty, isMod, ts,
  sanitize, sanitizeForEmbed, clampXP,
  COLORS, buildEmbed, Embeds,
};
